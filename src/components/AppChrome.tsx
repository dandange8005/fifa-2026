"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/actions";

const NAV = [
  { href: "/", label: "Today" },
  { href: "/fixtures", label: "Fixtures" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/bonus", label: "Bonus" },
];

type AppUser = {
  email?: string | null;
  displayName: string | null;
  isAdmin: boolean;
};

/**
 * Auth routes (login / check-email) render full-bleed with no nav.
 * Everything else gets the app shell: sticky nav + centred container.
 */
export function AppChrome({
  children,
  user,
}: {
  children: React.ReactNode;
  user: AppUser | null;
}) {
  const pathname = usePathname();
  const isAuthRoute = pathname === "/login" || pathname.startsWith("/login/");

  if (isAuthRoute) return <>{children}</>;

  const nav = user?.isAdmin ? [...NAV, { href: "/admin", label: "Admin" }] : NAV;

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
            {nav.map((item) => {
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
          {user ? (
            <div className="ml-auto flex shrink-0 items-center gap-2 pl-2">
              <span
                className="hidden max-w-[10rem] truncate text-sm font-semibold text-ink-muted sm:inline"
                title={user.email ?? undefined}
              >
                {user.displayName ?? user.email}
              </span>
              <form action={signOutAction}>
                <button className="shrink-0 rounded-full px-3 py-1.5 font-display text-[13px] font-bold uppercase tracking-wide text-ink-faint transition-colors hover:bg-[rgba(225,21,48,0.08)] hover:text-red">
                  Sign out
                </button>
              </form>
            </div>
          ) : null}
        </div>
      </nav>
      <div className="mx-auto max-w-3xl p-4">{children}</div>
    </>
  );
}
