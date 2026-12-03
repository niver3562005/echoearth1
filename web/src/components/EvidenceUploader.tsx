import React, { useEffect, useState } from "react";
import { AlertTriangle, Camera, RefreshCw, Trash2, Upload } from "lucide-react";
import { ClientImageDiagnostics, evaluateClientImageQuality } from "../data/intelligence";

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
    if (!nextFile || !nextFile.type.startsWith("image/")) return;
    onFileChange(nextFile);
  };

  return (
    <div className="rounded-lg border border-[#31433B] bg-[#172522] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-xs font-semibold text-[#F0F4EF]">
          <Camera className="h-4 w-4 text-[#78A88A]" />
          {label}
        </span>
        {diagnostics && (
          <span
            className={`font-mono text-[10px] ${
              diagnostics.isDarkOrBlurry ? "text-[#D9A65A]" : "text-[#A6D6B5]"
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
          className={`flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed px-4 py-7 text-center transition ${
            dragOver
              ? "border-[#A6D6B5] bg-[#253630]"
              : "border-[#31433B] bg-[#101B19]/70 hover:border-[#78A88A]"
          }`}
        >
          <Upload className="h-5 w-5 text-[#78A88A]" />
          <p className="mt-2 text-xs font-medium text-[#F0F4EF]">
            Drag and drop photograph or click to select
          </p>
          <p className="mt-1 text-[11px] text-[#A0B1A7]">
            JPEG, PNG, or WebP · Resolution & lighting checked locally before Gemini call
          </p>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handleIncoming(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
        </label>
      ) : (
        <div className="space-y-2.5">
          <div className="relative overflow-hidden rounded-md border border-[#31433B] bg-[#101B19]">
            <img
              src={previewUrl}
              alt="Field evidence preview"
              className="max-h-52 w-full object-contain"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="truncate font-mono text-[11px] text-[#A0B1A7]">
              {file?.name} ({Math.round((file?.size || 0) / 1024)} KB)
            </span>
            <div className="flex items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1 rounded border border-[#31433B] bg-[#1D2C28] px-2.5 py-1 text-[11px] text-[#F0F4EF] hover:border-[#78A88A]">
                <RefreshCw className="h-3 w-3" />
                Replace
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleIncoming(e.target.files?.[0]);
                    e.currentTarget.value = "";
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => onFileChange(null, null)}
                className="flex items-center gap-1 rounded border border-[#D9786C]/40 bg-[#D9786C]/10 px-2.5 py-1 text-[11px] text-[#D9786C] hover:bg-[#D9786C]/20"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
            </div>
          </div>

          {diagnostics && diagnostics.notes.length > 0 && (
            <div className="flex items-start gap-2 rounded-md border border-[#D9A65A]/40 bg-[#D9A65A]/10 p-2.5 text-[11px] text-[#D9A65A]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
              <span>{diagnostics.notes.join(" ")}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
