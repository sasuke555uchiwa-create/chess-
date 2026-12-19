import { Bot, BookOpen, Puzzle, Sparkles, type LucideIcon } from "lucide-react";
import type { AppSection } from "@shared/chess";

export interface SectionNavItem {
  id: AppSection;
  labelKey: "section.analyze" | "section.learn" | "section.puzzles" | "section.coach";
  icon: LucideIcon;
  accentHex: string;
  accentTextClass: string;
  accentBgClass: string;
  accentBorderClass: string;
}

export const SECTION_NAV_ITEMS: readonly SectionNavItem[] = [
  {
    id: "analyze",
    labelKey: "section.analyze",
    icon: Sparkles,
    accentHex: "#81B64C",
    accentTextClass: "text-[#A7E16C]",
    accentBgClass: "bg-[#81B64C]",
    accentBorderClass: "border-[#81B64C]/40",
  },
  {
    id: "learn",
    labelKey: "section.learn",
    icon: BookOpen,
    accentHex: "#F59E0B",
    accentTextClass: "text-[#FCD34D]",
    accentBgClass: "bg-[#F59E0B]",
    accentBorderClass: "border-[#F59E0B]/40",
  },
  {
    id: "puzzles",
    labelKey: "section.puzzles",
    icon: Puzzle,
    accentHex: "#26C2A3",
    accentTextClass: "text-[#5EEAD4]",
    accentBgClass: "bg-[#26C2A3]",
    accentBorderClass: "border-[#26C2A3]/40",
  },
  {
    id: "coach",
    labelKey: "section.coach",
    icon: Bot,
    accentHex: "#8B95F6",
    accentTextClass: "text-[#C7CEFF]",
    accentBgClass: "bg-[#8B95F6]",
    accentBorderClass: "border-[#8B95F6]/40",
  },
] as const;
