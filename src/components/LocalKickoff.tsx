"use client";

import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

/** Shows the kickoff in the viewer's local timezone. Renders empty on the
 *  server and fills in after hydration, so server and client HTML never
 *  disagree. */
export function LocalKickoff({ iso }: { iso: string }) {
  const text = useSyncExternalStore(
    emptySubscribe,
    () =>
      new Date(iso).toLocaleString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    () => ""
  );
  return <span suppressHydrationWarning>{text}</span>;
}
