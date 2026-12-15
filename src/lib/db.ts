import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Admite la variable estándar y las que inyectan Netlify/Vercel. */
export const urlBase = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL || process.env.NETLIFY_DATABASE_URL;

export const prisma = globalForPrisma.prisma ?? new PrismaClient(urlBase ? { datasourceUrl: urlBase } : undefined);

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
