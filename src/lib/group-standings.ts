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

export interface TeamStanding {
  team: string;
  crest: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  qualifying: boolean;
}

export interface GroupStanding {
  group: string;
  label: string;
  standings: TeamStanding[];
  fixtures: Match[];
}

export function computeGroupStandings(matches: Match[]): GroupStanding[] {
  const byGroup = new Map<string, Match[]>();
  for (const match of matches) {
    if (!match.group) continue;
    const list = byGroup.get(match.group);
    if (list) list.push(match);
    else byGroup.set(match.group, [match]);
  }

  return [...byGroup.keys()].sort().map((group) => {
    const groupMatches = byGroup.get(group)!;
    const teams = new Map<string, TeamStanding>();

    const getTeam = (name: string, crest: string | null): TeamStanding => {
      let team = teams.get(name);
      if (!team) {
        team = {
          team: name,
          crest,
          played: 0,
          won: 0,
          drawn: 0,
          lost: 0,
          goalsFor: 0,
          goalsAgainst: 0,
          goalDifference: 0,
          points: 0,
          qualifying: false,
        };
        teams.set(name, team);
      }
      return team;
    };

    for (const match of groupMatches) {
      if (match.homeTeam) getTeam(match.homeTeam, match.homeCrest);
      if (match.awayTeam) getTeam(match.awayTeam, match.awayCrest);
    }

    for (const match of groupMatches) {
      if (
        match.status !== "FINISHED" ||
        match.homeScore90 === null ||
        match.awayScore90 === null ||
        !match.homeTeam ||
        !match.awayTeam
      ) {
        continue;
      }
      const home = getTeam(match.homeTeam, match.homeCrest);
      const away = getTeam(match.awayTeam, match.awayCrest);

      home.played++;
      away.played++;
      home.goalsFor += match.homeScore90;
      home.goalsAgainst += match.awayScore90;
      away.goalsFor += match.awayScore90;
      away.goalsAgainst += match.homeScore90;

      if (match.homeScore90 > match.awayScore90) {
        home.won++;
        home.points += 3;
        away.lost++;
      } else if (match.homeScore90 < match.awayScore90) {
        away.won++;
        away.points += 3;
        home.lost++;
      } else {
        home.drawn++;
        away.drawn++;
        home.points += 1;
        away.points += 1;
      }
    }

    const standings = [...teams.values()];
    for (const team of standings) {
      team.goalDifference = team.goalsFor - team.goalsAgainst;
    }
    standings.sort(
      (a, b) =>
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        b.goalsFor - a.goalsFor ||
        a.team.localeCompare(b.team)
    );

    if (standings.some((team) => team.played > 0)) {
      standings[0].qualifying = true;
      standings[1].qualifying = true;
    }

    const fixtures = [...groupMatches].sort(
      (a, b) => a.kickoffUtc.getTime() - b.kickoffUtc.getTime()
    );

    return { group, label: formatGroupLabel(group), standings, fixtures };
  });
}
