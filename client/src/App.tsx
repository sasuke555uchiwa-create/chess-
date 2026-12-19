import React from "react";
import { MotionConfig } from "framer-motion";
import { Route, Switch } from "wouter";
import { Toaster } from "sonner";
import { AuthProvider } from "./contexts/AuthContext";
import { LanguageProvider, useLanguage } from "./contexts/LanguageContext";
import Home from "./pages/Home";

function AppContent() {
  const { language } = useLanguage();
  const toastFont =
    language === "ar"
      ? '"IBM Plex Sans Arabic", "Inter", system-ui, sans-serif'
      : '"Inter", "IBM Plex Sans Arabic", system-ui, sans-serif';

  return (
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
      <Switch>
        <Route path="/" component={Home} />
        <Route component={Home} />
      </Switch>
    </MotionConfig>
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
