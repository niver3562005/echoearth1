package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AudioFile
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Forest
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.LocationOn
import androidx.compose.material.icons.outlined.Map
import androidx.compose.material.icons.outlined.PhotoCamera
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material.icons.outlined.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.material3.rememberModalBottomSheetState
import android.graphics.Bitmap
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.core.media.decodeBase64Bitmap
import com.example.core.media.openLocationInMaps
import com.example.core.media.shareConservationBrief
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.material3.FilterChip
import com.example.data.conservation.SriLankaConservationRegistry
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.EvidenceModality
import com.example.data.model.MultimodalConsistencyStatus
import com.example.data.model.ObservationCategory
import com.example.data.model.ReviewStatus
import com.example.ui.theme.AcousticTeal
import com.example.ui.theme.AmberReview
import com.example.ui.theme.AmberReviewContainer
import com.example.ui.theme.CanopyOutlineSubtle
import com.example.ui.theme.ForestEmerald
import com.example.ui.theme.SignalCoral
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.Locale

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ObservationCard(
    observation: EnvironmentalObservation,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val decodedThumb by produceState<Bitmap?>(initialValue = null, observation.photoThumbnailBase64) {
        value = withContext(Dispatchers.Default) {
            decodeBase64Bitmap(observation.photoThumbnailBase64)
        }
    }

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .minimumInteractiveComponentSize()
            .clip(MaterialTheme.shapes.medium)
            .clickable(onClick = onClick)
            .testTag("observation_card_${observation.id}"),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(1.dp, CanopyOutlineSubtle)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = observation.id,
                        style = MaterialTheme.typography.labelMedium,
                        color = AcousticTeal
                    )
                    DataOriginBadge(origin = observation.dataOrigin)
                }
                Text(
                    text = observation.observedAtLabel,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.Top
            ) {
                if (observation.samplePhotoRes != null) {
                    AsyncImage(
                        model = observation.samplePhotoRes,
                        contentDescription = "Field photograph for ${observation.title}",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(72.dp)
                            .clip(RoundedCornerShape(12.dp))
                    )
                } else if (decodedThumb != null) {
                    val bitmap = decodedThumb
                    if (bitmap != null) {
                        Image(
                            bitmap = bitmap.asImageBitmap(),
                            contentDescription = "Uploaded field image for ${observation.title}",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .size(72.dp)
                                .clip(RoundedCornerShape(12.dp))
                        )
                    }
                }

                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = observation.title,
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = observation.description,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                CategoryBadge(category = observation.category)
                ReviewStatusBadge(status = observation.reviewStatus)
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = MaterialTheme.colorScheme.surfaceContainerHigh
                ) {
                    Text(
                        text = "Confidence ${observation.confidencePercent}%",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurface,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }

            HorizontalDivider(color = CanopyOutlineSubtle)

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        imageVector = Icons.Outlined.LocationOn,
                        contentDescription = null,
                        tint = ForestEmerald,
                        modifier = Modifier.size(15.dp)
                    )
                    Text(
                        text = "${observation.location.siteName} (${observation.location.district})",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Spacer(modifier = Modifier.width(8.dp))

                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    observation.evidenceModalities.forEach { modality ->
                        val icon = when (modality) {
                            EvidenceModality.PHOTO -> Icons.Outlined.PhotoCamera
                            EvidenceModality.AUDIO -> Icons.Outlined.AudioFile
                            EvidenceModality.GPS -> Icons.Outlined.LocationOn
                            EvidenceModality.TEXT -> Icons.Outlined.Info
                        }
                        Icon(
                            imageVector = icon,
                            contentDescription = modality.shortLabel,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(15.dp)
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun ObservationDetailSheet(
    observation: EnvironmentalObservation,
    onDismiss: () -> Unit,
    onUpdateReviewStatus: (String, ReviewStatus, String?) -> Unit,
    onLogCorrection: ((String, ObservationCategory, ReviewStatus, String?) -> Unit)? = null
) {
    val context = LocalContext.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val decodedThumb by produceState<Bitmap?>(initialValue = null, observation.photoThumbnailBase64) {
        value = withContext(Dispatchers.Default) {
            decodeBase64Bitmap(observation.photoThumbnailBase64)
        }
    }
    val conservationContext = remember(observation.location) {
        SriLankaConservationRegistry.retrieveConservationContext(observation.location)
    }
    val nearestReserve = remember(conservationContext) {
        com.example.data.conservation.ReserveProximity(
            zone = conservationContext.nearestReserve,
            distanceKm = conservationContext.distanceKm
        )
    }
    var reviewerNoteInput by remember(observation.id, observation.reviewerNote) {
        mutableStateOf(observation.reviewerNote.orEmpty())
    }
    var selectedCorrectionCategory by remember(observation.id, observation.category) {
        mutableStateOf(observation.category)
    }
    var mapsLaunchNotice by remember { mutableStateOf<String?>(null) }

    val isLockedVerified = observation.reviewStatus == ReviewStatus.HUMAN_VERIFIED &&
        !observation.id.startsWith("OBS-SL-")

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface,
        contentColor = MaterialTheme.colorScheme.onSurface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = observation.id,
                    style = MaterialTheme.typography.labelMedium,
                    color = AcousticTeal
                )
                DataOriginBadge(origin = observation.dataOrigin)
            }

            Text(
                text = observation.title,
                style = MaterialTheme.typography.headlineSmall,
                color = MaterialTheme.colorScheme.onSurface
            )

            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                CategoryBadge(category = observation.category)
                ReviewStatusBadge(status = observation.reviewStatus)
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = MaterialTheme.colorScheme.surfaceContainerHigh
                ) {
                    Text(
                        text = "Lang: ${observation.languageCode} · Confidence ${observation.confidencePercent}%",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurface,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }

            if (observation.samplePhotoRes != null) {
                AsyncImage(
                    model = observation.samplePhotoRes,
                    contentDescription = "Field environmental photo for ${observation.title}",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(180.dp)
                        .clip(MaterialTheme.shapes.medium)
                )
            } else if (decodedThumb != null) {
                val bitmap = decodedThumb
                if (bitmap != null) {
                    Image(
                        bitmap = bitmap.asImageBitmap(),
                        contentDescription = "Submitted environmental photo for ${observation.title}",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(180.dp)
                            .clip(MaterialTheme.shapes.medium)
                    )
                }
            }

            Text(
                text = observation.description,
                style = MaterialTheme.typography.bodyLarge,
                color = MaterialTheme.colorScheme.onSurface
            )

            Surface(
                shape = MaterialTheme.shapes.small,
                color = MaterialTheme.colorScheme.surfaceContainer,
                border = BorderStroke(1.dp, CanopyOutlineSubtle)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "Coordinates & Ecological Zone",
                        style = MaterialTheme.typography.titleSmall,
                        color = AcousticTeal
                    )
                    Text(
                        text = "${observation.location.siteName} · ${observation.location.district} District",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = String.format(
                            Locale.US,
                            "%.4f° N, %.4f° E · %s",
                            observation.location.latitude,
                            observation.location.longitude,
                            observation.observedAtLabel
                        ),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Forest,
                            contentDescription = null,
                            tint = ForestEmerald,
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = "Nearest Reserve: ${nearestReserve.zone.name} (~${nearestReserve.distanceKm} km) · ${conservationContext.bufferClassification}",
                            style = MaterialTheme.typography.bodySmall,
                            color = ForestEmerald
                        )
                    }
                    Text(
                        text = conservationContext.contextSummary,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            // Practical Field Responder Actions: Export Brief & Navigate
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedButton(
                    onClick = {
                        shareConservationBrief(
                            context = context,
                            observation = observation,
                            nearestZoneName = nearestReserve.zone.name,
                            nearestDistanceKm = nearestReserve.distanceKm
                        )
                    },
                    modifier = Modifier
                        .weight(1f)
                        .minimumInteractiveComponentSize()
                        .testTag("btn_share_brief")
                ) {
                    Icon(Icons.Outlined.Share, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Share Brief", maxLines = 1)
                }

                OutlinedButton(
                    onClick = {
                        val launched = openLocationInMaps(context, observation.location)
                        if (!launched) {
                            mapsLaunchNotice = "No external Maps app installed on this device."
                        }
                    },
                    modifier = Modifier
                        .weight(1f)
                        .minimumInteractiveComponentSize()
                        .testTag("btn_open_maps")
                ) {
                    Icon(Icons.Outlined.Map, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Navigate", maxLines = 1)
                }
            }

            mapsLaunchNotice?.let { notice ->
                Text(
                    text = notice,
                    style = MaterialTheme.typography.bodySmall,
                    color = AmberReview
                )
            }

            Surface(
                shape = MaterialTheme.shapes.small,
                color = MaterialTheme.colorScheme.surfaceContainer,
                border = BorderStroke(1.dp, CanopyOutlineSubtle)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "Evidence & Limitations",
                        style = MaterialTheme.typography.titleSmall,
                        color = ForestEmerald
                    )
                    Text(
                        text = observation.evidenceSummary,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    if (observation.potentialConcern.isNotBlank()) {
                        Text(
                            text = "Potential Concern: ${observation.potentialConcern}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.WarningAmber,
                            contentDescription = null,
                            tint = AmberReview,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = observation.limitations,
                            style = MaterialTheme.typography.bodySmall,
                            color = AmberReview
                        )
                    }
                    if (observation.suggestedNextStep.isNotBlank()) {
                        Text(
                            text = "Next Step: ${observation.suggestedNextStep}",
                            style = MaterialTheme.typography.bodySmall,
                            color = AcousticTeal
                        )
                    }
                    if (!observation.reviewerNote.isNullOrBlank()) {
                        Text(
                            text = "Reviewer Note: ${observation.reviewerNote}",
                            style = MaterialTheme.typography.bodySmall,
                            color = ForestEmerald
                        )
                    }
                }
            }

            // Specialized EchoEarth Intelligence Pipeline Breakdown
            Surface(
                shape = MaterialTheme.shapes.small,
                color = MaterialTheme.colorScheme.surfaceContainer,
                border = BorderStroke(1.dp, CanopyOutlineSubtle)
            ) {
                val intel = observation.intelligence
                val consistencyColor = when (intel.multimodalConsistencyStatus) {
                    MultimodalConsistencyStatus.SUPPORTED -> ForestEmerald
                    MultimodalConsistencyStatus.CONTRADICTORY -> SignalCoral
                    else -> AcousticTeal
                }
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Multimodal Intelligence (${intel.schemaVersion})",
                            style = MaterialTheme.typography.titleSmall,
                            color = AcousticTeal
                        )
                        Text(
                            text = intel.multimodalConsistencyStatus.label,
                            style = MaterialTheme.typography.labelSmall,
                            color = consistencyColor
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Surface(
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(8.dp),
                            color = MaterialTheme.colorScheme.surfaceContainerHigh
                        ) {
                            Column(modifier = Modifier.padding(10.dp)) {
                                Text(
                                    text = "Model Confidence",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Text(
                                    text = "${observation.confidencePercent}%",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = ForestEmerald
                                )
                            }
                        }
                        Surface(
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(8.dp),
                            color = MaterialTheme.colorScheme.surfaceContainerHigh
                        ) {
                            Column(modifier = Modifier.padding(10.dp)) {
                                Text(
                                    text = "Evidence Quality",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Text(
                                    text = "${intel.evidenceQualityScore}% (${intel.evidenceQualityRating.wireKey})",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = AcousticTeal
                                )
                            }
                        }
                    }

                    if (intel.acousticEnergyBars.isNotEmpty()) {
                        Text(
                            text = "Acoustic Energy Envelope (${observation.audioDurationSec ?: 0}s)",
                            style = MaterialTheme.typography.labelSmall,
                            color = AcousticTeal
                        )
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(34.dp),
                            horizontalArrangement = Arrangement.spacedBy(3.dp),
                            verticalAlignment = Alignment.Bottom
                        ) {
                            intel.acousticEnergyBars.forEach { bar ->
                                val barFraction = (bar / 100f).coerceIn(0.12f, 1f)
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .height((32.dp * barFraction))
                                        .clip(RoundedCornerShape(2.dp))
                                        .background(AcousticTeal.copy(alpha = 0.78f))
                                )
                            }
                        }
                    }

                    if (intel.imageFindings.isNotEmpty()) {
                        Text(
                            text = "Image Findings: ${intel.imageFindings.joinToString(" · ")}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                    if (intel.audioFindings.isNotEmpty()) {
                        Text(
                            text = "Audio Findings: ${intel.audioFindings.joinToString(" · ")}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                    if (intel.multimodalConflicts.isNotEmpty()) {
                        Text(
                            text = "Conflicts Detected: ${intel.multimodalConflicts.joinToString("; ")}",
                            style = MaterialTheme.typography.bodySmall,
                            color = SignalCoral
                        )
                    }
                }
            }

            Surface(
                shape = MaterialTheme.shapes.small,
                color = AmberReviewContainer.copy(alpha = 0.65f),
                border = BorderStroke(1.dp, AmberReview.copy(alpha = 0.35f))
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(12.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Shield,
                        contentDescription = null,
                        tint = AmberReview,
                        modifier = Modifier.size(20.dp)
                    )
                    Text(
                        text = if (isLockedVerified) {
                            "Verified Record Locked: This observation has completed human verification and is immutable."
                        } else {
                            "Responsible AI Gate: Human verification is mandatory before this observation is marked verified."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }
            }

            if (!isLockedVerified) {
                Text(
                    text = "Human Review Workflow",
                    style = MaterialTheme.typography.titleSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                OutlinedTextField(
                    value = reviewerNoteInput,
                    onValueChange = { reviewerNoteInput = it.take(300) },
                    label = { Text("Field Reviewer Note (Optional)") },
                    placeholder = { Text("e.g., Confirmed roadwork outside buffer boundary") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("reviewer_note_input")
                )

                val cleanedNote = reviewerNoteInput.trim().ifBlank { null }

                Text(
                    text = "Active Learning Category Check (Optional)",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    ObservationCategory.entries.forEach { cat ->
                        FilterChip(
                            selected = selectedCorrectionCategory == cat,
                            onClick = { selectedCorrectionCategory = cat },
                            label = { Text(cat.shortLabel, style = MaterialTheme.typography.labelSmall) }
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = {
                            onUpdateReviewStatus(observation.id, ReviewStatus.IN_REVIEW, cleanedNote)
                            onLogCorrection?.invoke(
                                observation.id,
                                selectedCorrectionCategory,
                                ReviewStatus.IN_REVIEW,
                                cleanedNote
                            )
                        },
                        modifier = Modifier
                            .weight(1f)
                            .minimumInteractiveComponentSize()
                            .testTag("btn_mark_in_review")
                    ) {
                        Text("In Review", maxLines = 1)
                    }

                    Button(
                        onClick = {
                            onUpdateReviewStatus(observation.id, ReviewStatus.HUMAN_VERIFIED, cleanedNote)
                            onLogCorrection?.invoke(
                                observation.id,
                                selectedCorrectionCategory,
                                ReviewStatus.HUMAN_VERIFIED,
                                cleanedNote
                            )
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = ForestEmerald,
                            contentColor = MaterialTheme.colorScheme.onPrimary
                        ),
                        modifier = Modifier
                            .weight(1f)
                            .minimumInteractiveComponentSize()
                            .testTag("btn_human_verify")
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.CheckCircle,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Verify", maxLines = 1)
                    }
                }

                OutlinedButton(
                    onClick = { onUpdateReviewStatus(observation.id, ReviewStatus.NEEDS_MORE_EVIDENCE, cleanedNote) },
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = SignalCoral),
                    modifier = Modifier
                        .fillMaxWidth()
                        .minimumInteractiveComponentSize()
                        .testTag("btn_needs_evidence")
                ) {
                    Text("Flag: Needs More Field Evidence")
                }
            }
        }
    }
}
