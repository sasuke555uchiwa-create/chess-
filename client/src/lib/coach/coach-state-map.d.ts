export type MoveClassification =
  | 'brilliant'
  | 'great'
  | 'tricky'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

export type CoachEvent =
  | 'opening_intro'
  | 'course_deviation'
  | 'threat_detected'
  | 'opponent_plan'
  | 'show_best_line'
  | 'show_fork'
  | 'show_lost_piece'
  | 'show_checkmate'
  | 'retry_prompt'
  | 'retry_correct'
  | 'retry_incorrect'
  | 'hint_requested'
  | 'puzzle_goal'
  | 'puzzle_mistake'
  | 'check'
  | 'checkmate_won'
  | 'checkmate_lost'
  | 'win'
  | 'loss'
  | 'draw'
  | 'game_complete'
  | 'waiting_analysis'
  | 'analysis_complete';

export interface ClassificationMeta {
  ar: string;
  symbol: string;
  color: string;
  tone: 'positive' | 'mixed' | 'neutral' | 'warning' | 'negative';
  state: string;
}

export interface CoachPresentationInput {
  classification?: MoveClassification | string | null;
  event?: CoachEvent | string | null;
  speaking?: boolean;
  isThinking?: boolean;
  coachId?: string;
  basePath?: string;
}

export interface CoachPresentationResult {
  coachId: string;
  state: string;
  labelAr: string;
  classificationMeta: ClassificationMeta | null;
  image: string;
  animation: string | null;
  talkingOverlay: string | null;
  isSpeaking: boolean;
}

export const CLASSIFICATION_META: Record<MoveClassification, ClassificationMeta>;
export const CLASSIFICATION_TO_STATE: Record<MoveClassification, string>;
export const EVENT_TO_STATE: Record<CoachEvent, string>;
export const EVENT_PRIORITY: Record<CoachEvent, number>;
export const STATE_LABELS_AR: Record<string, string>;
export const IMAGE: Record<string, string>;
export const ANIMATION: Record<string, string>;
export const COACH_REGISTRY: Record<string, {
  id: string;
  name: string;
  title: string;
  countryCode?: string;
  stylePrompt: string;
  basePath: string;
  images: Record<string, string>;
  animations: Record<string, string>;
}>;

export function getCoachPresentation(input?: CoachPresentationInput): CoachPresentationResult;
export function preloadCoachAssets(options?: {
  basePath?: string;
  includeGifs?: boolean;
  coachId?: string;
}): Promise<Array<{ src: string; ok: boolean }>>;
