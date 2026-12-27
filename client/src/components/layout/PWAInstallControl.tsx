import React, { useState } from "react";
import { CheckCircle2, Download, Share2, WifiOff, X } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useOnlineStatus, usePWAInstall } from "@/hooks/usePWAInstall";

interface PWAInstallButtonProps {
  variant: "sidebar" | "menuitem" | "settings";
  onTriggered?: () => void;
}

export function PWAInstallButton({
  variant,
  onTriggered,
}: PWAInstallButtonProps) {
  const { t } = useLanguage();
  const { isInstallable, isInstalled, isIOS, isDismissed, install, dismiss } =
    usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const canPrompt = isInstallable || isIOS;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onTriggered?.();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
      onTriggered?.();
    }
  };

  if (variant === "settings") {
    if (!isInstalled && !canPrompt) return null;
    return (
      <>
        <div
          data-testid="settings-pwa-install-row"
          className="rounded-lg bg-[var(--surface-2)]/65 border border-[var(--border-subtle)] px-3 py-2.5 flex items-center justify-between gap-3"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs font-semibold text-white flex items-center gap-1.5">
              {isInstalled ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#81B64C] shrink-0" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#81B64C] shrink-0" />
              )}
              <span>
                {isInstalled ? t("pwa.installedLabel") : t("pwa.installBtn")}
              </span>
            </div>
            {!isInstalled && (
              <p className="text-[10.5px] text-[var(--text-muted)] leading-snug">
                {t("pwa.installDesc")}
              </p>
            )}
          </div>
          {!isInstalled && (
            <button
              type="button"
              onClick={() => void handleClick()}
              data-testid="settings-pwa-install-button"
              className="px-3 py-1.5 rounded-lg bg-[#81B64C] hover:bg-[#93C75D] text-[#141711] text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t("pwa.installBtn")}</span>
            </button>
          )}
        </div>
        {showIOSGuide && (
          <IOSInstallModal onClose={() => setShowIOSGuide(false)} />
        )}
      </>
    );
  }

  if (isInstalled || !canPrompt) {
    return null;
  }

  if (variant === "menuitem") {
    return (
      <>
        <button
          type="button"
          role="menuitem"
          onClick={() => void handleClick()}
          data-testid="menu-pwa-install-button"
          className="w-full px-2.5 py-2 rounded-lg text-xs text-[#B9EA85] hover:bg-[#81B64C]/15 hover:text-white flex items-center gap-2 text-start interactive-surface"
        >
          <Download className="w-3.5 h-3.5 text-[#81B64C] shrink-0" />
          <span className="truncate">{t("pwa.installBtn")}</span>
        </button>
        {showIOSGuide && (
          <IOSInstallModal onClose={() => setShowIOSGuide(false)} />
        )}
      </>
    );
  }

  // Sidebar subtle dismissible control
  if (isDismissed) {
    return null;
  }

  return (
    <>
      <div
        data-testid="sidebar-pwa-install-banner"
        className="w-full rounded-lg bg-[#81B64C]/12 border border-[#81B64C]/30 px-2 py-1.5 flex items-center justify-between gap-1"
      >
        <button
          type="button"
          onClick={() => void handleClick()}
          data-testid="sidebar-pwa-install-button"
          className="flex-1 min-w-0 flex items-center gap-1.5 text-start text-[11.5px] font-bold text-[#B9EA85] hover:text-white transition-colors"
        >
          <Download className="w-3.5 h-3.5 shrink-0 text-[#81B64C]" />
          <span className="truncate">{t("pwa.installBtn")}</span>
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t("pwa.dismiss")}
          title={t("pwa.dismiss")}
          data-testid="sidebar-pwa-dismiss-button"
          className="p-0.5 rounded text-[var(--text-muted)] hover:text-white hover:bg-white/[0.08] shrink-0 transition-colors"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
      {showIOSGuide && (
        <IOSInstallModal onClose={() => setShowIOSGuide(false)} />
      )}
    </>
  );
}

function IOSInstallModal({ onClose }: { onClose: () => void }) {
  const { t } = useLanguage();
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("pwa.iosTitle")}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl surface-elevated p-5 space-y-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#81B64C] shrink-0" />
            <span>{t("pwa.iosTitle")}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("board.close")}
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
          <p>{t("pwa.iosStep1")}</p>
          <p>{t("pwa.iosStep2")}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2 rounded-lg bg-[#81B64C] hover:bg-[#93C75D] text-[#141711] text-xs font-bold transition-colors"
        >
          {t("settings.done")}
        </button>
      </div>
    </div>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const { t } = useLanguage();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="pwa-offline-indicator"
      className="fixed bottom-16 md:bottom-4 start-4 z-50 inline-flex items-center gap-2 rounded-lg bg-[#21201d]/95 border border-amber-500/45 px-3 py-1.5 text-[11px] font-semibold text-amber-200 shadow-lg backdrop-blur-sm"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>{t("pwa.offlineBanner")}</span>
    </div>
  );
}
