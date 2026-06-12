"use client";

import { useEffect, useState } from "react";

/** Renders after mount so the time is the viewer's local timezone without hydration mismatch. */
export function LocalKickoff({ iso }: { iso: string }) {
  const [text, setText] = useState("");
  useEffect(() => {
    setText(
      new Date(iso).toLocaleString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    );
  }, [iso]);
  return <span suppressHydrationWarning>{text}</span>;
}
