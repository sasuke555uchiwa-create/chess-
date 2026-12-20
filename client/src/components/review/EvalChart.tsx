import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CLASSIFICATION_META,
  getClassificationLabel,
  type AnalyzedMove,
  type AppLanguage,
} from "@shared/chess";
import { useLanguage } from "@/contexts/LanguageContext";

interface EvalChartProps {
  moves: AnalyzedMove[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

interface ChartPoint {
  ply: number;
  label: string;
  cpClamped: number;
  displayEval: string;
  san?: string;
  classification?: AnalyzedMove["classification"];
  color: string;
  isNotable: boolean;
}

interface StaticAreaChartProps {
  data: ChartPoint[];
  width: number;
  height: number;
  currentPly: number;
  language: AppLanguage;
  dir: "ltr" | "rtl";
  showFloatingTooltip: boolean;
  onSelectPly: (ply: number) => void;
}

const BADGE_PRIORITY: Partial<Record<NonNullable<ChartPoint["classification"]>, number>> = {
  brilliant: 6,
  blunder: 5,
  tricky: 4,
  miss: 4,
  mistake: 3,
  great: 2,
};

const StaticEvalAreaChart = memo(function StaticEvalAreaChart({
  data,
  width,
  height,
  currentPly,
  language,
  dir,
  showFloatingTooltip,
  onSelectPly,
}: StaticAreaChartProps) {
  const totalCount = Math.max(1, data.length - 1);
  const fullBadgePlies = useMemo(() => {
    const plotW = Math.max(1, width - 20);
    const candidates = data
      .filter((pt) => pt.isNotable && pt.classification)
      .sort(
        (a, b) =>
          (BADGE_PRIORITY[b.classification!] ?? 0) -
            (BADGE_PRIORITY[a.classification!] ?? 0) || a.ply - b.ply
      );
    const accepted = new Set<number>();
    const acceptedX: number[] = [];
    for (const pt of candidates) {
      const x = 10 + (pt.ply / totalCount) * plotW;
      // Always show active ply badge; otherwise keep >= 15px horizontal spacing
      const tooClose =
        pt.ply !== currentPly && acceptedX.some((prevX) => Math.abs(prevX - x) < 15);
      if (!tooClose) {
        accepted.add(pt.ply);
        acceptedX.push(x);
      }
    }
    return accepted;
  }, [data, width, totalCount, currentPly]);

  return (
    <AreaChart
      width={width}
      height={height}
      data={data}
      margin={{ top: 10, right: 10, left: 10, bottom: 10 }}
      onClick={(state) => {
        const activeIdx = state?.activeTooltipIndex;
        if (typeof activeIdx === "number" && data[activeIdx]) {
          onSelectPly(data[activeIdx].ply);
        }
      }}
    >
      <defs>
        {/* Split black/white advantage graph at y=0 (50% of [-6, 6]) */}
        <linearGradient id="mirqabChessComEvalFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EFF4F8" stopOpacity={0.95} />
          <stop offset="49.9%" stopColor="#EFF4F8" stopOpacity={0.78} />
          <stop offset="50%" stopColor="#121820" stopOpacity={0.95} />
          <stop offset="100%" stopColor="#0D1219" stopOpacity={0.98} />
        </linearGradient>
      </defs>
      <XAxis dataKey="ply" hide />
      <YAxis domain={[-6, 6]} hide />
      <ReferenceLine y={0} stroke="rgba(255,255,255,0.22)" strokeWidth={1} />
      {showFloatingTooltip && (
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload || !payload[0]) return null;
            const pt = payload[0].payload as ChartPoint;
            const meta = pt.classification
              ? CLASSIFICATION_META[pt.classification]
              : null;
            return (
              <div
                dir={dir}
                className="rounded-md bg-[var(--surface-1)] border border-[var(--border-strong)] px-2.5 py-1.5 shadow-xl text-xs space-y-0.5"
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-white" dir="ltr">
                    {pt.label}
                  </span>
                  {meta && pt.classification && (
                    <span
                      className="text-[11px] font-semibold inline-flex items-center gap-1"
                      style={{ color: meta.color }}
                    >
                      <span>{getClassificationLabel(pt.classification, language)}</span>
                      <span dir="ltr" className="font-mono text-[10px]">
                        {meta.symbol}
                      </span>
                    </span>
                  )}
                </div>
                <div
                  dir="ltr"
                  className="font-mono tabular-nums text-[11px] text-[var(--accent-teal)]"
                >
                  {pt.displayEval}
                </div>
              </div>
            );
          }}
        />
      )}
      <Area
        type="monotone"
        dataKey="cpClamped"
        baseValue={0}
        stroke="#D8E2EC"
        strokeWidth={1.5}
        fill="url(#mirqabChessComEvalFill)"
        isAnimationActive={false}
        dot={(props) => {
          const { cx, cy, payload } = props as {
            cx?: number;
            cy?: number;
            payload?: ChartPoint;
          };
          if (
            typeof cx !== "number" ||
            typeof cy !== "number" ||
            !payload ||
            !payload.isNotable ||
            !payload.classification
          ) {
            return <g key={`skip-${payload?.ply ?? Math.random()}`} />;
          }
          const meta = CLASSIFICATION_META[payload.classification];
          const isCurrent = payload.ply === currentPly;
          const showFullBadge = fullBadgePlies.has(payload.ply);
          const symbol = meta.symbol;
          const darkGlyph = payload.classification === "inaccuracy";
          const clampedCy = Math.max(9, Math.min(height - 9, cy));

          if (!showFullBadge) {
            return (
              <circle
                key={`dot-${payload.ply}`}
                cx={cx}
                cy={clampedCy}
                r={isCurrent ? 4.8 : 3.8}
                fill={payload.color}
                stroke={isCurrent ? "#FFFFFF" : "#1A1D21"}
                strokeWidth={isCurrent ? 1.5 : 1.2}
                data-eval-dot={payload.classification}
                data-ply={payload.ply}
                aria-label={`${payload.label} ${symbol}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPly(payload.ply);
                }}
                className="cursor-pointer hover:opacity-90"
              />
            );
          }

          return (
            <g
              key={`badge-${payload.ply}`}
              transform={`translate(${cx}, ${clampedCy})`}
              data-eval-dot={payload.classification}
              data-eval-badge={symbol}
              data-ply={payload.ply}
              role="button"
              aria-label={`${payload.label} ${symbol}`}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPly(payload.ply);
              }}
              className="cursor-pointer"
            >
              {isCurrent && (
                <circle
                  r={9.5}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity={0.85}
                  strokeWidth={1.4}
                />
              )}
              <circle
                r={7}
                fill={payload.color}
                stroke="#16191D"
                strokeWidth={1.3}
              />
              <text
                y={0.6}
                textAnchor="middle"
                dominantBaseline="central"
                fill={darkGlyph ? "#18181B" : "#FFFFFF"}
                fontSize={symbol.length > 1 ? 6.4 : 7.5}
                fontWeight="800"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                style={{ pointerEvents: "none" }}
              >
                {symbol}
              </text>
            </g>
          );
        }}
        activeDot={(props) => {
          const { cx, cy, payload } = props as {
            cx?: number;
            cy?: number;
            payload?: ChartPoint;
          };
          if (typeof cx !== "number" || typeof cy !== "number" || !payload) {
            return <g key="empty-active" />;
          }
          const clampedCy = Math.max(9, Math.min(height - 9, cy));
          return (
            <circle
              cx={cx}
              cy={clampedCy}
              r={payload.isNotable ? 8.2 : 4.2}
              fill={payload.isNotable ? payload.color : "#EFF4F8"}
              fillOpacity={payload.isNotable ? 0.35 : 1}
              stroke="#FFFFFF"
              strokeWidth={1.6}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPly(payload.ply);
              }}
              className="cursor-pointer"
            />
          );
        }}
      />
    </AreaChart>
  );
});

export const EvalChart = memo(function EvalChart({
  moves,
  currentPly,
  onSelectPly,
}: EvalChartProps) {
  const { language, dir, t } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 116,
  });
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return true;
    return window.matchMedia("(min-width: 1024px)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Explicit ResizeObserver measurement prevents zero-dimension Recharts warnings
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setSize({
          width: Math.floor(rect.width),
          height: 116,
        });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const startLabel =
    language === "ar" ? "البداية" : language === "fr" ? "Début" : "Start";

  const data = useMemo<ChartPoint[]>(() => {
    const base: ChartPoint[] = [
      {
        ply: 0,
        label: startLabel,
        cpClamped: 0.2,
        displayEval: "+0.2",
        color: "#20C5C7",
        isNotable: false,
      },
    ];

    for (const move of moves) {
      let pawns = move.evalAfter.cp / 100;
      if (move.evalAfter.mate !== null) {
        pawns = move.evalAfter.mate > 0 ? 6 : -6;
      }
      const clamped = Math.max(-6, Math.min(6, pawns));
      const displayEval =
        move.evalAfter.mate !== null
          ? move.evalAfter.mate > 0
            ? `+M${move.evalAfter.mate}`
            : `-M${Math.abs(move.evalAfter.mate)}`
          : `${pawns >= 0 ? "+" : ""}${pawns.toFixed(1)}`;

      const isNotable =
        move.classification === "brilliant" ||
        move.classification === "great" ||
        move.classification === "tricky" ||
        move.classification === "miss" ||
        move.classification === "mistake" ||
        move.classification === "blunder";

      base.push({
        ply: move.ply,
        label: `${move.moveNumber}${move.color === "w" ? "." : "..."} ${move.san}`,
        cpClamped: Number(clamped.toFixed(2)),
        displayEval,
        san: move.san,
        classification: move.classification,
        color: CLASSIFICATION_META[move.classification].color,
        isNotable,
      });
    }

    return base;
  }, [moves, startLabel]);

  const totalPlies = moves.length;
  const clampedPly = Math.max(0, Math.min(totalPlies, currentPly));
  const plotWidth = Math.max(0, size.width - 20);
  const needleX =
    totalPlies > 0 ? 10 + (clampedPly / totalPlies) * plotWidth : 10;

  const activePoint = data[clampedPly] ?? data[0];
  const activeMeta = activePoint?.classification
    ? CLASSIFICATION_META[activePoint.classification]
    : null;

  return (
    <div className="rounded-lg bg-[var(--surface-1)]/90 border border-[var(--border-subtle)] p-2.5">
      <div className="flex items-center justify-between gap-2 mb-1.5 px-0.5">
        <span className="text-[11px] font-semibold text-[var(--text-secondary)] shrink-0">
          {t("eval.chartTitle")}
        </span>
        <span className="hidden lg:inline text-[10px] text-[var(--text-muted)]">
          {language === "ar"
            ? "اضغط للانتقال لأي نقلة"
            : language === "fr"
              ? "Cliquez sur un coup"
              : "Click any move to jump"}
        </span>
        {/* Compact mobile strip above chart instead of floating tooltip over curve peaks */}
        {activePoint && (
          <div
            data-testid="eval-chart-mobile-strip"
            className="lg:hidden flex items-center gap-1.5 min-w-0 px-2 py-0.5 rounded-md bg-[#23221F] border border-white/10 text-[10.5px]"
          >
            <span
              dir="ltr"
              className="inline-block font-mono font-bold text-white truncate max-w-[82px]"
            >
              {activePoint.label}
            </span>
            {activeMeta && activePoint.classification && (
              <span
                dir="ltr"
                className="inline-block font-mono font-extrabold text-[10px] shrink-0"
                style={{ color: activeMeta.color }}
              >
                {activeMeta.symbol}
              </span>
            )}
            <span
              dir="ltr"
              className="inline-block font-mono tabular-nums font-bold text-[var(--accent-teal)] shrink-0"
            >
              {activePoint.displayEval}
            </span>
          </div>
        )}
      </div>

      <div
        ref={containerRef}
        className="relative w-full h-[116px] rounded-md bg-[#262D35]/70 overflow-hidden border border-white/5"
        dir="ltr"
      >
        {size.width > 40 ? (
          <>
            <StaticEvalAreaChart
              data={data}
              width={size.width}
              height={size.height}
              currentPly={clampedPly}
              language={language}
              dir={dir}
              showFloatingTooltip={isDesktop}
              onSelectPly={onSelectPly}
            />
            {/* Lightweight CSS vertical playhead needle overlaid with zero chart redraw */}
            {totalPlies > 0 && (
              <div
                aria-hidden="true"
                className="absolute top-1 bottom-1 left-0 w-[2px] bg-[var(--accent-teal)] shadow-[0_0_6px_rgba(32,197,199,0.55)] pointer-events-none"
                style={{
                  transform: `translate3d(${needleX}px, 0, 0)`,
                  transition: "transform 130ms cubic-bezier(0.2, 0.8, 0.2, 1)",
                  willChange: "transform",
                }}
              />
            )}
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
            {t("engine.loading")}
          </div>
        )}
      </div>
    </div>
  );
});
