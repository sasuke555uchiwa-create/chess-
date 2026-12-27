import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Check,
  Copy,
  Download,
  Loader2,
  RectangleHorizontal,
  Share2,
  Square,
  X,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  generateShareCardPng,
  isWebShareFilesSupported,
  type ShareCardAspectRatio,
  type ShareCardPayload,
} from "@/lib/shareCardGenerator";

interface ShareCardModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payload: ShareCardPayload | null;
}

export function ShareCardModal({
  open,
  onOpenChange,
  payload,
}: ShareCardModalProps) {
  const { language, t } = useLanguage();
  const [aspectRatio, setAspectRatio] = useState<ShareCardAspectRatio>("16:9");
  const [rendering, setRendering] = useState(false);
  const [copiedJustNow, setCopiedJustNow] = useState(false);
  const [rendered, setRendered] = useState<{
    blob: Blob;
    file: File;
    dataUrl: string;
  } | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const canWebShare = isWebShareFilesSupported();

  useEffect(() => {
    if (!open || !payload) {
      setRendered(null);
      setRenderError(null);
      setCopiedJustNow(false);
      return;
    }

    let cancelled = false;
    setRendering(true);
    setRenderError(null);
    setCopiedJustNow(false);

    void generateShareCardPng(payload, { aspectRatio, language })
      .then((res) => {
        if (!cancelled) {
          setRendered(res);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRenderError(
            err instanceof Error ? err.message : "Failed to render card"
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setRendering(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, payload, aspectRatio, language]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onOpenChange]);

  if (!open || !payload) return null;

  const handleDownload = () => {
    if (!rendered) return;
    const link = document.createElement("a");
    link.href = rendered.dataUrl;
    link.download = rendered.file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    toast.success(t("shareCard.downloadedToast"));
  };

  const handleCopyImage = async () => {
    if (!rendered) return;
    if (
      typeof navigator === "undefined" ||
      !navigator.clipboard?.write ||
      typeof ClipboardItem === "undefined"
    ) {
      toast.error(t("shareCard.copyErrorToast"));
      return;
    }
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "image/png": rendered.blob,
        }),
      ]);
      setCopiedJustNow(true);
      toast.success(t("shareCard.copiedToast"));
      window.setTimeout(() => setCopiedJustNow(false), 2200);
    } catch {
      toast.error(t("shareCard.copyErrorToast"));
    }
  };

  const handleNativeShare = async () => {
    if (!rendered || !canWebShare) return;
    try {
      await navigator.share({
        files: [rendered.file],
        title: t("app.name"),
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      handleDownload();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("shareCard.modalTitle")}
      data-testid="share-card-modal"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
    >
      <div className="w-full max-w-[740px] rounded-2xl bg-[#21201D] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[#1B1A17] shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
              {t("shareCard.modalTitle")}
            </h2>
            <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
              {t("shareCard.subtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label={t("board.close")}
            data-testid="share-card-close-btn"
            className="w-8 h-8 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--text-muted)] hover:text-white flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Aspect Ratio Toggle & Live Preview */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 min-h-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div
              role="group"
              aria-label={t("shareCard.modalTitle")}
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#181715] border border-[var(--border-subtle)]"
            >
              <button
                type="button"
                data-testid="share-card-ratio-16-9"
                aria-pressed={aspectRatio === "16:9"}
                onClick={() => setAspectRatio("16:9")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  aspectRatio === "16:9"
                    ? "bg-[#26C2A3] text-[#081A17]"
                    : "text-[var(--text-secondary)] hover:text-white"
                }`}
              >
                <RectangleHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span>{t("shareCard.ratioLandscape")}</span>
              </button>

              <button
                type="button"
                data-testid="share-card-ratio-1-1"
                aria-pressed={aspectRatio === "1:1"}
                onClick={() => setAspectRatio("1:1")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  aspectRatio === "1:1"
                    ? "bg-[#26C2A3] text-[#081A17]"
                    : "text-[var(--text-secondary)] hover:text-white"
                }`}
              >
                <Square className="w-3.5 h-3.5 shrink-0" />
                <span>{t("shareCard.ratioSquare")}</span>
              </button>
            </div>

            <span
              dir="ltr"
              className="font-mono tabular-nums text-[11px] font-semibold text-[var(--text-muted)]"
            >
              {aspectRatio === "16:9" ? "1200 × 630 PNG" : "1080 × 1080 PNG"}
            </span>
          </div>

          {/* Preview Stage */}
          <div className="w-full rounded-xl bg-[#151412] border border-white/10 p-2.5 sm:p-3 flex items-center justify-center min-h-[220px]">
            {rendering || (!rendered && !renderError) ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-xs text-[var(--text-muted)]">
                <Loader2 className="w-6 h-6 animate-spin text-[#26C2A3]" />
                <span>{t("shareCard.rendering")}</span>
              </div>
            ) : renderError ? (
              <p className="text-xs text-[#FCA5A5] py-8 text-center">
                {renderError}
              </p>
            ) : rendered ? (
              <img
                src={rendered.dataUrl}
                alt={t("shareCard.modalTitle")}
                data-testid="share-card-preview-img"
                className={`rounded-lg shadow-lg object-contain ${
                  aspectRatio === "1:1"
                    ? "max-h-[380px] w-auto"
                    : "w-full max-h-[360px]"
                }`}
              />
            ) : null}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[#1B1A17] flex flex-wrap items-center justify-end gap-2.5 shrink-0">
          {canWebShare && (
            <button
              type="button"
              disabled={!rendered || rendering}
              onClick={handleNativeShare}
              data-testid="share-card-native-btn"
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#26C2A3] hover:bg-[#2ED5B4] text-[#071A17] text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>{t("shareCard.shareBtn")}</span>
            </button>
          )}

          <button
            type="button"
            disabled={!rendered || rendering}
            onClick={handleCopyImage}
            data-testid="share-card-copy-btn"
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 transition-colors"
          >
            {copiedJustNow ? (
              <Check className="w-3.5 h-3.5 text-[#81B64C] shrink-0" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#5EEAD4] shrink-0" />
            )}
            <span>{t("shareCard.copyBtn")}</span>
          </button>

          <button
            type="button"
            disabled={!rendered || rendering}
            onClick={handleDownload}
            data-testid="share-card-download-btn"
            className="min-h-[40px] px-4 py-2 rounded-xl btn-chess-primary text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>{t("shareCard.downloadBtn")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
