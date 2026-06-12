import { signIn } from "@/lib/auth";

export default function LoginPage() {
  async function login(formData: FormData) {
    "use server";
    await signIn("resend", {
      email: formData.get("email") as string,
      redirectTo: "/",
    });
  }

  return (
    <main className="mx-auto max-w-sm p-4">
      <h1 className="mb-2 text-2xl font-bold">⚽ Office World Cup 2026</h1>
      <p className="mb-6 text-sm text-gray-600">
        Enter your work email and we&apos;ll send you a sign-in link.
      </p>
      <form action={login} className="flex flex-col gap-3">
        <label htmlFor="email">Work email</label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@company.com"
          className="rounded border p-2"
        />
        <button className="rounded bg-green-700 p-2 font-semibold text-white">
          Send magic link
        </button>
      </form>
    </main>
  );
}
