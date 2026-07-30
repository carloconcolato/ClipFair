import "server-only";

import { prismaAdapter } from "@better-auth/prisma-adapter";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { prisma } from "@/lib/db";

function requiredSecret(name: "BETTER_AUTH_SECRET" | "GROUP_CODE_ENCRYPTION_KEY") {
  const value = process.env[name];
  if (value) return value;
  if (process.env.NODE_ENV !== "production") {
    return `clipfair-local-development-only-${name.toLowerCase()}`;
  }
  throw new Error(`${name} muss in Produktion gesetzt sein.`);
}

export const authSecret = requiredSecret("BETTER_AUTH_SECRET");
export const groupCodeEncryptionKey = requiredSecret(
  "GROUP_CODE_ENCRYPTION_KEY",
);

export const auth = betterAuth({
  appName: "ClipFair",
  secret: authSecret,
  baseURL:
    process.env.BETTER_AUTH_URL ||
    (process.env.NODE_ENV !== "production"
      ? "http://localhost:3000"
      : undefined),
  trustedOrigins: [
    ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
    ...(process.env.NODE_ENV !== "production"
      ? [
          "http://localhost:3000",
          "http://127.0.0.1:3000",
          "http://10.5.0.2:3000",
        ]
      : []),
  ],
  database: prismaAdapter(prisma, {
    provider: process.env.DATABASE_URL?.startsWith("postgres")
      ? "postgresql"
      : "sqlite",
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 20,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60 * 5, max: 5 },
    },
  },
  user: {
    additionalFields: {
      tiktokUsername: {
        type: "string",
        required: false,
        input: false,
      },
      color: {
        type: "string",
        required: false,
        defaultValue: "#22d3ee",
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const name = user.name.trim();
          if (name.length < 2 || name.length > 80) {
            throw new APIError("BAD_REQUEST", {
              message: "Der Anzeigename muss zwischen 2 und 80 Zeichen lang sein.",
            });
          }
          return {
            data: {
              ...user,
              name,
              email: user.email.trim().toLowerCase(),
            },
          };
        },
      },
    },
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
  },
});

export type AuthSession = typeof auth.$Infer.Session;
