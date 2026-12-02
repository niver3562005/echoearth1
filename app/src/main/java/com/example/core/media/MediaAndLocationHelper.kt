package com.example.core.media

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import android.util.Base64
import android.util.Log
import com.example.data.model.GeoCoordinate
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File

private const val TAG = "MediaLocationHelper"

val SRI_LANKA_CORRIDORS = listOf(
    GeoCoordinate(6.4052, 80.4188, "Sinharaja Buffer — Kudawa", "Ratnapura"),
    GeoCoordinate(7.0684, 79.8542, "Muthurajawela Wetland", "Gampaha"),
    GeoCoordinate(7.4621, 80.7850, "Knuckles Conservation Ridge", "Matale"),
    GeoCoordinate(6.1972, 81.2094, "Bundala Lagoon Perimeter", "Hambantota"),
    GeoCoordinate(6.8096, 80.8024, "Horton Plains Catchment", "Nuwara Eliya"),
    GeoCoordinate(6.9271, 79.8612, "Colombo Urban Canal", "Colombo")
)

suspend fun decodeScaledBitmap(
    context: Context,
    uri: Uri,
    maxDimension: Int = 1024
): Bitmap? = withContext(Dispatchers.IO) {
    try {
        context.contentResolver.openInputStream(uri)?.use { stream ->
            val original = BitmapFactory.decodeStream(stream) ?: return@withContext null
            scaleBitmap(original, maxDimension)
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Log.e(TAG, "Failed to decode bitmap from URI", e)
        null
    }
}

fun scaleBitmap(bitmap: Bitmap, maxDimension: Int): Bitmap {
    val width = bitmap.width
    val height = bitmap.height
    if (width <= maxDimension && height <= maxDimension) return bitmap
    val ratio = minOf(maxDimension.toFloat() / width, maxDimension.toFloat() / height)
    val targetW = (width * ratio).toInt().coerceAtLeast(1)
    val targetH = (height * ratio).toInt().coerceAtLeast(1)
    return Bitmap.createScaledBitmap(bitmap, targetW, targetH, true)
}

fun bitmapToBase64Thumbnail(bitmap: Bitmap, maxDimension: Int = 480, quality: Int = 68): String {
    val thumb = scaleBitmap(bitmap, maxDimension)
    val out = ByteArrayOutputStream()
    thumb.compress(Bitmap.CompressFormat.JPEG, quality, out)
    return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
}

fun decodeBase64Bitmap(base64: String?): Bitmap? {
    if (base64.isNullOrBlank()) return null
    return try {
        val bytes = Base64.decode(base64, Base64.DEFAULT)
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
    } catch (_: Exception) {
        null
    }
}

data class AudioClipPayload(
    val bytes: ByteArray,
    val mimeType: String,
    val displayName: String,
    val durationSec: Int
)

suspend fun readAudioFromUri(
    context: Context,
    uri: Uri
): Result<AudioClipPayload> = withContext(Dispatchers.IO) {
    try {
        val mime = context.contentResolver.getType(uri) ?: "audio/mpeg"
        val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
            ?: return@withContext Result.failure(IllegalStateException("Could not open selected audio file."))
        if (bytes.size > 18 * 1024 * 1024) {
            return@withContext Result.failure(IllegalArgumentException("Audio file exceeds 18 MB limit."))
        }
        val estimatedSec = ((bytes.size / 16_000).coerceIn(1, 600))
        Result.success(
            AudioClipPayload(
                bytes = bytes,
                mimeType = mime,
                displayName = uri.lastPathSegment ?: "uploaded_audio",
                durationSec = estimatedSec
            )
        )
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Log.e(TAG, "Failed to read audio URI", e)
        Result.failure(e)
    }
}

class EnvironmentalAudioRecorder(private val context: Context) {
    private var recorder: MediaRecorder? = null
    private var outputFile: File? = null
    private var startedAtMs: Long = 0L

    fun startRecording(): Result<File> {
        return try {
            stopSilently()
            val file = File(context.cacheDir, "echoearth_clip_${System.currentTimeMillis()}.m4a")
            val mediaRecorder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                MediaRecorder(context)
            } else {
                @Suppress("DEPRECATION")
                MediaRecorder()
            }
            mediaRecorder.apply {
                setAudioSource(MediaRecorder.AudioSource.MIC)
                setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                setAudioEncodingBitRate(64_000)
                setAudioSamplingRate(22_050)
                setOutputFile(file.absolutePath)
                prepare()
                start()
            }
            recorder = mediaRecorder
            outputFile = file
            startedAtMs = System.currentTimeMillis()
            Result.success(file)
        } catch (e: Exception) {
            Log.e(TAG, "Audio recording start failed", e)
            stopSilently()
            Result.failure(e)
        }
    }

    fun stopAndReadPayload(): Result<AudioClipPayload> {
        val file = outputFile
        return try {
            recorder?.apply {
                stop()
                release()
            }
            recorder = null
            if (file == null || !file.exists() || file.length() == 0L) {
                return Result.failure(IllegalStateException("Recorded audio clip was empty."))
            }
            val durationSec = (((System.currentTimeMillis() - startedAtMs) / 1000L).toInt()).coerceAtLeast(1)
            val bytes = file.readBytes()
            Result.success(
                AudioClipPayload(
                    bytes = bytes,
                    mimeType = "audio/mp4",
                    displayName = file.name,
                    durationSec = durationSec
                )
            )
        } catch (e: Exception) {
            Log.e(TAG, "Audio recording stop failed", e)
            stopSilently()
            Result.failure(e)
        }
    }

    fun currentNormalizedAmplitude(): Float {
        return try {
            val amp = recorder?.maxAmplitude ?: 0
            (amp / 18_000f).coerceIn(0f, 1f)
        } catch (_: Exception) {
            0f
        }
    }

    fun stopSilently() {
        try {
            recorder?.release()
        } catch (_: Exception) {
        } finally {
            recorder = null
        }
    }
}

