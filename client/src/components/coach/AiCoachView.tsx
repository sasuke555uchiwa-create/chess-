import React, { useCallback, useEffect, useRef, useState } from "react";
import type {
  CoachChatSession,
  CoachPlayerProfile,
  CoachSampleGame,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  type BulkPauseController,
  type BulkProfilingProgress,
  runBulkGameProfiling,
} from "@/lib/bulkGameProfiler";
import type { CoachPersonaId } from "@shared/coachPersonas";
import type { BoardThemeKey, PieceStyleKey } from "@/lib/preferences";
import { BulkProfilerSetup } from "./BulkProfilerSetup";

const LazyAiCoachChat = React.lazy(() =>
  import("./AiCoachChat").then((m) => ({ default: m.AiCoachChat }))
);

interface AiCoachViewProps {
  linkedLichessUsername: string | null;
  linkedChessComUsername: string | null;
  coachProfile: CoachPlayerProfile | null;
  coachChat: CoachChatSession;
  coachThreads?: CoachChatSession[];
  themeKey?: BoardThemeKey;
  pieceStyle?: PieceStyleKey;
  selectedCoachId?: CoachPersonaId;
  coachUseGif?: boolean;
  showCoachAvatar?: boolean;
  onUpdateCoachPrefs?: (patch: {
    selectedCoachId?: CoachPersonaId;
    coachUseGif?: boolean;
    showCoachAvatar?: boolean;
  }) => void;
  onSaveLinkedUsernames: (next: {
    lichess: string | null;
    chesscom: string | null;
  }) => Promise<void> | void;
  onProfileReady: (profile: CoachPlayerProfile) => void;
  onChatUpdate: (session: CoachChatSession) => void;
  onSelectThread?: (threadId: string) => void;
  onCreateNewThread?: () => void;
  onDeleteThread?: (threadId: string) => void;
  onAnalyzeSampleGame: (game: CoachSampleGame) => void;
  onPracticeSampleGame?: (game: CoachSampleGame) => void;
  onPlaySampleGameVsBot?: (game: CoachSampleGame) => void;
  onOpenLearn: () => void;
  onOpenSettings?: () => void;
}

