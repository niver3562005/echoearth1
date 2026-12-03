import React, { useEffect, useRef, useState } from "react";
import { AudioLines, Mic, Square, Trash2, Upload } from "lucide-react";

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

      // Web Audio live envelope meter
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
          (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/webm")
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
      setMicError("Microphone permission unavailable in this browser; upload an audio clip instead.");
    }
  };

  const handleFileUpload = (file?: File | null) => {
    if (!file) return;
    setMicError(null);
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
    <div className="rounded-lg border border-[#31433B] bg-[#172522] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-xs font-semibold text-[#F0F4EF]">
          <AudioLines className="h-4 w-4 text-[#A6D6B5]" />
          Environmental Audio Evidence
        </span>
        <span className="font-mono text-[10px] text-[#A0B1A7]">
          {isRecording
            ? `REC ${String(elapsed).padStart(2, "0")}s / 30s`
            : audioBlob
              ? `READY · ${durationSec}s · ${Math.max(1, Math.round(audioBlob.size / 1024))} KB`
              : "NO AUDIO ATTACHED"}
        </span>
      </div>

      {/* Acoustic Energy Bar Visualizer */}
      <div className="flex h-12 items-end gap-1 rounded-md border border-[#31433B] bg-[#101B19] px-3 py-2">
        {bars.map((val, idx) => (
          <div
            key={idx}
            className={`flex-1 rounded-sm transition-all duration-100 ${
              isRecording ? "bg-[#D9A65A]" : audioBlob ? "bg-[#78A88A]" : "bg-[#253630]"
            }`}
            style={{ height: `${isRecording ? val : audioBlob ? Math.max(20, (idx % 5) * 14 + 25) : 14}%` }}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={isRecording ? stopRecording : startRecording}
          className={`flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition ${
            isRecording
              ? "bg-[#D9786C] text-[#101B19]"
              : "border border-[#78A88A]/45 bg-[#1D2C28] text-[#A6D6B5] hover:bg-[#253630]"
          }`}
        >
          {isRecording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          {isRecording ? "Stop Recording" : "Record Microphone"}
        </button>

        <label className="flex cursor-pointer items-center gap-1.5 rounded-md border border-[#31433B] bg-[#1D2C28] px-3 py-2 text-xs text-[#F0F4EF] hover:border-[#78A88A]">
          <Upload className="h-3.5 w-3.5 text-[#78A88A]" />
          Upload Audio
          <input
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => handleFileUpload(e.target.files?.[0])}
          />
        </label>

        {audioBlob && (
          <button
            type="button"
            onClick={() => onAudioChange(null, 0)}
            className="ml-auto flex items-center gap-1 rounded-md border border-[#D9786C]/40 bg-[#D9786C]/10 px-2.5 py-2 text-xs text-[#D9786C]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      {playbackUrl && (
        <audio controls src={playbackUrl} className="h-8 w-full accent-[#78A88A]" />
      )}

      {micError && <p className="text-[11px] text-[#D9A65A]">{micError}</p>}
    </div>
  );
};