fun buildConservationBrief(
    observation: com.example.data.model.EnvironmentalObservation,
    nearestZoneName: String,
    nearestDistanceKm: Double
): String = buildString {
    appendLine("ECHOEARTH FIELD OBSERVATION BRIEF")
    appendLine("ID: ${observation.id} (${observation.dataOrigin.badgeLabel})")
    appendLine("Title: ${observation.title}")
    appendLine("Category: ${observation.category.displayName} (AI Confidence: ${observation.confidencePercent}%)")
    appendLine("Review Status: ${observation.reviewStatus.label}")
    if (!observation.reviewerNote.isNullOrBlank()) {
        appendLine("Reviewer Note: ${observation.reviewerNote}")
    }
    appendLine("Site: ${observation.location.siteName}, ${observation.location.district}")
    appendLine("Nearest Protected Zone: $nearestZoneName (~$nearestDistanceKm km)")
    appendLine(
        String.format(
            java.util.Locale.US,
            "Coordinates: %.5f, %.5f",
            observation.location.latitude,
            observation.location.longitude
        )
    )
    appendLine(
        String.format(
            java.util.Locale.US,
            "Map Link: https://maps.google.com/?q=%.5f,%.5f",
            observation.location.latitude,
            observation.location.longitude
        )
    )
    appendLine()
    appendLine("Description (${observation.languageCode}): ${observation.description}")
    appendLine("Evidence Summary: ${observation.evidenceSummary}")
    if (observation.potentialConcern.isNotBlank()) {
        appendLine("Potential Concern: ${observation.potentialConcern}")
    }
    appendLine("Limitations: ${observation.limitations}")
    if (observation.suggestedNextStep.isNotBlank()) {
        appendLine("Suggested Next Step: ${observation.suggestedNextStep}")
    }
    appendLine()
    appendLine("Note: AI findings are assistive hypotheses only and require human verification.")
}

