"use client";

import { CalendarDays, Mail, Search, UserCheck, UserMinus } from "lucide-react";
import Link from "@/components/group-link";
import { useMemo, useState } from "react";
import {
  Avatar,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  formatDate,
} from "@/components/ui";
import { useApi } from "@/lib/client";

type Member = {
  id: string;
  userId: string | null;
  displayName: string;
  email: string | null;
  tiktokUsername: string | null;
  color: string;
  avatarUrl: string | null;
  status: "ACTIVE" | "LEFT" | "REMOVED";
  joinedAt: string;
  leftAt: string | null;
};

export default function MembersPage() {
  const { data, loading, error, reload } = useApi<Member[]>("/api/persons");
  const [query, setQuery] = useState("");
  const [showHistorical, setShowHistorical] = useState(false);
  const members = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("de");
    return (data || []).filter(
      (member) =>
        (showHistorical || member.status === "ACTIVE") &&
        (!needle ||
          member.displayName.toLocaleLowerCase("de").includes(needle) ||
          member.email?.toLocaleLowerCase("de").includes(needle) ||
          member.tiktokUsername?.toLocaleLowerCase("de").includes(needle)),
    );
  }, [data, query, showHistorical]);

  return (
    <>
      <PageHeader
        eyebrow="Gruppe"
        title="Mitglieder"
        description="Echte ClipFair-Konten in dieser Gruppe. Neue Mitglieder kommen per Code oder Einladungslink hinzu."
      />

      <div className="filter-bar members-filter">
        <label className="search-field">
          <Search size={17} />
          <input
            aria-label="Mitglieder durchsuchen"
            placeholder="Name, E-Mail oder TikTok"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={showHistorical}
            onChange={(event) => setShowHistorical(event.target.checked)}
          />
          <span>Ausgetretene anzeigen</span>
        </label>
      </div>

      {loading ? (
        <LoadingState label="Mitglieder werden geladen …" />
      ) : error ? (
        <ErrorState message={error} retry={reload} />
      ) : members.length ? (
        <div className="member-grid">
          {members.map((member) => (
            <Link href={`/people/${member.id}`} className="card member-card" key={member.id}>
              <Avatar person={{ name: member.displayName, color: member.color, avatarUrl: member.avatarUrl }} />
              <div>
                <div className="member-title">
                  <h2>{member.displayName}</h2>
                  <span className={`status-pill ${member.status === "ACTIVE" ? "success" : ""}`}>
                    {member.status === "ACTIVE" ? (
                      <><UserCheck size={13} /> Aktiv</>
                    ) : (
                      <><UserMinus size={13} /> Historisch</>
                    )}
                  </span>
                </div>
                {member.email && <p><Mail size={14} /> {member.email}</p>}
                <p>
                  <CalendarDays size={14} /> Beigetreten am {formatDate(member.joinedAt)}
                </p>
                {member.tiktokUsername && <small>@{member.tiktokUsername.replace(/^@/, "")}</small>}
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Keine passenden Mitglieder"
          text="Passe die Suche an oder teile in den Gruppeneinstellungen einen Einladungslink."
        />
      )}
    </>
  );
}
