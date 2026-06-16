import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { LocalKickoff } from "@/components/LocalKickoff";
import { GroupStandingsCard } from "@/components/GroupStandingsCard";
import { computeGroupStandings, formatMatchResult } from "@/lib/group-standings";

export const dynamic = "force-dynamic";

const STAGE_LABELS: Record<string, string> = {
  GROUP_STAGE: "Group stage",
  LAST_32: "Round of 32",
  LAST_16: "Round of 16",
  QUARTER_FINALS: "Quarter-finals",
  SEMI_FINALS: "Semi-finals",
  THIRD_PLACE: "Third place",
  FINAL: "Final",
};

export default async function FixturesPage() {
  const user = await requireUser();
  const matches = await prisma.match.findMany({
    orderBy: { kickoffUtc: "asc" },
    include: { predictions: { where: { userId: user.id } } },
  });
  const stages = [...new Set(matches.map((m) => m.stage))];

  return (
    <main className="flex flex-col gap-7">
      <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-navy">
        Fixtures
      </h1>
      {matches.length === 0 ? (
        <p className="rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper p-5 text-center text-[15px] text-ink-muted shadow-ambient">
          Fixtures not loaded yet.
        </p>
      ) : null}
      {stages.map((stage) => (
        <section key={stage}>
          <h2 className="mb-2.5">
            <span className="inline-block rounded-full bg-navy px-3.5 py-1 font-display text-sm font-bold uppercase tracking-[0.06em] text-paper">
              {STAGE_LABELS[stage] ?? stage}
            </span>
          </h2>
          {stage === "GROUP_STAGE" ? (
            <>
              <p className="mb-2.5 text-xs font-medium text-ink-faint">
                Top 2 in each group advance — highlighted below.
              </p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {computeGroupStandings(matches.filter((m) => m.stage === "GROUP_STAGE")).map(
                  (standing) => (
                    <GroupStandingsCard key={standing.group} standing={standing} />
                  )
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col divide-y divide-hairline overflow-hidden rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper shadow-ambient">
              {matches
                .filter((m) => m.stage === stage)
                .map((m) => {
                  const mine = m.predictions[0];
                  const result = formatMatchResult(m);
                  return (
                    <div key={m.id} className="flex items-center justify-between gap-2 p-3.5">
                      <div className="flex-1">
                        <p className="font-bold text-navy">
                          {m.homeTeam ?? "TBD"} vs {m.awayTeam ?? "TBD"}
                        </p>
                        <p className="text-xs font-medium text-ink-faint">
                          {m.group ? `${m.group} · ` : ""}
                          <LocalKickoff iso={m.kickoffUtc.toISOString()} />
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-lg font-extrabold text-navy">
                          {result ?? "–"}
                        </p>
                        {mine ? (
                          <p className="text-xs font-medium text-ink-faint">
                            you: {mine.homeScore}–{mine.awayScore}
                            {mine.joker ? " 🃏" : ""}
                            {mine.pointsAwarded !== null ? (
                              <span className="font-bold text-gold"> · +{mine.pointsAwarded}</span>
                            ) : null}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </section>
      ))}
    </main>
  );
}
