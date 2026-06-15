"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Today" },
  { href: "/fixtures", label: "Fixtures" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/bonus", label: "Bonus" },
];

/**
 * Auth routes (login / check-email) render full-bleed with no nav.
 * Everything else gets the app shell: sticky nav + centred container.
 */
export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthRoute = pathname === "/login" || pathname.startsWith("/login/");

  if (isAuthRoute) return <>{children}</>;

  return (
    <>
      <nav className="sticky top-0 z-20 border-b border-[rgba(22,36,76,0.12)] bg-paper/85 shadow-ambient backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center gap-2 overflow-x-auto px-4 py-2.5">
          <Link
            href="/"
            className="mr-1 shrink-0 font-display text-xl font-extrabold uppercase tracking-tight text-navy"
          >
            Office<span className="text-red">·</span>Cup
          </Link>
          <div className="flex items-center gap-1">
            {NAV.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 font-display text-[15px] font-bold uppercase tracking-wide transition-colors ${
                    active
                      ? "bg-navy text-paper"
                      : "text-ink-muted hover:bg-[rgba(22,36,76,0.06)] hover:text-navy"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
      <div className="mx-auto max-w-3xl p-4">{children}</div>
    </>
  );
}
