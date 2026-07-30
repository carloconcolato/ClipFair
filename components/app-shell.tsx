"use client";

import {
  Activity,
  CalendarDays,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Plus,
  Scale,
  Settings,
  UserRound,
  Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import GroupLink from "@/components/group-link";
import { useGroup } from "@/components/group-context";
import { authClient } from "@/lib/auth-client";

const navigation = [
  { href: "/", label: "Übersicht", short: "Home", icon: LayoutDashboard },
  {
    href: "/sessions",
    label: "Sessions",
    short: "Sessions",
    icon: CalendarDays,
  },
  {
    href: "/sessions/new",
    label: "Neue Session",
    short: "Neu",
    icon: Plus,
    primary: true,
  },
  { href: "/members", label: "Mitglieder", short: "Team", icon: Users },
  { href: "/games", label: "Spiele", short: "Spiele", icon: Gamepad2 },
  { href: "/fairness", label: "Fairness", short: "Fair", icon: Scale },
  { href: "/activities", label: "Aktivitäten", short: "Log", icon: Activity },
  {
    href: "/settings",
    label: "Gruppeneinstellungen",
    short: "Gruppe",
    icon: Settings,
  },
];

export function AppShell({
  children,
  group,
  user,
}: {
  children: ReactNode;
  group: { name: string; slug: string; imageUrl: string | null };
  user: { name: string };
}) {
  const pathname = usePathname();
  const router = useRouter();
  const activeGroup = useGroup();
  const base = `/g/${activeGroup.slug}`;

  const active = (href: string) => {
    const resolved = href === "/" ? base : `${base}${href}`;
    return href === "/" ? pathname === resolved : pathname.startsWith(resolved);
  };

  async function logout() {
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="app-frame">
      <aside className="sidebar" aria-label="Hauptnavigation">
        <GroupLink href="/" className="brand" aria-label="ClipFair Startseite">
          <Image
            className="brand-wordmark"
            src="/clipfair-logo.png"
            width={1404}
            height={402}
            alt="ClipFair"
            priority
          />
        </GroupLink>

        <Link href="/groups" className="group-switcher">
          <span
            className="group-avatar"
            style={group.imageUrl ? undefined : { background: "#22d3ee" }}
          >
            {group.imageUrl ? (
              // Group images are user-provided remote URLs.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={group.imageUrl} alt="" />
            ) : (
              group.name.slice(0, 1).toUpperCase()
            )}
          </span>
          <span>
            <small>Aktuelle Gruppe</small>
            <strong>{group.name}</strong>
          </span>
          <span aria-hidden="true">⌄</span>
        </Link>

        <nav className="side-nav">
          {navigation.map(({ href, label, icon: Icon, primary }) => (
            <GroupLink
              key={href}
              href={href}
              className={`nav-link ${active(href) ? "active" : ""} ${primary ? "nav-primary" : ""}`}
            >
              <Icon size={19} strokeWidth={2} aria-hidden="true" />
              <span>{label}</span>
            </GroupLink>
          ))}
        </nav>

        <div className="sidebar-note">
          <Scale size={18} aria-hidden="true" />
          <p>Fair ist, wer pro Teilnahme den gleichen Clip-Anspruch erhält.</p>
        </div>
        <div className="sidebar-account">
          <Link href="/account" className="sidebar-account-link">
            <UserRound size={17} />
            <span>
              <strong>Account &amp; TikTok</strong>
              <small>{user.name}</small>
            </span>
          </Link>
          <button type="button" onClick={() => void logout()}>
            <LogOut size={16} /> Abmelden
          </button>
        </div>
      </aside>

      <div className="mobile-topbar">
        <Link href="/groups" className="brand" aria-label="Gruppe wechseln">
          <Image
            className="brand-symbol"
            src="/clipfair-mark.png"
            width={400}
            height={400}
            alt=""
            priority
          />
          <span>
            <strong>{group.name}</strong>
            <small>Gruppe wechseln</small>
          </span>
        </Link>
        <div className="mobile-topbar-actions">
          <Link
            href="/account"
            className="icon-button"
            aria-label="Account und TikTok bearbeiten"
          >
            <UserRound size={19} />
          </Link>
          <GroupLink
            href="/sessions/new"
            className="icon-button primary"
            aria-label="Neue Session"
          >
            <Plus size={20} />
          </GroupLink>
        </div>
      </div>

      <main className="app-content">{children}</main>

      <nav className="bottom-nav" aria-label="Mobile Hauptnavigation">
        {navigation
          .filter(({ href }) =>
            ["/", "/sessions/new", "/members", "/games", "/settings"].includes(
              href,
            ),
          )
          .map(({ href, short, icon: Icon, primary }) => (
            <GroupLink
              key={href}
              href={href}
              className={`${active(href) ? "active" : ""} ${primary ? "bottom-primary" : ""}`}
            >
              <Icon size={primary ? 22 : 20} aria-hidden="true" />
              <span>{short}</span>
            </GroupLink>
          ))}
      </nav>
    </div>
  );
}
