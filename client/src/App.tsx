import React from "react";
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
    <>
      <Toaster
        position="bottom-center"
        toastOptions={{
          style: {
            background: "#041E2E",
            color: "#E6F2F8",
            border: "1px solid rgba(32, 197, 199, 0.35)",
            fontFamily: toastFont,
          },
        }}
      />
      <Switch>
        <Route path="/" component={Home} />
        <Route component={Home} />
      </Switch>
    </>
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

