import NextAuth, { type DefaultSession } from "next-auth";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";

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
  // @auth/prisma-adapter's types reference the default `@prisma/client` output,
  // but this project generates the client to `@/generated/prisma` (Prisma 7
  // custom output). The runtime client shape is compatible; cast to satisfy tsc.
  adapter: PrismaAdapter(prisma as unknown as PrismaClient),
  providers: [Resend({ from: process.env.EMAIL_FROM })],
  pages: { signIn: "/login", verifyRequest: "/login/check-email" },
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
