import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Group, GroupMembership, User } from "@prisma/client";
import { AppError } from "@/lib/api";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

type SafeUser = Pick<
  User,
  "id" | "name" | "email" | "image" | "tiktokUsername" | "color"
>;

export async function currentUser(
  requestHeaders?: Headers,
): Promise<SafeUser | null> {
  const session = await auth.api.getSession({
    headers: requestHeaders ?? (await headers()),
  });
  if (!session?.user) return null;
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    image: session.user.image ?? null,
    tiktokUsername:
      "tiktokUsername" in session.user
        ? (session.user.tiktokUsername as string | null)
        : null,
    color:
      "color" in session.user && typeof session.user.color === "string"
        ? session.user.color
        : "#22d3ee",
  };
}

export async function requireUser(requestHeaders?: Headers) {
  const user = await currentUser(requestHeaders);
  if (!user) throw new AppError("Bitte melde dich zuerst an.", 401);
  return user;
}

export async function requirePageUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}

export type GroupAccess = {
  user: SafeUser;
  group: Group;
  membership: GroupMembership;
};

export async function requireGroupMember(
  groupReference: string,
  options?: { by?: "id" | "slug"; requestHeaders?: Headers },
): Promise<GroupAccess> {
  const user = await requireUser(options?.requestHeaders);
  const group = await prisma.group.findFirst({
    where: {
      deletedAt: null,
      ...(options?.by === "slug"
        ? { slug: groupReference }
        : { id: groupReference }),
    },
  });
  if (!group) throw new AppError("Gruppe nicht gefunden.", 404);
  const membership = await prisma.groupMembership.findFirst({
    where: {
      groupId: group.id,
      userId: user.id,
      status: "ACTIVE",
    },
  });
  if (!membership) {
    // Deliberately return 404 so foreign group IDs cannot be distinguished.
    throw new AppError("Gruppe nicht gefunden.", 404);
  }
  return { user, group, membership };
}
