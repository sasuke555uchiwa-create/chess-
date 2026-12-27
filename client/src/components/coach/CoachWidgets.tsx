import React from "react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BookOpen,
  Check,
  Clock,
  ExternalLink,
  GraduationCap,
  PieChart as PieChartIcon,
  Sparkles,
  Target,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  getChecklistItemStorageKey,
  type CoachWidgetSpec,
  type CourseCardsWidgetSpec,
  type CoursePlatformName,
  type OpeningsTableWidgetSpec,
  type PhaseChartWidgetSpec,
  type QuickChartWidgetSpec,
  type StudyChecklistWidgetSpec,
} from "./coachWidgetUtils";

const CHART_PALETTE = [
  "#81B64C",
  "#26C2A3",
  "#F7C631",
  "#60A5FA",
  "#FFA459",
  "#8B95F6",
  "#CA3431",
  "#A7E16C",
];

const PLATFORM_STYLES: Record<CoursePlatformName, string> = {
  Chessable: "bg-[#26C2A3]/15 border-[#26C2A3]/40 text-[#6EE7B7]",
  YouTube: "bg-[#EF4444]/15 border-[#EF4444]/40 text-[#FCA5A5]",
  Lichess: "bg-[#E2E8F0]/12 border-[#CBD5E1]/35 text-[#F1F5F9]",
  Udemy: "bg-[#8B95F6]/15 border-[#8B95F6]/40 text-[#C7CEFF]",
  "Chess.com": "bg-[#81B64C]/15 border-[#81B64C]/40 text-[#A7E16C]",
};

function WidgetTooltipContent({
  active,
  payload,
  label,
  unit = "",
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
  unit?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg bg-[#1A1916] border border-[#3C3A35] px-2.5 py-1.5 shadow-lg text-[11px] space-y-1">
      {label && <div className="font-semibold text-white">{label}</div>}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center gap-1.5 text-[var(--text-secondary)]">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: entry.color || "#81B64C" }}
          />
          <span>{entry.name}:</span>
          <span dir="ltr" className="font-mono font-bold text-white tabular-nums">
            {entry.value}
            {unit}
          </span>
        </div>
      ))}
    </div>
  );
}

export function WidgetStreamingSkeleton() {
  const { t } = useLanguage();
  return (
    <div
      data-testid="coach-widget-skeleton"
      className="my-2 w-full min-w-[240px] sm:min-w-[320px] rounded-xl bg-[#21201d] border border-[#26C2A3]/30 p-3.5 space-y-2.5 overflow-hidden"
    >
      <div className="flex items-center gap-2 text-xs font-medium text-[#6EE7B7]">
        <Sparkles className="w-3.5 h-3.5 animate-pulse shrink-0" />
        <span>{t("coach2.stream.drawingWidget")}</span>
      </div>
      <div className="space-y-2 animate-pulse">
        <div className="h-3 w-2/5 rounded bg-[#2F2E29]" />
        <div className="h-5 w-full rounded bg-[#2C2B27]" />
        <div className="h-5 w-4/5 rounded bg-[#2C2B27]" />
        <div className="h-5 w-3/5 rounded bg-[#2C2B27]" />
      </div>
    </div>
  );
}

