import { signIn } from "@/lib/auth";
import { SubmitButton } from "@/components/SubmitButton";

const ERROR_MESSAGES: Record<string, string> = {
  Verification:
    "That sign-in link has expired or was already used. Enter your email below for a fresh one.",
  AccessDenied: "That email isn't allowed to sign in to this league.",
  default: "Something went wrong signing you in. Please try again.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const errorMessage = error ? ERROR_MESSAGES[error] ?? ERROR_MESSAGES.default : null;

  async function login(formData: FormData) {
    "use server";
    await signIn("resend", {
      email: formData.get("email") as string,
      redirectTo: "/",
    });
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-10">
      {/* cream paper backdrop with dot texture + soft gold glow */}
      <div aria-hidden className="bg-dots pointer-events-none fixed inset-0 -z-10 bg-cream">
        <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(198,154,58,0.18),transparent)]" />
      </div>

      <div className="animate-pop-in w-full max-w-md">
        <div className="overflow-hidden rounded-[28px] bg-paper shadow-elevated ring-1 ring-[rgba(22,36,76,0.12)]">
          {/* navy header band */}
          <div className="flex items-center justify-between bg-navy px-6 py-3">
            <span className="font-display text-sm font-bold uppercase tracking-[0.18em] text-gold-light">
              Office League
            </span>
            <span className="text-lg leading-none select-none" aria-hidden>
              🇺🇸 🇨🇦 🇲🇽
            </span>
          </div>

          <div className="px-7 pb-8 pt-7 sm:px-9">
            {/* poster lockup */}
            <div className="text-center leading-[0.85]">
              <div className="font-display text-2xl font-semibold uppercase tracking-[0.2em] text-navy/80">
                Office
              </div>
              <h1 className="font-display text-[3.4rem] font-extrabold uppercase tracking-tight text-navy sm:text-6xl">
                World Cup
              </h1>
              <div className="font-display text-[3.4rem] font-extrabold uppercase tracking-tight text-red sm:text-6xl">
                2026
              </div>
            </div>

            <p className="mx-auto mt-4 max-w-xs text-center text-[15px] font-medium leading-relaxed text-ink-muted">
              Predict every score, climb the leaderboard, and be part of office
              history.
            </p>

            {errorMessage ? (
              <p className="mx-auto mt-5 max-w-xs rounded-xl bg-red/10 px-4 py-3 text-center text-sm font-semibold leading-relaxed text-red-700 ring-1 ring-red-700/25">
                ⚠️ {errorMessage}
              </p>
            ) : null}

            <form action={login} className="mt-7 flex flex-col gap-2">
              <label
                htmlFor="email"
                className="text-xs font-bold uppercase tracking-[0.08em] text-ink-muted"
              >
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@gmail.com"
                className="w-full rounded-xl border-2 border-[rgba(22,36,76,0.15)] bg-paper px-4 py-3 text-[15px] font-medium text-ink placeholder:text-ink-faint transition-colors focus:border-navy focus:outline-none focus:ring-4 focus:ring-[rgba(22,36,76,0.15)]"
              />
              <p className="mt-1 text-sm font-medium leading-relaxed text-ink-muted">
                Use a <strong className="text-ink">personal email</strong>{" "}
                (Gmail, Outlook, etc.) — some work email systems block our sign-in
                link.
              </p>
              <SubmitButton />
            </form>

            <p className="mt-5 text-center text-sm font-medium leading-relaxed text-ink-muted">
              No password needed — we&apos;ll email you a one-tap sign-in link.
              <br />
              No link yet? Check your spam folder and mark it “not spam”. 📬
            </p>

            <div className="mt-7 border-t border-hairline pt-4 text-center font-display text-xs font-bold uppercase tracking-[0.2em] text-gold">
              ⚽ The world is coming together
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
