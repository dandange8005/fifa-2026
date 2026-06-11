export function isLocked(kickoffUtc: Date, now: Date): boolean {
  return now.getTime() >= kickoffUtc.getTime();
}

export interface PredictionWriteCheck {
  homeScore: number;
  awayScore: number;
  joker: boolean;
  now: Date;
  kickoffUtc: Date;
  jokersUsedOnOtherMatches: number;
  jokerAllowance: number;
}

/** Returns an error message, or null when the write is allowed. */
export function validatePredictionWrite(c: PredictionWriteCheck): string | null {
  if (isLocked(c.kickoffUtc, c.now)) {
    return "This match has kicked off — predictions are locked.";
  }
  if (!Number.isInteger(c.homeScore) || !Number.isInteger(c.awayScore)) {
    return "Scores must be whole numbers.";
  }
  if (c.homeScore < 0 || c.awayScore < 0 || c.homeScore > 20 || c.awayScore > 20) {
    return "Scores must be between 0 and 20.";
  }
  if (c.joker && c.jokersUsedOnOtherMatches >= c.jokerAllowance) {
    return "No jokers left — you can move one from a match that hasn't kicked off.";
  }
  return null;
}
