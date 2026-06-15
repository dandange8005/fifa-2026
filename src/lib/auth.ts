import NextAuth, { type DefaultSession } from "next-auth";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db";
import { SESSION_MAX_AGE_SECONDS } from "@/lib/config";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      displayName: string | null;
      isAdmin: boolean;
    } & DefaultSession["user"];
  }
}

function csvEnv(name: string): string[] {
  return (process.env[name] ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // This project generates the Prisma client to `@/generated/prisma` (Prisma 7
  // custom output), so the default `@prisma/client` package exports no
  // `PrismaClient`. Cast to the adapter's own expected parameter type — the
  // runtime client shape is compatible — instead of naming `PrismaClient`.
  adapter: PrismaAdapter(prisma as unknown as Parameters<typeof PrismaAdapter>[0]),
  providers: [Resend({ from: process.env.EMAIL_FROM })],
  session: { maxAge: SESSION_MAX_AGE_SECONDS },
  pages: { signIn: "/login", verifyRequest: "/login/check-email", error: "/login" },
  callbacks: {
    async signIn({ user }) {
      const domains = csvEnv("ALLOWED_EMAIL_DOMAINS");
      if (domains.length === 0) return true;
      const domain = user.email?.split("@")[1]?.toLowerCase();
      return !!domain && domains.includes(domain);
    },
    async session({ session, user }) {
      session.user.id = user.id;
      session.user.displayName =
        (user as { displayName?: string | null }).displayName ?? null;
      session.user.isAdmin = csvEnv("ADMIN_EMAILS").includes(user.email!.toLowerCase());
      return session;
    },
  },
});
