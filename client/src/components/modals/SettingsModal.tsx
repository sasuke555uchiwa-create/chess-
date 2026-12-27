import React, { useState } from "react";
import {
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  UserCheck,
  Volume2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { AnalysisMode, AppLanguage } from "@shared/chess";
import { COACH_PERSONA_LIST } from "@shared/coachPersonas";
import { CoachAvatar } from "@/components/coach/CoachAvatar";
import { CoachCountryFlag } from "@/components/coach/CoachCountryFlag";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  buildCoachRequestHeaders,
  sanitizeGeminiApiKey,
} from "@/lib/cloudSync";
import {
  getPieceStyleLabel,
  getSoundPackLabel,
  getThemeLabel,
  LANGUAGE_LABELS,
  SUPPORTED_LANGUAGES,
} from "@/lib/i18n";
import {
  BOARD_THEMES,
  clampBoardSizePx,
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODEL_OPTIONS,
  MAX_BOARD_SIZE_PX,
  MIN_BOARD_SIZE_PX,
  PIECE_STYLES,
  playChessSound,
  sanitizeGeminiModel,
  SOUND_PACKS,
  type BoardThemeKey,
  type PieceStyleKey,
  type SoundPackKey,
  type StudioPreferences,
} from "@/lib/preferences";
import { ChessPieceSvg } from "@/components/ChessPieces";
import { PWAInstallButton } from "@/components/layout/PWAInstallControl";