function PhaseChartWidget({ widget }: { widget: PhaseChartWidgetSpec }) {
  const { t } = useLanguage();

  const barColors = ["#60A5FA", "#81B64C", "#F7C631", "#26C2A3", "#FFA459", "#8B95F6"];

  if (widget.metric === "wdl") {
    const data = widget.items.map((item) => ({
      label: item.label,
      wins: item.wins ?? 0,
      draws: item.draws ?? 0,
      losses: item.losses ?? 0,
    }));
    const chartHeight = Math.max(132, data.length * 42 + 24);
    return (
      <div
        data-testid="coach-widget-phase-chart"
        className="my-2 rounded-xl bg-[#21201d] border border-[var(--border-subtle)] p-3.5 space-y-2"
      >
        <div>
          <h4 className="text-xs sm:text-[13px] font-bold text-white">{widget.title}</h4>
          {widget.subtitle && (
            <p className="text-[11px] text-[var(--text-muted)]">{widget.subtitle}</p>
          )}
        </div>
        <div dir="ltr" style={{ width: "100%", height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
            >
              <XAxis
                type="number"
                tick={{ fill: "#9E9B93", fontSize: 10 }}
                axisLine={{ stroke: "#383631" }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={86}
                tick={{ fill: "#E5E7EB", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<WidgetTooltipContent />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
              <Bar dataKey="wins" name={t("coach2.widget.wins")} stackId="wdl" fill="#81B64C" radius={[3, 0, 0, 3]} />
              <Bar dataKey="draws" name={t("coach2.widget.draws")} stackId="wdl" fill="#94A3B8" />
              <Bar dataKey="losses" name={t("coach2.widget.losses")} stackId="wdl" fill="#CA3431" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#81B64C]" />
            {t("coach2.widget.wins")}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#94A3B8]" />
            {t("coach2.widget.draws")}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#CA3431]" />
            {t("coach2.widget.losses")}
          </span>
        </div>
      </div>
    );
  }

  const data = widget.items.map((item) => ({
    label: item.label,
    value: item.value ?? 0,
  }));
  const chartHeight = Math.max(128, data.length * 40 + 20);

  return (
    <div
      data-testid="coach-widget-phase-chart"
      className="my-2 rounded-xl bg-[#21201d] border border-[var(--border-subtle)] p-3.5 space-y-2"
    >
      <div>
        <h4 className="text-xs sm:text-[13px] font-bold text-white">{widget.title}</h4>
        {widget.subtitle && (
          <p className="text-[11px] text-[var(--text-muted)]">{widget.subtitle}</p>
        )}
      </div>
      <div dir="ltr" style={{ width: "100%", height: chartHeight }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
          >
            <XAxis
              type="number"
              domain={[0, 100]}
              tickFormatter={(v) => `${v}%`}
              tick={{ fill: "#9E9B93", fontSize: 10 }}
              axisLine={{ stroke: "#383631" }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={86}
              tick={{ fill: "#E5E7EB", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={<WidgetTooltipContent unit="%" />}
              cursor={{ fill: "rgba(255,255,255,0.04)" }}
            />
            <Bar dataKey="value" name={t("coach2.widget.phaseTitle")} radius={[0, 5, 5, 0]} barSize={20}>
              {data.map((_, idx) => (
                <Cell key={idx} fill={barColors[idx % barColors.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function OpeningsTableWidget({
  widget,
  onTrainOpening,
}: {
  widget: OpeningsTableWidgetSpec;
  onTrainOpening?: (eco: string, openingName: string) => void;
}) {
  const { t } = useLanguage();

  return (
    <div
      data-testid="coach-widget-openings-table"
      className="my-2 rounded-xl bg-[#21201d] border border-[var(--border-subtle)] overflow-hidden"
    >
      <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)]">
        <h4 className="text-xs sm:text-[13px] font-bold text-white">{widget.title}</h4>
        {widget.subtitle && (
          <p className="text-[11px] text-[var(--text-muted)]">{widget.subtitle}</p>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-start text-xs border-collapse">
          <thead>
            <tr className="bg-[#1B1A17] text-[10px] uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
              <th className="px-3 py-2 text-start font-semibold">{t("coach2.widget.eco")}</th>
              <th className="px-3 py-2 text-start font-semibold">{t("coach2.widget.winRate")}</th>
              <th className="px-2 py-2 text-center font-semibold">{t("coach2.widget.games")}</th>
              <th className="px-3 py-2 text-end font-semibold" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]/50">
            {widget.rows.map((row, idx) => {
              const rateColor =
                row.winRate >= 55
                  ? "bg-[#81B64C]"
                  : row.winRate >= 42
                    ? "bg-[#F7C631]"
                    : "bg-[#CA3431]";
              return (
                <tr
                  key={`${row.eco}-${row.color}-${idx}`}
                  className="hover:bg-[#2A2824]/60 transition-colors"
                >
                  <td className="px-3 py-2 min-w-[140px]">
                    <div className="flex justify-start min-w-0">
                      <div dir="ltr" className="inline-flex items-center gap-1.5 min-w-0 max-w-full">
                        <span
                          className={`w-2.5 h-2.5 rounded-full border shrink-0 ${
                            row.color === "w"
                              ? "bg-white border-[#CBD5E1]"
                              : "bg-[#181715] border-[#64748B]"
                          }`}
                          title={row.color === "w" ? t("board.white") : t("board.black")}
                        />
                        <span className="font-mono text-[11px] font-bold text-[#A7E16C] shrink-0">
                          {row.eco}
                        </span>
                        <span className="text-white truncate font-medium">
                          {row.name}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2 min-w-[110px]">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-[#302F2A] overflow-hidden min-w-[48px]">
                        <div
                          className={`h-full rounded-full ${rateColor}`}
                          style={{ width: `${Math.max(4, row.winRate)}%` }}
                        />
                      </div>
                      <span dir="ltr" className="font-mono tabular-nums text-[11px] font-semibold text-white shrink-0">
                        {row.winRate}%
                      </span>
                    </div>
                  </td>
                  <td className="px-2 py-2 text-center font-mono tabular-nums text-[11px] text-[var(--text-secondary)]">
                    {row.games}
                  </td>
                  <td className="px-3 py-2 text-end">
                    <button
                      type="button"
                      onClick={() => onTrainOpening?.(row.eco, row.name)}
                      data-testid={`coach-widget-train-${row.eco}`}
                      className="px-2.5 py-1 rounded-md bg-[#81B64C]/18 hover:bg-[#81B64C] border border-[#81B64C]/45 text-[11px] font-bold text-[#A7E16C] hover:text-[#141711] transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Target className="w-3 h-3 shrink-0" />
                      <span>{t("coach2.widget.trainBtn")}</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StudyChecklistWidget({
  widget,
  checklistStates,
  onToggleChecklistItem,
}: {
  widget: StudyChecklistWidgetSpec;
  checklistStates: Record<string, boolean>;
  onToggleChecklistItem?: (key: string, nextChecked: boolean) => void;
}) {
  const { t } = useLanguage();
  const total = widget.items.length;
  const doneCount = widget.items.filter((item) =>
    Boolean(checklistStates[getChecklistItemStorageKey(widget.id, item.id)])
  ).length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  return (
    <div
      data-testid="coach-widget-study-checklist"
      className="my-2 rounded-xl bg-[#21201d] border border-[var(--border-subtle)] p-3.5 space-y-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-xs sm:text-[13px] font-bold text-white flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-[#26C2A3] shrink-0" />
            <span className="truncate">{widget.title}</span>
          </h4>
          {widget.subtitle && (
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{widget.subtitle}</p>
          )}
        </div>
        <span
          data-testid="coach-checklist-progress"
          className="px-2 py-0.5 rounded-md bg-[#26C2A3]/15 border border-[#26C2A3]/35 text-[11px] font-mono font-bold text-[#6EE7B7] tabular-nums shrink-0 whitespace-nowrap"
        >
          {t("coach2.widget.completedCount", { done: doneCount, total })}
        </span>
      </div>

      <div className="h-1.5 w-full rounded-full bg-[#302F2A] overflow-hidden">
        <div
          className="h-full rounded-full bg-[#26C2A3] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <ul className="space-y-1.5">
        {widget.items.map((item) => {
          const key = getChecklistItemStorageKey(widget.id, item.id);
          const checked = Boolean(checklistStates[key]);
          return (
            <li key={key}>
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                data-testid={`coach-checklist-item-${item.id}`}
                onClick={() => onToggleChecklistItem?.(key, !checked)}
                className={`w-full text-start rounded-lg border px-2.5 py-2 flex items-start gap-2.5 transition-colors ${
                  checked
                    ? "bg-[#81B64C]/12 border-[#81B64C]/35"
                    : "bg-[#282723] hover:bg-[#302F2A] border-[var(--border-subtle)]"
                }`}
              >
                <span
                  className={`mt-0.5 w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors ${
                    checked
                      ? "bg-[#81B64C] border-[#81B64C] text-[#141711]"
                      : "border-[#5D5A52] bg-[#1E1D1A]"
                  }`}
                >
                  {checked && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-[#36342F] text-[10px] font-bold text-[#F7C631] shrink-0">
                      {item.day}
                    </span>
                    <span
                      className={`text-xs font-semibold leading-snug ${
                        checked ? "line-through text-[var(--text-muted)]" : "text-white"
                      }`}
                    >
                      {item.title}
                    </span>
                  </div>
                  {(item.focus || item.minutes) && (
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                      {item.focus && <span>{item.focus}</span>}
                      {item.minutes && (
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#6EE7B7]">
                          <Clock className="w-3 h-3 shrink-0" />
                          {t("coach2.widget.minutesShort", { min: item.minutes })}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function CourseCardsWidget({ widget }: { widget: CourseCardsWidgetSpec }) {
  const { t } = useLanguage();

  return (
    <div
      data-testid="coach-widget-course-cards"
      className="my-2 rounded-xl bg-[#21201d] border border-[var(--border-subtle)] p-3.5 space-y-2.5"
    >
      <div>
        <h4 className="text-xs sm:text-[13px] font-bold text-white flex items-center gap-1.5">
          <GraduationCap className="w-4 h-4 text-[#F7C631] shrink-0" />
          <span>{widget.title}</span>
        </h4>
        {widget.subtitle && (
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{widget.subtitle}</p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {widget.items.map((item, idx) => (
          <a
            key={`${item.url}-${idx}`}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={`coach-course-card-${idx}`}
            className="group rounded-lg bg-[#282723] hover:bg-[#302F2A] border border-[var(--border-subtle)] hover:border-[#26C2A3]/45 p-3 flex flex-col justify-between gap-2 transition-colors"
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${PLATFORM_STYLES[item.platform]}`}
                >
                  {item.platform}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#36342F] text-[10px] font-mono uppercase text-[var(--text-secondary)]">
                  {item.language}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    item.pricing === "free"
                      ? "bg-[#81B64C]/18 text-[#A7E16C]"
                      : "bg-[#F7C631]/18 text-[#FDE68A]"
                  }`}
                >
                  {item.pricing === "free"
                    ? t("coach2.widget.free")
                    : t("coach2.widget.paid")}
                </span>
              </div>
              <div
                dir="auto"
                className="text-xs font-bold text-white group-hover:text-[#A7E16C] transition-colors leading-snug"
              >
                {item.title}
              </div>
              {item.reason && (
                <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 leading-relaxed">
                  {item.reason}
                </p>
              )}
            </div>
            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6EE7B7]">
              <span>{t("coach2.widget.openCourse")}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}

function QuickChartWidget({ widget }: { widget: QuickChartWidgetSpec }) {
  const unit = widget.unit ?? "";
  return (
    <div
      data-testid="coach-widget-quick-chart"
      className="my-2 rounded-xl bg-[#21201d] border border-[var(--border-subtle)] p-3.5 space-y-2"
    >
      <div>
        <h4 className="text-xs sm:text-[13px] font-bold text-white flex items-center gap-1.5">
          <PieChartIcon className="w-3.5 h-3.5 text-[#8B95F6] shrink-0" />
          <span>{widget.title}</span>
        </h4>
        {widget.subtitle && (
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{widget.subtitle}</p>
        )}
      </div>

      {widget.chartType === "pie" ? (
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div dir="ltr" style={{ width: 170, height: 150 }} className="shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={widget.items}
                  dataKey="value"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={38}
                  outerRadius={62}
                  paddingAngle={2}
                >
                  {widget.items.map((_, idx) => (
                    <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip content={<WidgetTooltipContent unit={unit} />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="flex-1 w-full space-y-1.5 text-xs">
            {widget.items.map((item, idx) => (
              <li key={`${item.label}-${idx}`} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length] }}
                  />
                  <span className="text-[var(--text-secondary)] truncate">{item.label}</span>
                </span>
                <span dir="ltr" className="font-mono font-bold text-white tabular-nums shrink-0">
                  {item.value}
                  {unit}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div
          dir="ltr"
          style={{ width: "100%", height: Math.max(156, Math.min(220, widget.items.length * 36 + 32)) }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={widget.items}
              margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
            >
              <XAxis
                dataKey="label"
                tick={{ fill: "#CFCBC2", fontSize: 10 }}
                axisLine={{ stroke: "#383631" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "#9E9B93", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                width={36}
              />
              <Tooltip
                content={<WidgetTooltipContent unit={unit} />}
                cursor={{ fill: "rgba(255,255,255,0.04)" }}
              />
              <Bar dataKey="value" name={widget.title} radius={[4, 4, 0, 0]} maxBarSize={42}>
                {widget.items.map((_, idx) => (
                  <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function CoachWidgetRenderer({
  widget,
  checklistStates,
  onToggleChecklistItem,
  onTrainOpening,
}: {
  widget: CoachWidgetSpec;
  checklistStates: Record<string, boolean>;
  onToggleChecklistItem?: (key: string, nextChecked: boolean) => void;
  onTrainOpening?: (eco: string, openingName: string) => void;
}) {
  switch (widget.type) {
    case "phase_chart":
      return <PhaseChartWidget widget={widget} />;
    case "openings_table":
      return (
        <OpeningsTableWidget widget={widget} onTrainOpening={onTrainOpening} />
      );
    case "study_checklist":
      return (
        <StudyChecklistWidget
          widget={widget}
          checklistStates={checklistStates}
          onToggleChecklistItem={onToggleChecklistItem}
        />
      );
    case "course_cards":
      return <CourseCardsWidget widget={widget} />;
    case "quick_chart":
      return <QuickChartWidget widget={widget} />;
    default:
      return null;
  }
}
