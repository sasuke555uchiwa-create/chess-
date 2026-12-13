import React, { useEffect, useMemo, useRef, useState } from "react";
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
  type AnalyzedMove,
} from "@shared/chess";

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

export function EvalChart({
  moves,
  currentPly,
  onSelectPly,
}: EvalChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 116,
  });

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

  const data = useMemo<ChartPoint[]>(() => {
    const base: ChartPoint[] = [
      {
        ply: 0,
        label: "البداية",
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
  }, [moves]);

  return (
    <div className="rounded-lg bg-[#041E2E]/90 border border-white/10 p-2.5">
      <div className="flex items-center justify-between mb-1.5 px-0.5">
        <span className="text-[11px] font-semibold text-[#D3E7F2]">
          منحنى التقييم
        </span>
        <span className="text-[10px] text-[#8FB4C9]">
          اضغط للانتقال لأي نقلة
        </span>
      </div>

      <div
        ref={containerRef}
        className="w-full h-[116px] rounded-md bg-[#262D35]/70 overflow-hidden border border-white/5"
        dir="ltr"
      >
        {size.width > 40 ? (
          <AreaChart
            width={size.width}
            height={size.height}
            data={data}
            margin={{ top: 4, right: 2, left: 2, bottom: 4 }}
            onClick={(state) => {
              const activeIdx = state?.activeTooltipIndex;
              if (typeof activeIdx === "number" && data[activeIdx]) {
                onSelectPly(data[activeIdx].ply);
              }
            }}
          >
            <defs>
              {/* Chess.com split black/white advantage graph at y=0 (50% of [-6, 6]) */}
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
            <ReferenceLine
              x={currentPly}
              stroke="#20C5C7"
              strokeWidth={2}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload[0]) return null;
                const pt = payload[0].payload as ChartPoint;
                const meta = pt.classification
                  ? CLASSIFICATION_META[pt.classification]
                  : null;
                return (
                  <div
                    dir="rtl"
                    className="rounded-md bg-[#041E2E] border border-white/20 px-2.5 py-1.5 shadow-xl text-xs space-y-0.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-white" dir="ltr">
                        {pt.label}
                      </span>
                      {meta && (
                        <span
                          className="text-[11px] font-semibold"
                          style={{ color: meta.color }}
                        >
                          {meta.labelAr}
                        </span>
                      )}
                    </div>
                    <div
                      dir="ltr"
                      className="font-mono tabular-nums text-[11px] text-[#20C5C7]"
                    >
                      {pt.displayEval}
                    </div>
                  </div>
                );
              }}
            />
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
                  !payload
                ) {
                  return <g key={`empty-${Math.random()}`} />;
                }
                const isActive = payload.ply === currentPly;
                if (!isActive && !payload.isNotable) {
                  return <g key={`skip-${payload.ply}`} />;
                }
                return (
                  <circle
                    key={`dot-${payload.ply}`}
                    cx={cx}
                    cy={cy}
                    r={isActive ? 4.5 : 3.2}
                    fill={isActive ? "#FFFFFF" : payload.color}
                    stroke={isActive ? "#20C5C7" : "#041E2E"}
                    strokeWidth={isActive ? 2 : 1.2}
                    className="cursor-pointer"
                  />
                );
              }}
            />
          </AreaChart>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-[#8FB4C9]">
            جاري تهيئة الرسم...
          </div>
        )}
      </div>
    </div>
  );
}
