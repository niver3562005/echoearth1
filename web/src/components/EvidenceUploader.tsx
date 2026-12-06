import React, { useEffect, useState } from "react";
import { AlertTriangle, Camera, RefreshCw, Trash2, Upload } from "lucide-react";
import { ClientImageDiagnostics, evaluateClientImageQuality } from "../data/intelligence";

const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;

interface EvidenceUploaderProps {
  label?: string;
  file: File | null;
  onFileChange: (file: File | null, diagnostics?: ClientImageDiagnostics | null) => void;
}

export const EvidenceUploader: React.FC<EvidenceUploaderProps> = ({
  label = "Field Photograph Evidence",
  file,
  onFileChange
}) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<ClientImageDiagnostics | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      setDiagnostics(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    evaluateClientImageQuality(file).then((diag) => {
      setDiagnostics(diag);
      onFileChange(file, diag);
    });
    return () => URL.revokeObjectURL(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const handleIncoming = (nextFile?: File | null) => {
    setValidationError(null);
    if (!nextFile) return;
    const mime = (nextFile.type || "").toLowerCase();
    if (!ALLOWED_IMAGE_MIMES.has(mime)) {
      setValidationError(
        `Unsupported image format (${mime || "unknown"}). Please upload JPEG, PNG, or WebP.`
      );
      return;
    }
    if (nextFile.size > MAX_IMAGE_SIZE_BYTES) {
      setValidationError(
        `Photograph is ${(nextFile.size / (1024 * 1024)).toFixed(1)} MB; maximum allowed size is 10 MB.`
      );
      return;
    }
    onFileChange(nextFile);
  };

  return (
    <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-xs font-semibold text-[#F1F5F9]">
          <Camera className="h-4 w-4 text-emerald-400" />
          {label}
        </span>
        {diagnostics && (
          <span
            className={`font-mono text-[10px] ${
              diagnostics.isDarkOrBlurry ? "text-amber-300" : "text-emerald-300"
            }`}
          >
            {diagnostics.width}×{diagnostics.height} · LUMA {diagnostics.meanBrightness0To255}/255
          </span>
        )}
      </div>

      {!previewUrl ? (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleIncoming(e.dataTransfer.files?.[0]);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-7 text-center transition ${
            dragOver
              ? "border-cyan-400 bg-[#16293E]"
              : "border-[#1E344B] bg-[#060D16]/70 hover:border-cyan-400/60"
          }`}
        >
          <Upload className="h-5 w-5 text-cyan-400" />
          <p className="mt-2 text-xs font-medium text-[#F1F5F9]">
            Drag and drop photograph or click to select
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            JPEG, PNG, or WebP (max 10 MB) · Checked locally before Gemini upload
          </p>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              handleIncoming(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
        </label>
      ) : (
        <div className="space-y-2.5">
          <div className="relative overflow-hidden rounded-lg border border-[#1E344B] bg-[#060D16]">
            <img
              src={previewUrl}
              alt="Field evidence preview"
              className="max-h-52 w-full object-contain"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="truncate font-mono text-[11px] text-[#94A3B8]">
              {file?.name} ({Math.round((file?.size || 0) / 1024)} KB)
            </span>
            <div className="flex items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1 rounded border border-[#1E344B] bg-[#0B1522] px-2.5 py-1 text-[11px] text-[#F1F5F9] hover:border-cyan-400">
                <RefreshCw className="h-3 w-3" />
                Replace
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    handleIncoming(e.target.files?.[0]);
                    e.currentTarget.value = "";
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setValidationError(null);
                  onFileChange(null, null);
                }}
                className="flex items-center gap-1 rounded border border-rose-400/40 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
            </div>
          </div>

          {diagnostics && diagnostics.notes.length > 0 && (
            <div className="flex items-start gap-2 rounded-md border border-amber-400/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
              <span>{diagnostics.notes.join(" ")}</span>
            </div>
          )}
        </div>
      )}

      {validationError && (
        <div className="flex items-start gap-2 rounded-md border border-rose-400/45 bg-rose-500/12 p-2.5 text-[11px] text-rose-300">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
          <span>{validationError}</span>
        </div>
      )}
    </div>
  );
};
