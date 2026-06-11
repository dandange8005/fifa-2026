export interface PlayerScore {
  userId: string;
  displayName: string;
  points: number;
  exactCount: number;
  outcomeCount: number;
}

export interface RankedPlayer extends PlayerScore {
  rank: number;
}

export function rankPlayers(players: PlayerScore[]): RankedPlayer[] {
  const sorted = [...players].sort(
    (a, b) =>
      b.points - a.points || b.exactCount - a.exactCount || b.outcomeCount - a.outcomeCount
  );
  let rank = 0;
  let prev: PlayerScore | null = null;
  return sorted.map((p, i) => {
    const tied =
      prev !== null &&
      p.points === prev.points &&
      p.exactCount === prev.exactCount &&
      p.outcomeCount === prev.outcomeCount;
    if (!tied) rank = i + 1;
    prev = p;
    return { ...p, rank };
  });
}

/** Positive = climbed since previous ranking; null = not previously ranked. */
export function computeMovement(
  current: RankedPlayer[],
  previous: RankedPlayer[]
): Map<string, number | null> {
  const prevRank = new Map(previous.map((p) => [p.userId, p.rank]));
  return new Map(
    current.map((p) => {
      const before = prevRank.get(p.userId);
      return [p.userId, before === undefined ? null : before - p.rank];
    })
  );
}

/**
 * Tiebreaker counts derived from awarded points. Relies on the point values
 * in config: exact = 3 (6 with joker), outcome = 1 (2 with joker).
 */
export function countsFromPoints(pointsAwarded: number[]): {
  points: number;
  exactCount: number;
  outcomeCount: number;
} {
  let points = 0;
  let exactCount = 0;
  let outcomeCount = 0;
  for (const p of pointsAwarded) {
    points += p;
    if (p === 3 || p === 6) exactCount++;
    if (p > 0) outcomeCount++;
  }
  return { points, exactCount, outcomeCount };
}
