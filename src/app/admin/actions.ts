"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { rescoreMatch } from "@/lib/rescore";
import { requireAdmin } from "@/lib/session";
import { runSync } from "@/lib/sync-prisma";

function intOrNull(v: FormDataEntryValue | null): number | null {
  if (v === null || v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

export async function saveResult(formData: FormData): Promise<void> {
  await requireAdmin();
  const matchId = formData.get("matchId") as string;
  const homeScore90 = intOrNull(formData.get("homeScore90"));
  const awayScore90 = intOrNull(formData.get("awayScore90"));
  if (homeScore90 === null || awayScore90 === null) return;
  const winnerField = (formData.get("winnerTeam") as string) || null;
  await prisma.match.update({
    where: { id: matchId },
    data: {
      homeScore90,
      awayScore90,
      homeScoreEt: intOrNull(formData.get("homeScoreEt")),
      awayScoreEt: intOrNull(formData.get("awayScoreEt")),
      homePens: intOrNull(formData.get("homePens")),
      awayPens: intOrNull(formData.get("awayPens")),
      winnerTeam: winnerField,
      status: "FINISHED",
      manualOverride: true,
    },
  });
  await rescoreMatch(matchId);
  revalidatePath("/admin");
}

export async function saveGoldenBoot(formData: FormData): Promise<void> {
  await requireAdmin();
  const winners = (formData.get("winners") as string)
    .split(",")
    .map((w) => w.trim())
    .filter(Boolean);
  await prisma.tournamentSettings.upsert({
    where: { id: 1 },
    create: { id: 1, goldenBootWinners: winners },
    update: { goldenBootWinners: winners },
  });
  revalidatePath("/admin");
}

export async function syncNow(): Promise<void> {
  await requireAdmin();
  await runSync();
  revalidatePath("/admin");
}
