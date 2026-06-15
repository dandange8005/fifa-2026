import { LocalKickoff } from "@/components/LocalKickoff";
import { TeamCrest } from "@/components/TeamCrest";
import { formatMatchResult, type GroupStanding } from "@/lib/group-standings";

const COLUMNS = ["P", "W", "D", "L", "GD", "Pts"] as const;

export function GroupStandingsCard({ standing }: { standing: GroupStanding }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper shadow-ambient">
      <div className="h-1 w-full bg-navy" />
      <div className="p-4">
        <span className="inline-block rounded-full bg-navy px-3.5 py-1 font-display text-sm font-bold uppercase tracking-[0.06em] text-paper">
          {standing.label}
        </span>

        <table className="mt-3 w-full text-sm">
          <thead>
            <tr>
              <th className="bg-navy py-1.5 pl-2 text-left font-display text-xs font-bold uppercase tracking-[0.06em] text-paper">
                Team
              </th>
              {COLUMNS.map((col) => (
                <th
                  key={col}
                  className="bg-navy py-1.5 text-center font-display text-xs font-bold uppercase tracking-[0.06em] text-paper"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {standing.standings.map((team) => (
              <tr key={team.team} className={team.qualifying ? "bg-success-soft" : undefined}>
                <td className="flex items-center gap-2 py-1.5 pl-2 font-bold text-navy">
                  <TeamCrest crest={team.crest} size={20} />
                  {team.team}
                </td>
                <td className="text-center tabular-nums text-ink">{team.played}</td>
                <td className="text-center tabular-nums text-ink">{team.won}</td>
                <td className="text-center tabular-nums text-ink">{team.drawn}</td>
                <td className="text-center tabular-nums text-ink">{team.lost}</td>
                <td className="text-center tabular-nums text-ink">
                  {team.goalDifference > 0 ? `+${team.goalDifference}` : team.goalDifference}
                </td>
                <td className="text-center font-display text-base font-extrabold text-gold">
                  {team.points}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-3 divide-y divide-hairline border-t border-hairline">
          {standing.fixtures.map((match) => {
            const result = formatMatchResult(match);
            return (
              <div key={match.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <div className="flex items-center gap-2 font-semibold text-navy">
                  <TeamCrest crest={match.homeCrest} size={18} />
                  <span>{match.homeTeam}</span>
                  <span className="text-ink-faint">vs</span>
                  <TeamCrest crest={match.awayCrest} size={18} />
                  <span>{match.awayTeam}</span>
                </div>
                {result ? (
                  <span className="font-display text-base font-extrabold text-navy">{result}</span>
                ) : (
                  <span className="text-xs font-medium text-ink-faint">
                    <LocalKickoff iso={match.kickoffUtc.toISOString()} />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
