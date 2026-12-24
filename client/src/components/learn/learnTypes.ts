import type { MicroChallengeType } from "@/lib/openingCourses";

export type LearnSubTab = "course" | "critical" | "lines";
export type CompareViewMode = "both" | "best" | "played";
export type DrillLearnMode = "guided" | "spot_idea" | "blind";

export interface WrongMoveComparison {
  fenBefore: string;
  fenAfterBest: string;
  fenAfterPlayed: string;
  bestSan: string;
  playedSan: string;
  bestArrow: { from: string; to: string };
  playedArrow: { from: string; to: string; color: "red" };
  bestEval: number;
  playedEval: number;
  explanation: string;
}

export interface AltMoveComparison {
  source: "played" | "linked_games";
  fenBefore: string;
  fenAfterBest: string;
  fenAfterAlt: string;
  bestSan: string;
  altSan: string;
  altUci: string;
  bestArrow: { from: string; to: string };
  altArrow: { from: string; to: string };
  engineEval: number;
  userEval: number;
  linkedGameCount: number;
}

export interface ActiveDrillStep {
  expectedSan: string;
  opponentReplySan?: string;
  blunderSan?: string;
  explanation: string;
  hint?: string;
  prepareArrow?: { from: string; to: string; color?: string };
  conceptLine?: string;
  conceptArrow?: { from: string; to: string; color?: string };
  challengeType?: MicroChallengeType;
  targetSquare?: string;
  spotPrompt?: string;
  planQuiz?: {
    prompt: string;
    options: Array<{ id: string; label: string; isCorrect: boolean }>;
  };
  isCustomOverride?: boolean;
  fromDynamicContinuation?: boolean;
}

export interface ActiveDrillSession {
  id: string;
  kind: "node" | "trap" | "line";
  title: string;
  eco: string;
  playerColor: "w" | "b";
  setupFen?: string;
  setupMovesSan: string[];
  isCustomLine?: boolean;
  adoptedMoves?: Array<{ originalSan: string; overrideSan: string }>;
  branchDivergenceFen?: string | null;
  needsAsyncContinuation?: boolean;
  steps: ActiveDrillStep[];
  totalPlayerMoves: number;
  nextNodeId?: string | null;
}

export interface LessonSummaryStats {
  accuracyPct: number;
  xpEarned: number;
  maxCombo: number;
  finalFen: string;
  firstTryCorrect: number;
  totalSteps: number;
}