interface SettingsModalProps {
  prefs: StudioPreferences;
  language: AppLanguage;
  isSignedIn: boolean;
  savedGeminiKeyPreview: string | null;
  onUpdatePrefs: (patch: Partial<StudioPreferences>) => void;
  onAnalysisModeChange: (mode: AnalysisMode) => void;
  onBoardResetSize: () => void;
  onSaveGeminiKey: (
    rawKey: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onClearGeminiKey: () => Promise<void>;
}

export function SettingsModal({
  prefs,
  language,
  isSignedIn,
  savedGeminiKeyPreview,
  onUpdatePrefs,
  onAnalysisModeChange,
  onBoardResetSize,
  onSaveGeminiKey,
  onClearGeminiKey,
}: SettingsModalProps) {
  const { t } = useLanguage();
  const [keyInput, setKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [clearingKey, setClearingKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const handleSaveKey = async () => {
    const clean = sanitizeGeminiApiKey(keyInput);
    if (!clean) {
      setKeyStatus({ kind: "error", text: t("settings.aiKeyInvalidFormat") });
      return;
    }
    setSavingKey(true);
    setKeyStatus(null);
    try {
      const res = await onSaveGeminiKey(clean);
      if (res.ok) {
        setKeyInput("");
        setShowKey(false);
        toast.success(t("settings.aiKeySavedToast"));
      } else {
        setKeyStatus({
          kind: "error",
          text: res.error || t("settings.aiKeyInvalidFormat"),
        });
      }
    } finally {
      setSavingKey(false);
    }
  };

  const handleTestKey = async () => {
    const hasDraft = keyInput.trim().length > 0;
    let overrideKey: string | null | undefined = undefined;
    if (hasDraft) {
      const clean = sanitizeGeminiApiKey(keyInput);
      if (!clean) {
        setKeyStatus({ kind: "error", text: t("settings.aiKeyInvalidFormat") });
        return;
      }
      overrideKey = clean;
    } else if (!savedGeminiKeyPreview) {
      setKeyStatus({ kind: "error", text: t("settings.aiKeyInvalidFormat") });
      return;
    }

    setTestingKey(true);
    setKeyStatus(null);
    try {
      const res = await fetch("/api/coach/test-key", {
        method: "POST",
        headers: buildCoachRequestHeaders(
          undefined,
          overrideKey,
          prefs.geminiModel
        ),
        body: JSON.stringify({ language }),
      });
      const data = (await res.json()) as {
        valid?: boolean;
        model?: string;
        error?: string;
      };
      if (res.ok && data.valid) {
        setKeyStatus({
          kind: "success",
          text: t("settings.aiKeyTestSuccess", {
            model: data.model || prefs.geminiModel || DEFAULT_GEMINI_MODEL,
          }),
        });
      } else {
        setKeyStatus({
          kind: "error",
          text: data.error || t("settings.aiKeyInvalidFormat"),
        });
      }
    } catch {
      setKeyStatus({
        kind: "error",
        text: t("settings.aiKeyInvalidFormat"),
      });
    } finally {
      setTestingKey(false);
    }
  };

  const handleClearKey = async () => {
    setClearingKey(true);
    setKeyStatus(null);
    try {
      await onClearGeminiKey();
      setKeyInput("");
      setShowKey(false);
      toast.success(t("settings.aiKeyClearedToast"));
    } finally {
      setClearingKey(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="settings-modal-body">
      {/* Cloud Sync Status Banner */}
      <div className="rounded-lg bg-[var(--surface-2)]/65 border border-[var(--border-subtle)] px-3 py-2 flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
        <Cloud
          className={`w-3.5 h-3.5 shrink-0 ${
            isSignedIn ? "text-[#81B64C]" : "text-[var(--text-muted)]"
          }`}
        />
        <span>
          {isSignedIn ? t("settings.syncCloud") : t("settings.syncLocal")}
        </span>
      </div>

      {/* Standalone PWA Install / Status Row */}
      <PWAInstallButton variant="settings" />

      {/* Language Selector */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
          <Globe className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          <span>{t("settings.language")}</span>
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {SUPPORTED_LANGUAGES.map((code) => {
            const active = language === code;
            const meta = LANGUAGE_LABELS[code];
            return (
              <button
                key={code}
                type="button"
                onClick={() => onUpdatePrefs({ language: code })}
                aria-pressed={active}
                data-testid={`settings-lang-${code}`}
                className={`py-2 px-2.5 rounded-lg text-xs border flex items-center justify-center gap-1.5 transition-colors ${
                  active
                    ? "bg-[#81B64C]/20 border-[var(--accent-primary)] text-white font-bold"
                    : "bg-[var(--surface-2)]/60 hover:bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                <span className="font-mono text-[10px] text-[var(--accent-primary)]">
                  {meta.code}
                </span>
                <span>{meta.native}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Coach Personality & Expressive Avatar */}
      <div
        className="rounded-lg bg-[var(--surface-2)]/55 border border-[var(--border-subtle)] p-3 space-y-2.5"
        data-testid="settings-coach-persona-section"
      >
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-[#26C2A3] shrink-0" />
            <span>{t("coachPersona.sectionTitle")}</span>
          </label>
          <span className="text-[10px] font-semibold text-[#26C2A3]">
            {t("coachPersona.moreSoon")}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {COACH_PERSONA_LIST.map((persona, index) => {
            const active = prefs.selectedCoachId === persona.id;
            const spanFullRow =
              COACH_PERSONA_LIST.length % 2 === 1 &&
              index === COACH_PERSONA_LIST.length - 1;
            return (
              <button
                key={persona.id}
                type="button"
                aria-pressed={active}
                data-testid={`settings-coach-${persona.id}`}
                onClick={() => onUpdatePrefs({ selectedCoachId: persona.id })}
                className={`rounded-xl p-2.5 border text-start flex items-center gap-2.5 transition-colors ${
                  spanFullRow ? "sm:col-span-2" : ""
                } ${
                  active
                    ? "bg-[#26C2A3]/15 border-[#26C2A3]/60 text-white shadow-sm"
                    : "bg-[var(--background)]/70 hover:bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                <CoachAvatar
                  coachId={persona.id}
                  variant="portrait"
                  sizeClass="w-11 h-11"
                  useGif={active && prefs.coachUseGif}
                  classification={active ? "best" : null}
                  triggerKey={active ? `settings-active-${persona.id}` : `settings-idle-${persona.id}`}
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      dir="ltr"
                      className="px-1.5 py-[2px] rounded-[3px] text-[9px] font-mono font-extrabold text-white leading-none tracking-tight shrink-0"
                      style={{ backgroundColor: persona.titleBadgeBgColor }}
                    >
                      {persona.titleBadge}
                    </span>
                    <span className="text-xs font-bold truncate">
                      {persona.name[language].replace(/^(?:GM|IM|FM|NM|WGM|WIM)\s+/i, "")}
                    </span>
                    <CoachCountryFlag
                      countryCode={persona.countryCode}
                      label={persona.originLabel[language]}
                      size="xs"
                    />
                  </div>
                  <p className="text-[10px] text-[var(--text-muted)] line-clamp-2 leading-snug">
                    {persona.subtitle[language]}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          <label className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] cursor-pointer rounded-md bg-[var(--background)]/55 px-2.5 py-1.5 border border-[var(--border-subtle)]">
            <span>{t("coachPersona.showAvatarToggle")}</span>
            <input
              type="checkbox"
              checked={prefs.showCoachAvatar}
              onChange={(e) =>
                onUpdatePrefs({ showCoachAvatar: e.target.checked })
              }
              data-testid="settings-coach-avatar-toggle"
              className="accent-[#26C2A3] w-3.5 h-3.5"
            />
          </label>
          <label className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] cursor-pointer rounded-md bg-[var(--background)]/55 px-2.5 py-1.5 border border-[var(--border-subtle)]">
            <span>{t("coachPersona.animateToggle")}</span>
            <input
              type="checkbox"
              checked={prefs.coachUseGif}
              onChange={(e) =>
                onUpdatePrefs({ coachUseGif: e.target.checked })
              }
              data-testid="settings-coach-gif-toggle"
              className="accent-[#26C2A3] w-3.5 h-3.5"
            />
          </label>
        </div>

        <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
          {t("coachPersona.comingSoonHint")}
        </p>
      </div>

      {/* AI Provider / Personal Gemini API Key */}
      <div
        className="rounded-lg bg-[var(--surface-2)]/55 border border-[var(--border-subtle)] p-3 space-y-2.5"
        data-testid="settings-ai-key-section"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="settings-gemini-api-key"
            className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
            <span>{t("settings.aiKeyTitle")}</span>
          </label>
          <span className="text-[10px] text-[var(--text-muted)]">
            {isSignedIn
              ? t("settings.aiKeySyncCloud")
              : t("settings.aiKeySyncLocal")}
          </span>
        </div>

        <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
          {t("settings.aiKeyNote")}
        </p>

        {savedGeminiKeyPreview && (
          <div
            data-testid="settings-ai-key-preview"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#81B64C]/15 border border-[#81B64C]/35 text-[11px] font-mono text-[#A7E16C]"
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              {t("settings.aiKeySavedPreview", {
                preview: savedGeminiKeyPreview,
              })}
            </span>
          </div>
        )}

        <div className="relative">
          <input
            id="settings-gemini-api-key"
            type={showKey ? "text" : "password"}
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            value={keyInput}
            onChange={(e) => {
              setKeyInput(e.target.value);
              if (keyStatus) setKeyStatus(null);
            }}
            placeholder={t("settings.aiKeyPlaceholder")}
            data-testid="settings-ai-key-input"
            className="w-full rounded-lg bg-[var(--background)] border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none ps-3 pe-9 py-2 text-xs font-mono text-white placeholder:text-[var(--text-muted)]"
          />
          <button
            type="button"
            onClick={() => setShowKey((prev) => !prev)}
            aria-label={
              showKey ? t("settings.aiKeyHide") : t("settings.aiKeyShow")
            }
            data-testid="settings-ai-key-toggle"
            className="absolute end-2 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--text-muted)] hover:text-white transition-colors"
          >
            {showKey ? (
              <EyeOff className="w-3.5 h-3.5" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSaveKey()}
            disabled={savingKey || !keyInput.trim()}
            data-testid="settings-ai-key-save"
            className="px-3 py-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[#8ec555] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold text-white transition-colors inline-flex items-center gap-1.5"
          >
            {savingKey && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>{t("settings.aiKeySave")}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleTestKey()}
            disabled={testingKey || (!keyInput.trim() && !savedGeminiKeyPreview)}
            data-testid="settings-ai-key-test"
            className="px-3 py-1.5 rounded-md bg-[var(--surface-2)] hover:bg-[var(--surface-3)] disabled:opacity-45 disabled:cursor-not-allowed border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-secondary)] hover:text-white transition-colors inline-flex items-center gap-1.5"
          >
            {testingKey && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>
              {testingKey
                ? t("settings.aiKeyTesting")
                : t("settings.aiKeyTest")}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleClearKey()}
            disabled={clearingKey || (!savedGeminiKeyPreview && !keyInput)}
            data-testid="settings-ai-key-clear"
            className="px-3 py-1.5 rounded-md bg-transparent hover:bg-[#EF4444]/15 disabled:opacity-40 disabled:cursor-not-allowed border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)] hover:text-[#EF4444] transition-colors ms-auto"
          >
            {t("settings.aiKeyClear")}
          </button>
        </div>

        {keyStatus && (
          <div
            data-testid="settings-ai-key-status"
            className={`text-[11px] flex items-center gap-1.5 rounded-md px-2.5 py-1.5 border ${
              keyStatus.kind === "success"
                ? "bg-[#81B64C]/12 border-[#81B64C]/35 text-[#A7E16C]"
                : "bg-[#EF4444]/12 border-[#EF4444]/35 text-[#FCA5A5]"
            }`}
          >
            {keyStatus.kind === "success" ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <XCircle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{keyStatus.text}</span>
          </div>
        )}

        {/* Compact Optional Gemini Model Selector */}
        <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="settings-gemini-model"
              className="text-[11px] font-semibold text-[var(--text-secondary)]"
            >
              {t("settings.aiModelLabel")}
            </label>
          </div>
          <select
            id="settings-gemini-model"
            dir="ltr"
            value={prefs.geminiModel || DEFAULT_GEMINI_MODEL}
            onChange={(e) =>
              onUpdatePrefs({
                geminiModel: sanitizeGeminiModel(e.target.value),
              })
            }
            data-testid="settings-ai-model-select"
            className="w-full rounded-lg bg-[var(--background)] border border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none px-2.5 py-1.5 text-xs font-mono text-white"
          >
            {GEMINI_MODEL_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {t(opt.labelKey)}
              </option>
            ))}
          </select>
          <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
            {t("settings.aiModelHint")}
          </p>
        </div>
      </div>

      {/* Board Themes with 2x2 Mini Swatch */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[var(--text-secondary)] block">
          {t("settings.boardTheme")}
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(BOARD_THEMES) as BoardThemeKey[]).map((key) => {
            const theme = BOARD_THEMES[key];
            const isSelected = prefs.boardTheme === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onUpdatePrefs({ boardTheme: key })}
                aria-pressed={isSelected}
                className={`px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-2 border transition-colors ${
                  isSelected
                    ? "bg-[#81B64C]/20 border-[var(--accent-primary)] text-white font-semibold"
                    : "bg-[var(--surface-2)]/60 hover:bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                <span
                  className="w-7 h-7 rounded overflow-hidden grid grid-cols-2 grid-rows-2 shrink-0 border-2 shadow-sm"
                  style={{ borderColor: theme.frame }}
                  aria-hidden="true"
                >
                  <span style={{ backgroundColor: theme.light }} />
                  <span style={{ backgroundColor: theme.dark }} />
                  <span style={{ backgroundColor: theme.dark }} />
                  <span style={{ backgroundColor: theme.light }} />
                </span>
                <span className="truncate">{getThemeLabel(key, language)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Piece Styles with White King + Black Knight Live Preview */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[var(--text-secondary)] block">
          {t("settings.pieceStyle")}
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {(Object.keys(PIECE_STYLES) as PieceStyleKey[]).map((key) => {
            const isSelected = prefs.pieceStyle === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onUpdatePrefs({ pieceStyle: key })}
                aria-pressed={isSelected}
                data-testid={`settings-piece-style-${key}`}
                className={`py-1.5 px-2 rounded-lg text-[11px] border flex flex-col items-center justify-center gap-1 transition-colors ${
                  isSelected
                    ? "bg-[#81B64C]/20 border-[var(--accent-primary)] text-white font-bold"
                    : "bg-[var(--surface-2)]/60 hover:bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                <div
                  className="flex items-center justify-center gap-1 rounded px-1.5 py-0.5"
                  style={{
                    backgroundColor: BOARD_THEMES[prefs.boardTheme].dark,
                  }}
                  aria-hidden="true"
                >
                  <div className="w-6 h-6">
                    <ChessPieceSvg type="k" color="w" styleKey={key} />
                  </div>
                  <div className="w-6 h-6">
                    <ChessPieceSvg type="n" color="b" styleKey={key} />
                  </div>
                </div>
                <span className="truncate max-w-full whitespace-nowrap">
                  {getPieceStyleLabel(key, language)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sound Packs + Preview Button */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-[var(--text-secondary)]">
            {t("settings.soundPack")}
          </label>
          <button
            type="button"
            onClick={() => {
              playChessSound("move", prefs.soundPack);
              window.setTimeout(() => {
                playChessSound("capture", prefs.soundPack);
              }, 180);
            }}
            className="px-2.5 py-1 rounded-md bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--accent-primary)] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{t("settings.testSound")}</span>
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(SOUND_PACKS) as SoundPackKey[]).map((key) => {
            const isSelected = prefs.soundPack === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onUpdatePrefs({ soundPack: key })}
                aria-pressed={isSelected}
                className={`py-2 px-3 rounded-lg text-xs border text-start flex items-center justify-between gap-2 transition-colors ${
                  isSelected
                    ? "bg-[#81B64C]/20 border-[var(--accent-primary)] text-white font-semibold"
                    : "bg-[var(--surface-2)]/60 hover:bg-[var(--surface-2)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                <span className="truncate">
                  {getSoundPackLabel(key, language)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Analysis Mode */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[var(--text-secondary)] block">
          {t("settings.defaultMode")}
        </label>
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[var(--background)] border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => onAnalysisModeChange("standard")}
            aria-pressed={prefs.analysisMode === "standard"}
            data-testid="settings-mode-standard"
            className={`py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              prefs.analysisMode === "standard"
                ? "bg-[var(--accent-primary)] text-white font-bold"
                : "text-[var(--text-muted)] hover:text-white"
            }`}
          >
            {t("analysis.standardMode")}
          </button>
          <button
            type="button"
            onClick={() => onAnalysisModeChange("deep")}
            aria-pressed={prefs.analysisMode === "deep"}
            data-testid="settings-mode-deep"
            className={`py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              prefs.analysisMode === "deep"
                ? "bg-[var(--accent-primary)] text-white font-bold"
                : "text-[var(--text-muted)] hover:text-white"
            }`}
          >
            {t("analysis.deepMode")}
          </button>
        </div>
      </div>

      {/* Engine Depth */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[var(--text-secondary)] block">
          {t("settings.analysisDepth")}
        </label>
        <div className="grid grid-cols-4 gap-1.5">
          {[10, 11, 12, 14].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onUpdatePrefs({ analysisDepth: d })}
              className={`py-1.5 px-2 rounded-lg font-mono tabular-nums text-xs border ${
                prefs.analysisDepth === d
                  ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)] font-bold"
                  : "bg-[var(--surface-2)]/60 border-[var(--border-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              {t("analysis.depthLabel", { depth: d })}
            </button>
          ))}
        </div>
      </div>

      {/* Board Size */}
      <div className="space-y-1.5 pt-1 border-t border-[var(--border-subtle)]">
        <div className="flex items-center justify-between gap-2 pt-2">
          <label
            htmlFor="settings-board-size-slider"
            className="text-xs font-semibold text-[var(--text-secondary)]"
          >
            {t("settings.boardSize")}
          </label>
          <div className="flex items-center gap-2">
            <span className="font-mono tabular-nums text-[11px] text-[var(--accent-primary)]">
              {prefs.boardSizePx
                ? t("settings.boardSizeCustom", {
                    size: prefs.boardSizePx,
                  })
                : t("settings.boardSizeAuto", { size: 560 })}
            </span>
            {prefs.boardSizePx !== null && (
              <button
                type="button"
                onClick={onBoardResetSize}
                data-testid="settings-reset-board-size"
                className="text-[11px] text-[var(--text-muted)] hover:text-white underline"
              >
                {t("settings.resetBoardSize")}
              </button>
            )}
          </div>
        </div>
        <input
          id="settings-board-size-slider"
          type="range"
          min={MIN_BOARD_SIZE_PX}
          max={MAX_BOARD_SIZE_PX}
          step={10}
          value={prefs.boardSizePx ?? 560}
          onChange={(e) =>
            onUpdatePrefs({
              boardSizePx: clampBoardSizePx(Number(e.target.value)),
            })
          }
          className="w-full accent-[#81B64C] cursor-pointer"
        />
      </div>

      {/* Behavior Toggles */}
      <div className="space-y-2 pt-1 border-t border-[var(--border-subtle)]">
        <label className="flex items-center justify-between text-xs text-[var(--text-secondary)] cursor-pointer pt-2">
          <span>{t("settings.soundToggle")}</span>
          <input
            type="checkbox"
            checked={prefs.soundEnabled}
            onChange={(e) => onUpdatePrefs({ soundEnabled: e.target.checked })}
            className="accent-[#81B64C] w-4 h-4"
          />
        </label>
        <label className="flex items-center justify-between text-xs text-[var(--text-secondary)] cursor-pointer">
          <span>{t("settings.coordsToggle")}</span>
          <input
            type="checkbox"
            checked={prefs.showCoordinates}
            onChange={(e) =>
              onUpdatePrefs({ showCoordinates: e.target.checked })
            }
            data-testid="settings-coords-toggle"
            className="accent-[#81B64C] w-4 h-4"
          />
        </label>
        <label className="flex items-center justify-between text-xs text-[var(--text-secondary)] cursor-pointer">
          <span>{t("settings.bestArrowToggle")}</span>
          <input
            type="checkbox"
            checked={prefs.showBestMoveArrow}
            onChange={(e) =>
              onUpdatePrefs({ showBestMoveArrow: e.target.checked })
            }
            className="accent-[#81B64C] w-4 h-4"
          />
        </label>
        <label className="flex items-center justify-between text-xs text-[var(--text-secondary)] cursor-pointer">
          <span>{t("settings.animationsToggle")}</span>
          <input
            type="checkbox"
            checked={prefs.animationsEnabled}
            onChange={(e) =>
              onUpdatePrefs({ animationsEnabled: e.target.checked })
            }
            className="accent-[#81B64C] w-4 h-4"
          />
        </label>
        <label className="flex items-center justify-between text-xs text-[var(--text-secondary)] cursor-pointer">
          <span>{t("settings.premovesToggle")}</span>
          <input
            type="checkbox"
            checked={prefs.premovesEnabled}
            onChange={(e) =>
              onUpdatePrefs({ premovesEnabled: e.target.checked })
            }
            data-testid="settings-premoves-toggle"
            className="accent-[#81B64C] w-4 h-4"
          />
        </label>
      </div>
    </div>
  );
}
