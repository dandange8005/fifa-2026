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
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function scoreBonusPicks(pick: BonusPickInput, outcome: TournamentOutcome): number {
  let points = 0;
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
