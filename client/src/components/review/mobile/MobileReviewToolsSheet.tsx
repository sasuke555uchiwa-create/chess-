import React, { memo, useState } from "react";
import {
  Award,
  BookOpen,
  Copy,
  Cpu,
  Download,
  FlipVertical2,
  Navigation,
  RotateCcw,
  Share2,
  ShieldAlert,
  SmilePlus,
  Sparkles,
  Star,
  Swords,
  X,
} from "lucide-react";
import { Drawer } from "vaul";
import type { GameReviewResult } from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";
import type { EngineLine } from "@/lib/chessEngine";
import type { BoardStampId } from "../../BoardAnnotationPalette";
import { BoardAnnotationPalette } from "../../BoardAnnotationPalette";
import { ExplorerTab } from "../ExplorerTab";

type ToolsSheetView = "tools" | "engine" | "openings" | "tablebase";

interface MobileReviewToolsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  review: GameReviewResult | null;
  activeFen: string;
  freeLines: EngineLine[];
  openingInfo: { eco: string; nameAr: string } | null;
  isAnalyzing: boolean;
  showBestMoveArrow: boolean;
  isFavorite: boolean;
  activeStamp: BoardStampId | null;
  stampCount: number;
  onSelectStamp: (stamp: BoardStampId | null) => void;
  onClearAllStamps: () => void;
  onFlipBoard: () => void;
  onToggleBestArrow: () => void;
  onCopyFen: () => void;
  onExportPgn: () => void;
  onToggleFavorite?: () => void;
  onShareReview: () => void;
  onUpgradeToDeep?: () => void;
  onReanalyze: () => void;
  onOpenReport: () => void;
  onApplyBestMove: (uci: string) => void;
  onPlayFromHere?: () => void;
}

