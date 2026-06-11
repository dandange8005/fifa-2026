import { POINTS } from "@/lib/config";

export interface ScorelinePrediction {
  homeScore: number;
  awayScore: number;
  joker: boolean;
}

export interface NinetyMinuteResult {
  homeScore90: number;
  awayScore90: number;
}

function outcomeOf(home: number, away: number): "HOME" | "DRAW" | "AWAY" {
  if (home > away) return "HOME";
  if (home < away) return "AWAY";
  return "DRAW";
}

export function scorePrediction(p: ScorelinePrediction, r: NinetyMinuteResult): number {
  const exact = p.homeScore === r.homeScore90 && p.awayScore === r.awayScore90;
  const correctOutcome =
    outcomeOf(p.homeScore, p.awayScore) === outcomeOf(r.homeScore90, r.awayScore90);
  const base = exact ? POINTS.exact : correctOutcome ? POINTS.outcome : 0;
  return p.joker ? base * 2 : base;
}