fun shareConservationBrief(
    context: Context,
    observation: com.example.data.model.EnvironmentalObservation,
    nearestZoneName: String,
    nearestDistanceKm: Double
) {
    val brief = buildConservationBrief(observation, nearestZoneName, nearestDistanceKm)
    val intent = android.content.Intent(android.content.Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(android.content.Intent.EXTRA_SUBJECT, "EchoEarth Brief: ${observation.title}")
        putExtra(android.content.Intent.EXTRA_TEXT, brief)
    }
    context.startActivity(
        android.content.Intent.createChooser(intent, "Share Field Brief")
            .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
    )
}

fun openLocationInMaps(context: Context, coordinate: GeoCoordinate): Boolean {
    val uri = Uri.parse(
        String.format(
            java.util.Locale.US,
            "geo:%.5f,%.5f?q=%.5f,%.5f(%s)",
            coordinate.latitude,
            coordinate.longitude,
            coordinate.latitude,
            coordinate.longitude,
            Uri.encode(coordinate.siteName)
        )
    )
    return try {
        val intent = android.content.Intent(android.content.Intent.ACTION_VIEW, uri)
            .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        true
    } catch (_: Exception) {
        false
    }
}

class AudioPreviewPlayer {
    private var player: MediaPlayer? = null

    fun playBytes(context: Context, bytes: ByteArray, onCompletion: () -> Unit): Result<Unit> {
        return try {
            stop()
            val temp = File(context.cacheDir, "echoearth_preview.m4a")
            temp.writeBytes(bytes)
            val mp = MediaPlayer().apply {
                setDataSource(temp.absolutePath)
                setOnCompletionListener {
                    onCompletion()
                }
                prepare()
                start()
            }
            player = mp
            Result.success(Unit)
        } catch (e: Exception) {
            Log.e(TAG, "Audio playback failed", e)
            stop()
            Result.failure(e)
        }
    }

    fun stop() {
        try {
            player?.stop()
        } catch (_: Exception) {
        }
        try {
            player?.release()
        } catch (_: Exception) {
        } finally {
            player = null
        }
    }
}

@SuppressLint("MissingPermission")
suspend fun fetchDeviceLocation(context: Context): Result<GeoCoordinate> {
    return try {
        val client = LocationServices.getFusedLocationProviderClient(context)
        val tokenSource = CancellationTokenSource()
        val loc = client.getCurrentLocation(
            Priority.PRIORITY_BALANCED_POWER_ACCURACY,
            tokenSource.token
        ).await() ?: client.lastLocation.await()

        if (loc != null) {
            Result.success(
                GeoCoordinate(
                    latitude = loc.latitude,
                    longitude = loc.longitude,
                    siteName = "GPS Field Capture",
                    district = inferSriLankaDistrict(loc.latitude, loc.longitude)
                )
            )
        } else {
            Result.failure(IllegalStateException("GPS fix unavailable. Use manual corridor fallback below."))
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: SecurityException) {
        Result.failure(e)
    } catch (e: Exception) {
        Log.e(TAG, "Location capture failed", e)
        Result.failure(e)
    }
}

fun inferSriLankaDistrict(lat: Double, lon: Double): String {
    return when {
        lat in 6.80..7.05 && lon in 79.80..80.00 -> "Colombo"
        lat in 6.30..6.75 && lon in 80.25..80.70 -> "Ratnapura"
        lat in 7.00..7.25 && lon in 79.80..80.10 -> "Gampaha"
        lat in 7.35..7.65 && lon in 80.60..80.95 -> "Matale"
        lat in 6.10..6.45 && lon in 81.00..81.45 -> "Hambantota"
        lat in 6.70..7.05 && lon in 80.65..80.95 -> "Nuwara Eliya"
        else -> "Sri Lanka Field Zone"
    }
}
