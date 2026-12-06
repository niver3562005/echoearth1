import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, AudioLines, Mic, Square, Trash2, Upload } from "lucide-react";

const ALLOWED_AUDIO_MIMES = new Set([
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mp3",
  "audio/mpeg",
  "audio/ogg",
  "audio/flac",
  "audio/aac",
  "audio/aiff",
  "audio/webm",
  "audio/mp4",
  "audio/x-m4a"
]);
const GEMINI_NATIVE_AUDIO_MIMES = new Set([
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mp3",
  "audio/mpeg",
  "audio/aiff",
  "audio/aac",
  "audio/ogg",
  "audio/flac"
]);
const MAX_AUDIO_SIZE_BYTES = 18 * 1024 * 1024;

interface AudioRecorderProps {
  audioBlob: Blob | null;
  durationSec: number;
  onAudioChange: (blob: Blob | null, durationSec: number) => void;
}

export const AudioRecorder: React.FC<AudioRecorderProps> = ({
  audioBlob,
  durationSec,
  onAudioChange
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [bars, setBars] = useState<number[]>(Array(20).fill(12));
  const [micError, setMicError] = useState<string | null>(null);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!audioBlob) {
      setPlaybackUrl(null);
      return;
    }
    const url = URL.createObjectURL(audioBlob);
    setPlaybackUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [audioBlob]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const baseMime = (audioBlob?.type || "").split(";")[0].trim().toLowerCase();
  const isFallbackFormat = Boolean(audioBlob && !GEMINI_NATIVE_AUDIO_MIMES.has(baseMime));

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setIsRecording(false);
  };

  const startRecording = async () => {
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      let localSeconds = 0;
      setElapsed(0);

      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);

      const tickMeter = () => {
        analyser.getByteFrequencyData(buf);
        const avg = buf.reduce((acc, v) => acc + v, 0) / Math.max(1, buf.length);
        const normalized = Math.min(96, Math.max(10, Math.round((avg / 140) * 90)));
        setBars((prev) => [...prev.slice(1), normalized]);
        rafRef.current = requestAnimationFrame(tickMeter);
      };
      rafRef.current = requestAnimationFrame(tickMeter);

      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const mimeType =
          rec.mimeType ||
          (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/ogg")
            ? "audio/ogg"
            : typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/webm")
              ? "audio/webm"
              : "audio/mp4");
        const blob = new Blob(chunksRef.current, { type: mimeType });
        onAudioChange(blob, Math.max(1, localSeconds));
        stream.getTracks().forEach((t) => t.stop());
        if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
          audioCtxRef.current.close().catch(() => {});
        }
      };

      recorderRef.current = rec;
      rec.start();
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        localSeconds += 1;
        setElapsed(localSeconds);
        if (localSeconds >= 30) {
          stopRecording();
        }
      }, 1000);
    } catch {
      setMicError("Microphone permission unavailable in this browser; upload a WAV, MP3, OGG, or FLAC audio clip.");
    }
  };

  const handleFileUpload = (file?: File | null) => {
    if (!file) return;
    setMicError(null);

    const normMime = (file.type || "").split(";")[0].trim().toLowerCase();
    if (!ALLOWED_AUDIO_MIMES.has(normMime) && !normMime.startsWith("audio/")) {
      setMicError(
        `Unsupported audio file type (${file.type || "unknown"}). Upload WAV, MP3, OGG, FLAC, AAC, or WEBM.`
      );
      return;
    }
    if (file.size > MAX_AUDIO_SIZE_BYTES) {
      setMicError(
        `Audio file is ${(file.size / (1024 * 1024)).toFixed(1)} MB; maximum allowed payload is 18 MB.`
      );
      return;
    }

    const probeUrl = URL.createObjectURL(file);
    const probeAudio = new Audio(probeUrl);
    probeAudio.onloadedmetadata = () => {
      const sec = Number.isFinite(probeAudio.duration)
        ? Math.max(1, Math.round(probeAudio.duration))
        : 15;
      URL.revokeObjectURL(probeUrl);
      onAudioChange(file, sec);
    };
    probeAudio.onerror = () => {
      URL.revokeObjectURL(probeUrl);
      onAudioChange(file, 15);
    };
  };

  return (
    <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-xs font-semibold text-[#F1F5F9]">
          <AudioLines className="h-4 w-4 text-violet-400" />
          Environmental Audio Evidence
        </span>
        <span className="font-mono text-[10px] text-[#94A3B8]">
          {isRecording
            ? `REC ${String(elapsed).padStart(2, "0")}s / 30s`
            : audioBlob
              ? `READY · ${durationSec}s · ${Math.max(1, Math.round(audioBlob.size / 1024))} KB`
              : "WAV, MP3, OGG, FLAC (MAX 18 MB)"}
        </span>
      </div>

      {/* Vibrant Acoustic Energy Bar Visualizer */}
      <div className="flex h-12 items-end gap-1 rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2">
        {bars.map((val, idx) => (
          <div
            key={idx}
            className={`flex-1 rounded-sm transition-all duration-100 ${
              isRecording
                ? "bg-gradient-to-t from-violet-500 to-amber-400"
                : audioBlob
                  ? "bg-gradient-to-t from-violet-500 to-cyan-400"
                  : "bg-[#16293E]"
            }`}
            style={{
              height: `${isRecording ? val : audioBlob ? Math.max(20, (idx % 5) * 14 + 25) : 14}%`
            }}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={isRecording ? stopRecording : startRecording}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
            isRecording
              ? "bg-rose-500 text-white"
              : "border border-violet-400/45 bg-violet-500/12 text-violet-200 hover:bg-violet-500/20"
          }`}
        >
          {isRecording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          {isRecording ? "Stop Recording" : "Record Microphone"}
        </button>

        <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#1E344B] bg-[#0B1522] px-3 py-2 text-xs text-[#F1F5F9] hover:border-cyan-400">
          <Upload className="h-3.5 w-3.5 text-cyan-400" />
          Upload Audio
          <input
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              handleFileUpload(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
        </label>

        {audioBlob && (
          <button
            type="button"
            onClick={() => {
              setMicError(null);
              onAudioChange(null, 0);
            }}
            className="ml-auto flex items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/10 px-2.5 py-2 text-xs text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      {playbackUrl && <audio controls src={playbackUrl} className="h-8 w-full accent-cyan-400" />}

      {isFallbackFormat && (
        <div className="flex items-start gap-2 rounded-md border border-amber-400/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-300">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
          <span>
            Container format ({baseMime || "unknown"}) is outside Gemini native audio formats
            (WAV/MP3/OGG/FLAC/AAC). Stage 1 local waveform bars and manual reviewer playback will be
            used honestly without fabricating AI audio claims.
          </span>
        </div>
      )}

      {micError && <p className="text-[11px] text-rose-300">{micError}</p>}
    </div>
  );
};