export function AiCoachView({
  linkedLichessUsername,
  linkedChessComUsername,
  coachProfile,
  coachChat,
  coachThreads,
  themeKey,
  pieceStyle,
  selectedCoachId,
  coachUseGif,
  showCoachAvatar,
  onUpdateCoachPrefs,
  onSaveLinkedUsernames,
  onProfileReady,
  onChatUpdate,
  onSelectThread,
  onCreateNewThread,
  onDeleteThread,
  onAnalyzeSampleGame,
  onPracticeSampleGame,
  onPlaySampleGameVsBot,
  onOpenLearn,
  onOpenSettings,
}: AiCoachViewProps) {
  const { t } = useLanguage();
  const [reanalyzeOpen, setReanalyzeOpen] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState<BulkProfilingProgress | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const pausedRef = useRef(false);
  const resumeResolversRef = useRef<Array<() => void>>([]);

  const releasePausedWaiters = useCallback(() => {
    const waiters = resumeResolversRef.current.splice(0);
    for (const resolve of waiters) {
      resolve();
    }
  }, []);

  useEffect(() => {
    return () => {
      pausedRef.current = false;
      releasePausedWaiters();
      abortRef.current?.abort();
    };
  }, [releasePausedWaiters]);

  const mapProfilingError = useCallback(
    (err: unknown): string => {
      const msg = err instanceof Error ? err.message : String(err || "");
      if (msg === "USER_NOT_FOUND") {
        return t("coach2.error.userNotFound");
      }
      if (msg === "NO_GAMES_FOUND") {
        return t("coach2.error.noGames");
      }
      if (msg === "NO_LINKED_ACCOUNTS") {
        return t("coach2.setup.needAccount");
      }
      if (msg === "INVALID_USERNAME") {
        return t("linked.invalidUsername");
      }
      if (msg === "RATE_LIMITED") {
        return t("coach2.error.rateLimited");
      }
      if (msg === "REQUEST_TIMEOUT") {
        return t("linked.timeout", { platform: "Lichess / Chess.com" });
      }
      return t("coach2.error.generic");
    },
    [t]
  );

  const handleStartProfiling = useCallback(
    async (params: {
      lichess: string | null;
      chesscom: string | null;
      targetGamesCount: number;
    }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      pausedRef.current = false;
      setIsPaused(false);
      releasePausedWaiters();
      setErrorMessage(null);
      setIsRunning(true);
      setProgress({
        stage: "fetching",
        fetchedCount: 0,
        targetCount: params.targetGamesCount,
        scannedCount: 0,
        evaluatedCount: 0,
        totalToEvaluate: 0,
        currentLabel: params.lichess || params.chesscom || "",
      });

      const pauseController: BulkPauseController = {
        waitIfPaused: () => {
          if (!pausedRef.current) return Promise.resolve();
          return new Promise<void>((resolve) => {
            resumeResolversRef.current.push(resolve);
          });
        },
      };

      try {
        if (
          params.lichess !== linkedLichessUsername ||
          params.chesscom !== linkedChessComUsername
        ) {
          void Promise.resolve(
            onSaveLinkedUsernames({
              lichess: params.lichess,
              chesscom: params.chesscom,
            })
          ).catch(() => {});
        }

        const profile = await runBulkGameProfiling({
          lichessUsername: params.lichess,
          chessComUsername: params.chesscom,
          targetGamesCount: params.targetGamesCount,
          signal: controller.signal,
          pauseController,
          onProgress: (nextProgress) => {
            setProgress(nextProgress);
          },
        });

        if (controller.signal.aborted) return;
        onProfileReady(profile);
        setReanalyzeOpen(false);
      } catch (err) {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          setErrorMessage(t("coach2.error.aborted"));
        } else {
          setErrorMessage(mapProfilingError(err));
        }
      } finally {
        pausedRef.current = false;
        setIsPaused(false);
        releasePausedWaiters();
        setIsRunning(false);
      }
    },
    [
      linkedLichessUsername,
      linkedChessComUsername,
      onSaveLinkedUsernames,
      onProfileReady,
      mapProfilingError,
      releasePausedWaiters,
      t,
    ]
  );

  const handleTogglePause = useCallback(() => {
    const nextPaused = !pausedRef.current;
    pausedRef.current = nextPaused;
    setIsPaused(nextPaused);
    if (!nextPaused) {
      releasePausedWaiters();
    }
  }, [releasePausedWaiters]);

  const handleCancel = useCallback(() => {
    pausedRef.current = false;
    setIsPaused(false);
    releasePausedWaiters();
    abortRef.current?.abort();
  }, [releasePausedWaiters]);

  const showSetup = !coachProfile || reanalyzeOpen || isRunning;

  return (
    <div
      data-testid="ai-coach-view"
      className={
        showSetup
          ? "w-full min-h-0 flex-1 flex flex-col overflow-y-auto pb-4"
          : "w-full min-h-0 flex-1 flex flex-col overflow-hidden"
      }
    >
      {showSetup ? (
        <BulkProfilerSetup
          linkedLichessUsername={linkedLichessUsername}
          linkedChessComUsername={linkedChessComUsername}
          hasExistingProfile={Boolean(coachProfile)}
          isRunning={isRunning}
          isPaused={isPaused}
          progress={progress}
          errorMessage={errorMessage}
          onStartProfiling={handleStartProfiling}
          onTogglePause={handleTogglePause}
          onCancel={handleCancel}
          onBackToChat={
            coachProfile
              ? () => {
                  setErrorMessage(null);
                  setReanalyzeOpen(false);
                }
              : undefined
          }
        />
      ) : (
        <React.Suspense
          fallback={
            <div
              data-testid="coach-chat-loading-fallback"
              className="flex-1 min-h-[280px] flex items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-1)]"
            >
              <div className="w-6 h-6 rounded-full border-2 border-white/15 border-t-[#A7E16C] animate-spin" />
            </div>
          }
        >
          <LazyAiCoachChat
            profile={coachProfile}
            chatSession={coachChat}
            threads={coachThreads}
            themeKey={themeKey}
            pieceStyle={pieceStyle}
            selectedCoachId={selectedCoachId}
            coachUseGif={coachUseGif}
            showCoachAvatar={showCoachAvatar}
            onUpdateCoachPrefs={onUpdateCoachPrefs}
            onUpdateChat={onChatUpdate}
            onSelectThread={onSelectThread}
            onCreateNewThread={onCreateNewThread}
            onDeleteThread={onDeleteThread}
            onRequestReanalyze={() => {
              setErrorMessage(null);
              setReanalyzeOpen(true);
            }}
            onAnalyzeSampleGame={onAnalyzeSampleGame}
            onPracticeSampleGame={onPracticeSampleGame}
            onPlaySampleGameVsBot={onPlaySampleGameVsBot}
            onOpenLearn={onOpenLearn}
            onOpenSettings={onOpenSettings}
          />
        </React.Suspense>
      )}
    </div>
  );
}
