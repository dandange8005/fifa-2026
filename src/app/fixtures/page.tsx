import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { LocalKickoff } from "@/components/LocalKickoff";

export const dynamic = "force-dynamic";

const STAGE_LABELS: Record<string, string> = {
  GROUP_STAGE: "Group stage",
  ROUND_OF_32: "Round of 32",
  ROUND_OF_16: "Round of 16",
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
    <main className="flex flex-col gap-6">
      {matches.length === 0 ? <p className="text-gray-500">Fixtures not loaded yet.</p> : null}
      {stages.map((stage) => (
        <section key={stage}>
          <h2 className="mb-2 text-lg font-bold">{STAGE_LABELS[stage] ?? stage}</h2>
          <div className="flex flex-col divide-y rounded-lg border bg-white">
            {matches
              .filter((m) => m.stage === stage)
              .map((m) => {
                const mine = m.predictions[0];
                let result = "";
                if (m.status === "FINISHED" && m.homeScore90 !== null) {
                  result = `${m.homeScore90}–${m.awayScore90}`;
                  if (m.homePens !== null) result += ` (${m.homePens}–${m.awayPens} pens)`;
                  else if (m.homeScoreEt !== null) result += ` (${m.homeScoreEt}–${m.awayScoreEt} aet)`;
                }
                return (
                  <div key={m.id} className="flex items-center justify-between gap-2 p-3 text-sm">
                    <div className="flex-1">
                      <p className="font-medium">
                        {m.homeTeam ?? "TBD"} vs {m.awayTeam ?? "TBD"}
                      </p>
                      <p className="text-xs text-gray-500">
                        {m.group ? `${m.group} · ` : ""}
                        <LocalKickoff iso={m.kickoffUtc.toISOString()} />
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">{result || "–"}</p>
                      {mine ? (
                        <p className="text-xs text-gray-500">
                          you: {mine.homeScore}–{mine.awayScore}
                          {mine.joker ? " 🃏" : ""}
                          {mine.pointsAwarded !== null ? ` · +${mine.pointsAwarded}` : ""}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      ))}
    </main>
  );
}
