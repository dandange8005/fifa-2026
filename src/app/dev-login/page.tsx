import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { SESSION_MAX_AGE_SECONDS } from "@/lib/config";

export const dynamic = "force-dynamic";

// Auth.js (v5) database-session cookie name on http (no secure prefix).
const SESSION_COOKIE = "authjs.session-token";
const isProd = () => process.env.NODE_ENV === "production";

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

async function devSignIn(formData: FormData) {
  "use server";
  if (isProd()) throw new Error("dev-login is disabled in production");
  const email = (formData.get("email") as string)?.trim().toLowerCase();
  if (!email) redirect("/dev-login");

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, emailVerified: new Date() },
  });

  const sessionToken = `${randomUUID()}${randomUUID()}`;
  const expires = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);
  await prisma.session.create({ data: { sessionToken, userId: user.id, expires } });

  const store = await cookies();
  store.set(SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires,
  });

  redirect(user.displayName ? "/" : "/onboarding");
}

async function devSignOut() {
  "use server";
  if (isProd()) throw new Error("dev-login is disabled in production");
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { sessionToken: token } });
    store.delete(SESSION_COOKIE);
  }
  redirect("/dev-login");
}

export default async function DevLoginPage() {
  if (isProd()) notFound();
  const admins = adminEmails();
  const users = await prisma.user.findMany({ orderBy: { createdAt: "asc" } });

  const btn =
    "rounded-lg bg-navy px-3 py-1.5 font-display text-sm font-bold uppercase tracking-wide text-paper transition-colors hover:bg-navy-700";

  return (
    <main className="mx-auto max-w-md">
      <div className="overflow-hidden rounded-2xl border border-[rgba(22,36,76,0.12)] bg-paper shadow-elevated">
        <div className="flex items-center justify-between bg-navy px-5 py-3">
          <span className="font-display text-sm font-bold uppercase tracking-[0.18em] text-gold-light">
            Dev login
          </span>
          <span className="rounded-full bg-red px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-paper">
            localhost only
          </span>
        </div>

        <div className="p-5">
          <p className="mb-4 text-sm font-medium text-ink-muted">
            No email needed — sign in instantly to verify the redesigned pages.
            This route 404s in production.
          </p>

          <form action={devSignIn} className="flex gap-2">
            <input
              name="email"
              type="email"
              required
              placeholder="any@email.com"
              defaultValue={admins[0] ?? "test@example.com"}
              className="flex-1 rounded-lg border-2 border-[rgba(22,36,76,0.15)] bg-paper px-3 py-1.5 text-sm text-ink placeholder:text-ink-faint focus:border-navy focus:outline-none focus:ring-2 focus:ring-[rgba(22,36,76,0.15)]"
            />
            <button className={btn}>Sign in</button>
          </form>
          <p className="mt-1.5 text-xs font-medium text-ink-faint">
            Tip: <strong>{admins[0] ?? "(set ADMIN_EMAILS)"}</strong> is an admin
            — use it to see the Admin page too.
          </p>

          {users.length > 0 ? (
            <div className="mt-5">
              <p className="mb-2 font-display text-xs font-bold uppercase tracking-[0.1em] text-ink-muted">
                Existing players
              </p>
              <ul className="flex flex-col divide-y divide-hairline overflow-hidden rounded-xl border border-[rgba(22,36,76,0.12)]">
                {users.map((u) => (
                  <li key={u.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <span className="min-w-0 truncate text-sm">
                      <span className="font-semibold text-navy">
                        {u.displayName ?? "(no name)"}
                      </span>{" "}
                      <span className="text-ink-faint">{u.email}</span>
                      {admins.includes(u.email.toLowerCase()) ? (
                        <span className="ml-1.5 rounded-full bg-gold px-1.5 py-0.5 text-[10px] font-bold uppercase text-navy">
                          admin
                        </span>
                      ) : null}
                    </span>
                    <form action={devSignIn} className="shrink-0">
                      <input type="hidden" name="email" value={u.email} />
                      <button className="rounded-md border-2 border-[rgba(22,36,76,0.2)] px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wide text-navy transition-colors hover:bg-[rgba(22,36,76,0.05)]">
                        Sign in
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <form action={devSignOut} className="mt-5">
            <button className="text-xs font-bold uppercase tracking-wide text-ink-faint underline-offset-2 hover:text-red hover:underline">
              Sign out current session
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
