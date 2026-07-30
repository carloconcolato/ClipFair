"use client";

import { ArrowLeft, CalendarDays, CircleCheckBig, Clapperboard, Send } from "lucide-react";
import Link from "@/components/group-link";
import {
  Avatar,
  ErrorState,
  LoadingState,
  PageHeader,
  ProgressBar,
  StatusBadge,
  formatDate,
} from "@/components/ui";
import { useApi } from "@/lib/client";
import type { Person } from "@/lib/types";

export function PersonDetailClient({ id }: { id: string }) {
  const { data: member, loading, error, reload } = useApi<Person>(`/api/persons/${id}`);
  if (loading) return <LoadingState label="Mitglied wird geladen …" />;
  if (error || !member) return <ErrorState message={error} retry={reload} />;
  const stats = member.statistics;
  return (
    <>
      <Link href="/people" className="back-link"><ArrowLeft size={16} /> Mitglieder</Link>
      <PageHeader
        eyebrow={member.active ? "Aktives Mitglied" : "Historisches Mitglied"}
        title={member.name}
        description={
          member.tiktokUsername
            ? `@${member.tiktokUsername.replace(/^@/, "")}`
            : "Noch kein TikTok-Benutzername hinterlegt."
        }
      />
      <div className="detail-grid">
        <section className="card card-pad member-profile">
          <Avatar person={member} />
          <div>
            <h2>{member.name}</h2>
            <p>Die Profildaten kann nur dieses Mitglied in den Account-Einstellungen ändern.</p>
          </div>
        </section>
        {stats && (
          <section className="card card-pad">
            <h2>Teilnahmebezogene Fairness</h2>
            <div className="metric-grid compact">
              <div className="metric-card"><CalendarDays /><strong>{stats.sessions}</strong><span>Teilnahmen</span></div>
              <div className="metric-card"><Clapperboard /><strong>{stats.entitlements}</strong><span>Clip-Anspruch</span></div>
              <div className="metric-card"><CircleCheckBig /><strong>{stats.usableRecorded}</strong><span>Aufgenommen</span></div>
              <div className="metric-card"><Send /><strong>{stats.published}</strong><span>Veröffentlicht</span></div>
            </div>
            <ProgressBar
              label={`${stats.published} von ${stats.entitlements} veröffentlicht`}
              progress={{
                complete:
                  stats.entitlements > 0 &&
                  stats.published === stats.entitlements,
                current: stats.published,
                total: stats.entitlements,
              }}
            />
          </section>
        )}
      </div>
      {member.clips?.length ? (
        <section className="section">
          <div className="section-header"><div><h2>Historische Clips</h2><p>Nur innerhalb dieser Gruppe</p></div></div>
          <div className="compact-list">
            {member.clips.map((clip) => (
              <Link href={`/sessions/${clip.sessionId}`} className="compact-item" key={clip.id}>
                <div>
                  <h3>{clip.title || `Clip #${clip.sequence}`}</h3>
                  <p>{clip.session?.title} · {formatDate(clip.createdAt)}</p>
                </div>
                <StatusBadge status={clip.status} />
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
