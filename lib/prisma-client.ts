import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

function databaseUrl() {
  const value = process.env.DATABASE_URL;
  if (!value || !/^postgres(?:ql)?:\/\//i.test(value)) {
    throw new Error(
      "DATABASE_URL muss eine PostgreSQL-Verbindungs-URL enthalten.",
    );
  }
  return value;
}

function poolSize() {
  const configured = Number.parseInt(process.env.DATABASE_POOL_MAX || "", 10);
  if (Number.isInteger(configured) && configured > 0) return configured;
  return process.env.NODE_ENV === "production" ? 1 : 10;
}

export function createPrismaClient() {
  const adapter = new PrismaPg({
    connectionString: databaseUrl(),
    max: poolSize(),
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 10_000,
  });

  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}
