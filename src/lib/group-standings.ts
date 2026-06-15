import type { Match } from "@/generated/prisma";

export function formatMatchResult(match: Match): string | null {
  if (match.status !== "FINISHED" || match.homeScore90 === null || match.awayScore90 === null) {
    return null;
  }

  let result = `${match.homeScore90}–${match.awayScore90}`;
  if (match.homePens !== null && match.awayPens !== null) {
    result += ` (${match.homePens}–${match.awayPens} pens)`;
  } else if (match.homeScoreEt !== null && match.awayScoreEt !== null) {
    result += ` (${match.homeScoreEt}–${match.awayScoreEt} aet)`;
  }
  return result;
}

export function formatGroupLabel(group: string): string {
  return group.replace("GROUP_", "Group ");
}
