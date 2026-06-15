import Link from "next/link";

export default function CheckEmailPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-10">
      <div aria-hidden className="bg-dots pointer-events-none fixed inset-0 -z-10 bg-cream">
        <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(198,154,58,0.18),transparent)]" />
      </div>

      <div className="animate-pop-in w-full max-w-md">
        <div className="overflow-hidden rounded-[28px] bg-paper shadow-elevated ring-1 ring-[rgba(22,36,76,0.12)]">
          <div className="h-1.5 w-full bg-navy" />
          <div className="px-7 py-9 text-center sm:px-9">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-navy text-3xl">
              📬
            </div>
            <h1 className="mt-5 font-display text-3xl font-extrabold uppercase tracking-tight text-navy">
              Check your email
            </h1>
            <p className="mx-auto mt-3 max-w-xs text-[15px] font-medium leading-relaxed text-ink-muted">
              We&apos;ve kicked off a sign-in link to your inbox. Tap it to join
              the league — it can take a minute.
            </p>
            <p className="mx-auto mt-5 max-w-xs rounded-xl bg-warning-soft px-4 py-3 text-xs font-semibold leading-relaxed text-warning ring-1 ring-[rgba(181,126,18,0.25)]">
              📭 No link yet? Check your <strong>spam / junk</strong> folder and
              mark it “not spam” so the next one lands cleanly.
            </p>
            <Link
              href="/login"
              className="mt-6 inline-block font-display text-sm font-bold uppercase tracking-wide text-navy underline-offset-4 hover:underline"
            >
              ← Use a different email
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
