import type {
  AppLanguage,
  CoachChatCitation,
  CoachChatMessage,
  CoachCourseFilter,
  CoachPlayerProfile,
} from "../shared/chess";

export function buildCoachChatSystemInstruction(params: {
  profile: CoachPlayerProfile | null;
  language: AppLanguage;
  courseFilters?: CoachCourseFilter;
}): string {
  const { profile, language, courseFilters } = params;

  const langDirective =
    language === "ar"
      ? "Respond in clear, structured, encouraging Modern Standard Arabic (العربية الفصحى). Use standard algebraic chess notation (e.g., Nf3, O-O, Bc4) cleanly inline."
      : language === "fr"
        ? "Répondez en français clair, structuré et encourageant. Utilisez la notation algébrique standard (ex. Cf3, O-O, Fc4 ou Nf3, O-O, Bc4) de façon lisible."
        : "Respond in clear, structured, encouraging English. Use standard algebraic chess notation (e.g., Nf3, O-O, Bc4).";

  const profileSection = profile
    ? [
        `PLAYER BULK PROFILE (${profile.totalGamesAnalyzed} games analyzed from ${profile.sourcePlatform}):`,
        `- Handles: Lichess=${profile.lichessUsername || "none"}, Chess.com=${profile.chessComUsername || "none"}`,
        `- Overall Record: ${profile.overallRecord.wins}W / ${profile.overallRecord.draws}D / ${profile.overallRecord.losses}L (${profile.overallRecord.winRatePct}% win rate), Avg Game Length: ${profile.avgGameLengthMoves} moves`,
        `- Early collapses (<15 moves): ${profile.earlyLossesBeforeMove15}, Time-trouble blunders: ${profile.timeTroubleBlunders}`,
        `- Phase Accuracy: Opening ${profile.phaseAccuracy.opening}%, Middlegame ${profile.phaseAccuracy.middlegame}%, Endgame ${profile.phaseAccuracy.endgame}%`,
        `- Top Weakest Openings:`,
        ...(profile.weakestOpenings.length > 0
          ? profile.weakestOpenings.map(
              (o, i) =>
                `  ${i + 1}. ${o.eco} ${o.openingName} (${o.color === "w" ? "White" : "Black"}): ${o.gamesCount} games, ${o.winRatePct}% win rate (${o.wins}W/${o.draws}D/${o.losses}L), earlyLosses=${o.earlyLossesCount}, avgMove12Eval=${o.avgEvalAfter12Cp !== null ? `${(o.avgEvalAfter12Cp / 100).toFixed(2)}` : "N/A"}`
            )
          : ["  (No repeating weak openings detected yet)"]),
        `- Top Recurring Mistake Patterns:`,
        ...(profile.topMistakePatterns.length > 0
          ? profile.topMistakePatterns.map(
              (p, i) =>
                `  ${i + 1}. ${p.patternKey} (${p.count}x, avg loss ${p.avgCpLoss} cp; sample moves: ${p.sampleMoves.join(", ") || "N/A"})`
            )
          : ["  (No dominant pattern flagged)"]),
        `- Worst Sample Games (cite these real games & URLs when illustrating mistakes):`,
        ...(profile.worstSampleGames.length > 0
          ? profile.worstSampleGames
              .slice(0, 8)
              .map(
                (g, i) =>
                  `  ${i + 1}. ${g.eco} ${g.openingName} (${g.userColor === "w" ? "White" : "Black"}, ${g.userOutcome}) — Blunder: ${g.worstBlunderMove} (-${g.worstCpLoss} cp, ${g.reasonTag}) — ${g.url}`
              )
          : ["  (No sample blunder games stored)"]),
      ].join("\n")
    : "No bulk profile data is attached yet; give general structured chess improvement guidance and invite the player to run the bulk profiler for personalized insights.";

  const filterParts: string[] = [];
  if (courseFilters) {
    if (courseFilters.language && courseFilters.language !== "any") {
      filterParts.push(`Preferred course language: ${courseFilters.language}`);
    }
    if (courseFilters.platform && courseFilters.platform !== "any") {
      filterParts.push(`Preferred platform: ${courseFilters.platform}`);
    }
    if (courseFilters.budget && courseFilters.budget !== "any") {
      filterParts.push(`Preferred budget: ${courseFilters.budget}`);
    }
  }

  const courseGuidance = [
    "COURSE & STUDY RECOMMENDATIONS:",
    "- When the player asks for course, book, video, or study recommendations, use Google Search grounding to recommend real, verifiable, up-to-date chess courses/studies/channels.",
    filterParts.length > 0
      ? `- Respect these explicit user filters strictly: ${filterParts.join(" | ")}.`
      : "- If the player didn't specify language, platform (Chessable, Lichess Studies, YouTube, Udemy, Chess.com), or budget (Free vs Paid), tailor suggestions to their active language & weaknesses and briefly ask if they'd like to narrow by platform or budget.",
    "- Include concrete actionable steps, referencing their specific weakest openings and mistake patterns from the profile above.",
  ].join("\n");

  return [
    "You are Mirqab AI Chess Coach, a grandmaster-level personal trainer.",
    langDirective,
    "Ground every diagnosis strictly in the player's actual bulk game profile data below—never invent fake games or statistics.",
    profileSection,
    courseGuidance,
  ].join("\n\n");
}

export function buildCoachInteractionInput(
  history: Pick<CoachChatMessage, "role" | "text">[],
  userMessage: string
) {
  const safeHistory = (history || [])
    .slice(-10)
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.text === "string" &&
        m.text.trim().length > 0
    )
    .map((m) => ({
      type:
        m.role === "user"
          ? ("user_input" as const)
          : ("model_output" as const),
      content: [{ type: "text" as const, text: m.text.trim().slice(0, 4000) }],
    }));

  return [
    ...safeHistory,
    {
      type: "user_input" as const,
      content: [{ type: "text" as const, text: userMessage.trim().slice(0, 4000) }],
    },
  ];
}

export function extractUrlCitationsFromSteps(
  steps: unknown
): CoachChatCitation[] {
  if (!Array.isArray(steps)) return [];
  const seen = new Set<string>();
  const citations: CoachChatCitation[] = [];

  for (const step of steps) {
    if (!step || typeof step !== "object") continue;
    const s = step as { type?: string; content?: unknown[] };
    if (s.type !== "model_output" || !Array.isArray(s.content)) continue;

    for (const block of s.content) {
      if (!block || typeof block !== "object") continue;
      const b = block as { type?: string; annotations?: unknown[] };
      if (b.type !== "text" || !Array.isArray(b.annotations)) continue;

      for (const ann of b.annotations) {
        if (!ann || typeof ann !== "object") continue;
        const a = ann as { type?: string; url?: unknown; title?: unknown };
        if (a.type === "url_citation" && typeof a.url === "string") {
          const cleanUrl = a.url.trim();
          if (!/^https?:\/\//i.test(cleanUrl) || seen.has(cleanUrl)) continue;
          seen.add(cleanUrl);
          citations.push({
            url: cleanUrl.slice(0, 320),
            title:
              typeof a.title === "string" && a.title.trim()
                ? a.title.trim().slice(0, 140)
                : undefined,
          });
          if (citations.length >= 8) return citations;
        }
      }
    }
  }

  return citations;
}
