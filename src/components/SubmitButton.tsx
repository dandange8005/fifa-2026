"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({ children }: { children?: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="group mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-5 py-3 font-display text-[17px] font-bold uppercase tracking-wide text-paper shadow-standard transition-all duration-200 hover:-translate-y-0.5 hover:bg-navy-700 hover:shadow-elevated focus:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(22,36,76,0.25)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0"
    >
      <span
        aria-hidden
        className={
          pending
            ? "animate-ball-bounce"
            : "transition-transform group-hover:rotate-12"
        }
      >
        ⚽
      </span>
      {pending ? "Sending…" : (children ?? "Send my magic link")}
    </button>
  );
}