export const MobileReviewToolsSheet = memo(function MobileReviewToolsSheet({
  open,
  onOpenChange,
  review,
  activeFen,
  freeLines,
  openingInfo,
  isAnalyzing,
  showBestMoveArrow,
  isFavorite,
  activeStamp,
  stampCount,
  onSelectStamp,
  onClearAllStamps,
  onFlipBoard,
  onToggleBestArrow,
  onCopyFen,
  onExportPgn,
  onToggleFavorite,
  onShareReview,
  onUpgradeToDeep,
  onReanalyze,
  onOpenReport,
  onApplyBestMove,
  onPlayFromHere,
}: MobileReviewToolsSheetProps) {
  const { t } = useLanguage();
  const [sheetTab, setSheetTab] = useState<ToolsSheetView>("tools");
  const [showPalette, setShowPalette] = useState(false);

  const canUpgradeDeep = Boolean(
    review &&
      !isAnalyzing &&
      onUpgradeToDeep &&
      review.analysisMode !== "deep" &&
      review.depth < 16
  );

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs" />
        <Drawer.Content
          aria-describedby={undefined}
          data-testid="mobile-tools-sheet"
          className="fixed inset-x-0 bottom-0 z-50 max-h-[82dvh] flex flex-col rounded-t-2xl bg-[#262522] border-t border-white/15 text-[var(--foreground)] outline-none shadow-2xl"
        >
          <div className="pt-2 pb-1 flex justify-center shrink-0">
            <Drawer.Handle className="bg-white/20" />
          </div>

          <div className="flex items-center justify-between gap-2 px-4 pb-2.5 border-b border-[var(--border-subtle)] shrink-0">
            <Drawer.Title className="text-sm font-bold text-white">
              {t("mobile.moreTools")}
            </Drawer.Title>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label={t("board.close")}
              className="p-1.5 rounded-lg bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Sub-tabs inside sheet */}
          <div className="px-4 pt-2.5 pb-1 shrink-0">
            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#1D1C19] border border-[var(--border-subtle)]">
              {(
                [
                  { id: "tools", label: t("mobile.moreTools"), Icon: Sparkles },
                  { id: "engine", label: t("review.tab.engine"), Icon: Cpu },
                  {
                    id: "openings",
                    label: t("review.tab.openings"),
                    Icon: BookOpen,
                  },
                  {
                    id: "tablebase",
                    label: t("review.tab.endgame"),
                    Icon: ShieldAlert,
                  },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = sheetTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSheetTab(id)}
                    className={`py-1.5 px-1 rounded-md text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap ${
                      active
                        ? "bg-[var(--accent-primary)] text-white font-bold"
                        : "text-[var(--text-muted)] hover:text-white"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {sheetTab === "tools" ? (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onFlipBoard();
                      onOpenChange(false);
                    }}
                    className="btn-chess-secondary p-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold"
                  >
                    <FlipVertical2 className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>{t("board.flipShort")}</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={showBestMoveArrow}
                    onClick={onToggleBestArrow}
                    className={`btn-chess-secondary p-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold ${
                      showBestMoveArrow
                        ? "text-[#A7E16C] ring-1 ring-[#81B64C]/55"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    <Navigation className="w-4 h-4 text-[#81B64C]" />
                    <span>{t("board.bestArrowBtn")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowPalette((v) => !v)}
                    className={`btn-chess-secondary p-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold ${
                      showPalette || activeStamp
                        ? "text-[#A7E16C] ring-1 ring-[#81B64C]/55"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    <SmilePlus className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span className="truncate">{t("board.annotations")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onCopyFen();
                      onOpenChange(false);
                    }}
                    className="btn-chess-secondary p-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold"
                  >
                    <Copy className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>FEN</span>
                  </button>

                  <button
                    type="button"
                    disabled={!review || isAnalyzing}
                    onClick={() => {
                      onExportPgn();
                      onOpenChange(false);
                    }}
                    className="btn-chess-secondary p-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold disabled:opacity-40"
                  >
                    <Download className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>PGN</span>
                  </button>

                  <button
                    type="button"
                    disabled={!review}
                    onClick={() => {
                      onShareReview();
                      onOpenChange(false);
                    }}
                    className="btn-chess-secondary p-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold disabled:opacity-40"
                  >
                    <Share2 className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>{t("review.share")}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!review}
                    onClick={() => {
                      onOpenChange(false);
                      onOpenReport();
                    }}
                    className="btn-chess-secondary p-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold disabled:opacity-40"
                  >
                    <Award className="w-4 h-4 text-[#F59E0B]" />
                    <span>{t("review.tab.report")}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!review || !onToggleFavorite}
                    onClick={() => {
                      onToggleFavorite?.();
                    }}
                    className={`btn-chess-secondary p-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold disabled:opacity-40 ${
                      isFavorite ? "text-[#F7C631] ring-1 ring-[#F7C631]/55" : ""
                    }`}
                  >
                    <Star
                      className={`w-4 h-4 ${
                        isFavorite
                          ? "fill-[#F7C631] text-[#F7C631]"
                          : "text-[var(--accent-primary)]"
                      }`}
                    />
                    <span>{t("review.favShort")}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => {
                      onOpenChange(false);
                      onReanalyze();
                    }}
                    className="btn-chess-secondary p-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold disabled:opacity-40"
                  >
                    <RotateCcw className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span className="truncate">{t("analysis.reanalyze")}</span>
                  </button>
                </div>

                {onPlayFromHere && (
                  <button
                    type="button"
                    data-testid="mobile-tools-play-bot-btn"
                    onClick={() => {
                      onOpenChange(false);
                      onPlayFromHere();
                    }}
                    className="w-full btn-chess-primary py-2.5 px-3 text-xs font-extrabold flex items-center justify-center gap-2"
                  >
                    <Swords className="w-4 h-4" />
                    <span>{t("playBot.launchFromHere")}</span>
                  </button>
                )}

                {canUpgradeDeep && onUpgradeToDeep && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenChange(false);
                      onUpgradeToDeep();
                    }}
                    className="w-full btn-chess-secondary py-2.5 px-3 text-xs font-bold text-[#A7E16C] border border-[#81B64C]/40 flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>{t("review.upgradeDeepBtn")}</span>
                  </button>
                )}

                {showPalette && (
                  <div className="pt-1">
                    <BoardAnnotationPalette
                      activeStamp={activeStamp}
                      stampCount={stampCount}
                      onSelectStamp={onSelectStamp}
                      onClearAll={onClearAllStamps}
                      onClose={() => {
                        setShowPalette(false);
                        onSelectStamp(null);
                      }}
                    />
                  </div>
                )}
              </div>
            ) : (
              <ExplorerTab
                mode={sheetTab}
                activeFen={activeFen}
                freeLines={freeLines}
                openingInfo={openingInfo}
                onApplyBestMove={(uci) => {
                  onApplyBestMove(uci);
                  onOpenChange(false);
                }}
              />
            )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
});
