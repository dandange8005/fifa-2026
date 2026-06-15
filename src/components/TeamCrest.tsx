"use client";

import { useState } from "react";

export function TeamCrest({ crest, size = 24 }: { crest: string | null; size?: number }) {
  const [errored, setErrored] = useState(false);

  if (!crest || errored) {
    return (
      <div
        className="flex items-center justify-center rounded-full bg-[rgba(22,36,76,0.08)] text-xs"
        style={{ width: size, height: size }}
      >
        ⚽
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={crest}
      alt=""
      className="object-contain"
      style={{ width: size, height: size }}
      onError={() => setErrored(true)}
    />
  );
}
