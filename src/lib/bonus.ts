import { POINTS, isDarkHorseEligible } from "@/lib/config";

export interface BonusPickInput {
  champion: string;
  topScorer: string;
  darkHorse: string;
}

export interface TournamentOutcome {
  champion: string | null;
  goldenBootWinners: string[];
  quarterFinalists: string[];
}

export function normalizeName(name: string): string {
  return name.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
}

export function scoreBonusPicks(pick: BonusPickInput, outcome: TournamentOutcome): number {
  let points = 0;
  // Champion and dark horse come from football-data.org team names on both
  // sides: the outcome (match winnerTeam / quarter-finalists) is populated
  // from the API, and picks are selected from DB-driven dropdowns of those
  // same team names. So an exact string match is correct here, unlike
  // topScorer (free text), which needs normalizeName.
  if (outcome.champion !== null && pick.champion === outcome.champion) {
    points += POINTS.champion;
  }
  if (outcome.goldenBootWinners.some((w) => normalizeName(w) === normalizeName(pick.topScorer))) {
    points += POINTS.topScorer;
  }
  if (isDarkHorseEligible(pick.darkHorse) && outcome.quarterFinalists.includes(pick.darkHorse)) {
    points += POINTS.darkHorse;
  }
  return points;
}
