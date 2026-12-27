import React from "react";
import { MotionConfig } from "framer-motion";
import { Route, Switch } from "wouter";
import { Toaster } from "sonner";
import type { AppLanguage } from "../../shared/chess";
import { AuthProvider } from "./contexts/AuthContext";
import { LanguageProvider, useLanguage } from "./contexts/LanguageContext";
import { OfflineIndicator } from "./components/layout/PWAInstallControl";
import Home from "./pages/Home";

const ERROR_COPY: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    reload: string;
    resetView: string;
  }
> = {
  en: {
    title: "Something went wrong",
    subtitle:
      "The app hit an unexpected issue. Reload to continue, or reset the current view state if the problem persists.",
    reload: "Reload",
    resetView: "Reset view state",
  },
  fr: {
    title: "Une erreur est survenue",
    subtitle:
      "L'application a rencontré un problème inattendu. Rechargez pour continuer ou réinitialisez l'affichage si le problème persiste.",
    reload: "Recharger",
    resetView: "Réinitialiser la vue",
  },
  ar: {
    title: "حدث خطأ غير متوقع",
    subtitle:
      "واجه التطبيق مشكلة غير متوقعة. أعد التحميل للمتابعة، أو أعد ضبط حالة العرض الحالية إذا استمرت المشكلة.",
    reload: "إعادة التحميل",
    resetView: "إعادة ضبط العرض",
  },
};

interface AppErrorBoundaryProps {
  language: AppLanguage;
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error("[AppErrorBoundary] Uncaught UI error:", error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetView = () => {
    try {
      sessionStorage.clear();
      if (window.location.search || window.location.hash) {
        window.history.replaceState(null, "", window.location.pathname || "/");
      }
    } catch {
      // Ignore storage/history restrictions
    }
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang = this.props.language;
    const copy = ERROR_COPY[lang] ?? ERROR_COPY.en;
    const isRtl = lang === "ar";
    const fontFamily =
      lang === "ar"
        ? '"IBM Plex Sans Arabic", "Inter", system-ui, sans-serif'
        : '"Inter", "IBM Plex Sans Arabic", system-ui, sans-serif';

    return (
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className="min-h-screen w-full bg-[#302E2B] text-[#F3F4F6] flex items-center justify-center p-6"
        style={{ fontFamily }}
      >
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl bg-[#262522] border border-white/10 p-6 shadow-2xl text-center space-y-4"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FA412D]/15 border border-[#FA412D]/30 text-[#FA412D] text-xl font-bold">
            !
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-semibold text-white">{copy.title}</h1>
            <p className="text-sm leading-relaxed text-[#9CA3AF]">
              {copy.subtitle}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#81B64C] hover:bg-[#93C75D] text-[#1A1C16] font-semibold text-sm transition-colors cursor-pointer"
            >
              {copy.reload}
            </button>
            <button
              type="button"
              onClick={this.handleResetView}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/12 text-[#E5E7EB] font-medium text-sm transition-colors cursor-pointer"
            >
              {copy.resetView}
            </button>
          </div>
        </div>
      </div>
    );
  }
}

function AppContent() {
  const { language } = useLanguage();
  const toastFont =
    language === "ar"
      ? '"IBM Plex Sans Arabic", "Inter", system-ui, sans-serif'
      : '"Inter", "IBM Plex Sans Arabic", system-ui, sans-serif';

  return (
    <AppErrorBoundary language={language}>
      <MotionConfig reducedMotion="user">
        <Toaster
          position="bottom-center"
          toastOptions={{
            style: {
              background: "#262522",
              color: "#F3F4F6",
              border: "1px solid rgba(255, 255, 255, 0.14)",
              boxShadow:
                "0 14px 36px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06)",
              fontFamily: toastFont,
              borderRadius: "12px",
            },
          }}
        />
        <OfflineIndicator />
        <Switch>
          <Route path="/" component={Home} />
          <Route component={Home} />
        </Switch>
      </MotionConfig>
    </AppErrorBoundary>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </LanguageProvider>
  );
}
