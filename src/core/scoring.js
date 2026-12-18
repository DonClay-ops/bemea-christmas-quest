// Deterministic scoring rules. Pure functions, shared by the client and mirrored in supabase/schema.sql.
export const SCORING = {
  LEVEL_POINTS: 1000,
  NO_HINT_BONUS: 250,
  PRESENT_POINTS: 100,
  HINT_PENALTY: 100,
  COMPLETION_BONUS_MAX: 2000,
  FULL_BONUS_SECONDS: 30 * 60, // full completion bonus at or under 30:00 (ten levels plus ten stage mini-games)
  ZERO_BONUS_SECONDS: 90 * 60, // linear decay to zero at 90:00
  TOTAL_LEVELS: 10,
  TOTAL_PRESENTS: 10,
};

export function completionBonus(seconds, completed) {
  if (!completed) return 0;
  const { COMPLETION_BONUS_MAX: M, FULL_BONUS_SECONDS: F, ZERO_BONUS_SECONDS: Z } = SCORING;
  if (seconds <= F) return M;
  if (seconds >= Z) return 0;
  return Math.round((M * (Z - seconds)) / (Z - F));
}

/**
 * @param {{levelsCompleted:number, levelsWithoutHints:number, presents:number, hints:number, seconds:number, completed:boolean}} r
 */
export function computeScore(r) {
  const S = SCORING;
  const levels = clampInt(r.levelsCompleted, 0, S.TOTAL_LEVELS);
  const noHint = clampInt(r.levelsWithoutHints, 0, levels);
  const presents = clampInt(r.presents, 0, S.TOTAL_PRESENTS);
  const hints = clampInt(r.hints, 0, 999);
  const seconds = Math.max(0, Math.floor(r.seconds || 0));
  const breakdown = {
    levels: levels * S.LEVEL_POINTS,
    noHintBonus: noHint * S.NO_HINT_BONUS,
    presents: presents * S.PRESENT_POINTS,
    hintPenalty: -hints * S.HINT_PENALTY,
    completionBonus: completionBonus(seconds, !!r.completed && levels === S.TOTAL_LEVELS),
  };
  const total = Math.max(0, Object.values(breakdown).reduce((a, b) => a + b, 0));
  return { total, breakdown };
}

// Tie-break: higher score, then fewer hints, then faster time, then earlier submission.
export function compareEntries(a, b) {
  return (b.score - a.score) || (a.hints - b.hints) || (a.seconds - b.seconds) || (a.submittedAt - b.submittedAt);
}

export function formatTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function clampInt(v, lo, hi) {
  v = Math.floor(Number(v) || 0);
  return Math.min(hi, Math.max(lo, v));
}
