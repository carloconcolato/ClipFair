"use client";

import { createContext, useContext, type ReactNode } from "react";

export type ActiveGroup = {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  membershipId: string;
  userId: string;
};

const GroupContext = createContext<ActiveGroup | null>(null);

export function GroupProvider({
  group,
  children,
}: {
  group: ActiveGroup;
  children: ReactNode;
}) {
  return (
    <GroupContext.Provider value={group}>
      <div
        data-clipfair-group-id={group.id}
        data-clipfair-group-slug={group.slug}
        style={{ display: "contents" }}
      >
        {children}
      </div>
    </GroupContext.Provider>
  );
}

export function useGroup() {
  const group = useContext(GroupContext);
  if (!group) throw new Error("Kein Gruppen-Kontext verfügbar.");
  return group;
}

export function useOptionalGroup() {
  return useContext(GroupContext);
}

const scopedApiRoots = [
  "/api/dashboard",
  "/api/fairness",
  "/api/games",
  "/api/persons",
  "/api/sessions",
  "/api/clips",
  "/api/activities",
  "/api/settings",
  "/api/critical-actions",
  "/api/invites",
  "/api/leave",
];

export function resolveGroupApi(
  url: string,
  group?: ActiveGroup | null,
) {
  const groupId =
    group?.id ||
    (typeof document !== "undefined"
      ? document.querySelector<HTMLElement>("[data-clipfair-group-id]")?.dataset
          .clipfairGroupId
      : undefined);
  if (!groupId || !scopedApiRoots.some((root) => url.startsWith(root))) {
    return url;
  }
  const memberPath = url.startsWith("/api/persons")
    ? url.replace("/api/persons", "/members")
    : url.slice(4);
  return `/api/groups/${groupId}${memberPath}`;
}

export function groupHref(href: string, group: ActiveGroup | null) {
  if (!group || !href.startsWith("/")) return href;
  if (
    href.startsWith("/groups") ||
    href.startsWith("/account") ||
    href.startsWith("/login") ||
    href.startsWith("/register") ||
    href.startsWith("/invite") ||
    href.startsWith("/api")
  ) {
    return href;
  }
  const translated = href.startsWith("/people")
    ? href.replace("/people", "/members")
    : href;
  return translated === "/"
    ? `/g/${group.slug}`
    : `/g/${group.slug}${translated}`;
}
