import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, MatchStatus, Prisma } from "@/generated/prisma";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "DATABASE_URL is not set. (Standalone scripts must preload .env, e.g. `tsx -r dotenv/config`.)"
  );
}

const adapter = new PrismaPg({ connectionString });

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export { MatchStatus, Prisma };
export type { PrismaClient };
