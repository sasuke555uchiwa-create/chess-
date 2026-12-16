import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { AppLanguage } from "@shared/chess";
import { LANGUAGE_LABELS, translate, type TranslationKey } from "../lib/i18n";
import { loadPreferences } from "../lib/preferences";

interface LanguageContextValue {
  language: AppLanguage;
  dir: "ltr" | "rtl";
  isRtl: boolean;
  setLanguage: (lang: AppLanguage) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function applyDocumentLanguage(lang: AppLanguage): void {
  if (typeof document === "undefined") return;
  const dir = lang === "ar" ? "rtl" : "ltr";
  document.documentElement.lang = lang;
  document.documentElement.dir = dir;
}

export function LanguageProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    const initial = loadPreferences().language;
    applyDocumentLanguage(initial);
    return initial;
  });

  useEffect(() => {
    applyDocumentLanguage(language);
  }, [language]);

  const setLanguage = useCallback((nextLang: AppLanguage) => {
    const safe: AppLanguage =
      nextLang === "fr" || nextLang === "ar" || nextLang === "en"
        ? nextLang
        : "en";
    applyDocumentLanguage(safe);
    setLanguageState(safe);
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) =>
      translate(language, key, vars),
    [language]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      dir: LANGUAGE_LABELS[language].dir,
      isRtl: language === "ar",
      setLanguage,
      t,
    }),
    [language, setLanguage, t]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return ctx;
}
