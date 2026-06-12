import type { MatchStatus } from "@/lib/db";

export interface ApiScorePart {
  home: number | null;
  away: number | null;
}

export interface ApiMatch {
  id: number;
  utcDate: string;
  status: string;
  stage: string;
  group: string | null;
  homeTeam: { name: string | null; crest: string | null };
  awayTeam: { name: string | null; crest: string | null };
  score: {
    winner: "HOME_TEAM" | "AWAY_TEAM" | "DRAW" | null;
    duration: "REGULAR" | "EXTRA_TIME" | "PENALTY_SHOOTOUT";
    fullTime: ApiScorePart;
    regularTime?: ApiScorePart;
    penalties?: ApiScorePart;
  };
}

export interface MatchUpsert {
  externalId: number;
  stage: string;
  group: string | null;
  kickoffUtc: Date;
  homeTeam: string | null;
  awayTeam: string | null;
  homeCrest: string | null;
  awayCrest: string | null;
  homeScore90: number | null;
  awayScore90: number | null;
  homeScoreEt: number | null;
  awayScoreEt: number | null;
  homePens: number | null;
  awayPens: number | null;
  winnerTeam: string | null;
  status: MatchStatus;
}

const STATUS_MAP: Record<string, MatchStatus> = {
  SCHEDULED: "SCHEDULED",
  TIMED: "SCHEDULED",
  IN_PLAY: "IN_PLAY",
  PAUSED: "IN_PLAY",
  FINISHED: "FINISHED",
  AWARDED: "FINISHED",
  POSTPONED: "POSTPONED",
  SUSPENDED: "POSTPONED",
  CANCELLED: "POSTPONED",
};

export function mapApiMatch(m: ApiMatch): MatchUpsert {
  const wentBeyond90 = m.score.duration !== "REGULAR";
  // For matches decided in 90 minutes, fullTime IS the 90-minute score.
  // Beyond 90, football-data puts the 90-minute score in regularTime and the
  // after-extra-time score in fullTime (penalty shootout goals excluded).
  const ninety = wentBeyond90 ? m.score.regularTime : m.score.fullTime;
  const winnerTeam =
    m.score.winner === "HOME_TEAM"
      ? m.homeTeam.name
      : m.score.winner === "AWAY_TEAM"
        ? m.awayTeam.name
        : null;
  const status = STATUS_MAP[m.status] ?? "SCHEDULED";
  if (status === "FINISHED" && (ninety?.home == null || ninety?.away == null)) {
    console.warn(`mapApiMatch: FINISHED match ${m.id} has no 90-minute score`);
  }
  return {
    externalId: m.id,
    stage: m.stage,
    group: m.group,
    kickoffUtc: new Date(m.utcDate),
    homeTeam: m.homeTeam.name,
    awayTeam: m.awayTeam.name,
    homeCrest: m.homeTeam.crest,
    awayCrest: m.awayTeam.crest,
    homeScore90: ninety?.home ?? null,
    awayScore90: ninety?.away ?? null,
    homeScoreEt: wentBeyond90 ? m.score.fullTime.home : null,
    awayScoreEt: wentBeyond90 ? m.score.fullTime.away : null,
    homePens: m.score.penalties?.home ?? null,
    awayPens: m.score.penalties?.away ?? null,
    winnerTeam,
    status,
  };
}

export async function fetchWorldCupMatches(token: string): Promise<ApiMatch[]> {
  const res = await fetch("https://api.football-data.org/v4/competitions/WC/matches", {
    headers: { "X-Auth-Token": token },
    cache: "no-store",
  });
  if (!res.ok) {
    const text = (await res.text()).slice(0, 200);
    throw new Error(`football-data.org responded ${res.status}: ${text}`);
  }
  const body = (await res.json()) as { matches: ApiMatch[] };
  return body.matches;
}
