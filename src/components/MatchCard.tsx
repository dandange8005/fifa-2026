"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LocalKickoff } from "@/components/LocalKickoff";

export interface MatchCardProps {
  matchId: string;
  kickoffIso: string;
  locked: boolean;
  homeTeam: string;
  awayTeam: string;
  homeCrest: string | null;
  awayCrest: string | null;
  initial: { homeScore: number; awayScore: number; joker: boolean } | null;
  jokersLeft: number;
  resultText: string | null;
  pointsAwarded: number | null;
}

function Stepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label="decrease"
        disabled={value <= 0}
        onClick={() => onChange(value - 1)}
        className="h-8 w-8 rounded border text-lg disabled:opacity-30"
      >
        −
      </button>
      <span className="w-6 text-center text-lg font-bold">{value}</span>
      <button
        type="button"
        aria-label="increase"
        disabled={value >= 20}
        onClick={() => onChange(value + 1)}
        className="h-8 w-8 rounded border text-lg disabled:opacity-30"
      >
        +
      </button>
    </div>
  );
}

function Team({ name, crest }: { name: string; crest: string | null }) {
  return (
    <div className="flex w-24 flex-col items-center gap-1 text-center">
      {crest ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={crest} alt="" className="h-6 w-6 object-contain" />
      ) : null}
      <span className="text-sm font-medium">{name}</span>
    </div>
  );
}

export function MatchCard(p: MatchCardProps) {
  const router = useRouter();
  const [home, setHome] = useState(p.initial?.homeScore ?? 1);
  const [away, setAway] = useState(p.initial?.awayScore ?? 1);
  const [joker, setJoker] = useState(p.initial?.joker ?? false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");

  async function save() {
    setStatus("saving");
    const res = await fetch("/api/predictions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ matchId: p.matchId, homeScore: home, awayScore: away, joker }),
    });
    if (res.ok) {
      setStatus("saved");
      router.refresh();
    } else {
      setMessage(((await res.json()) as { error: string }).error);
      setStatus("error");
    }
  }

  return (
    <div className="rounded-lg border bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between text-xs text-gray-500">
        <LocalKickoff iso={p.kickoffIso} />
        {p.locked ? <span>🔒 locked</span> : null}
        {p.pointsAwarded !== null ? (
          <span className="font-bold text-green-700">+{p.pointsAwarded} pts</span>
        ) : null}
      </div>
      <div className="flex items-center justify-between gap-2">
        <Team name={p.homeTeam} crest={p.homeCrest} />
        {p.locked ? (
          <span className="text-xl font-bold">{p.resultText ?? "vs"}</span>
        ) : (
          <div className="flex items-center gap-3">
            <Stepper value={home} onChange={setHome} />
            <span className="text-gray-400">:</span>
            <Stepper value={away} onChange={setAway} />
          </div>
        )}
        <Team name={p.awayTeam} crest={p.awayCrest} />
      </div>
      {p.locked && p.initial ? (
        <p className="mt-2 text-center text-xs text-gray-500">
          Your prediction: {p.initial.homeScore}–{p.initial.awayScore}
          {p.initial.joker ? " 🃏" : ""}
        </p>
      ) : null}
      {!p.locked ? (
        <div className="mt-3 flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={joker}
              onChange={(e) => setJoker(e.target.checked)}
              disabled={!joker && p.jokersLeft <= 0}
            />
            🃏 Joker — double points{joker ? "" : ` (${p.jokersLeft} left)`}
          </label>
          <button
            onClick={save}
            disabled={status === "saving"}
            className="rounded bg-green-700 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {status === "saving" ? "Saving…" : status === "saved" ? "Saved ✓" : "Save"}
          </button>
        </div>
      ) : null}
      {status === "error" ? <p className="mt-2 text-xs text-red-600">{message}</p> : null}
    </div>
  );
}
