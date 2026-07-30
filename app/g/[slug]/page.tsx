"use client";

import {
  AlertTriangle,
  CalendarClock,
  CircleCheckBig,
  Clapperboard,
  Plus,
  Radio,
  Sparkles,
} from "lucide-react";
import Link from "@/components/group-link";
import {
  EmptyState,
  ErrorState,
  formatDate,
  LoadingState,
  PageHeader,
  SessionCard,
  StatusBadge,
} from "@/components/ui";
import { useApi } from "@/lib/client";
import type { DashboardData } from "@/lib/types";

export default function DashboardPage() {
  const { data, loading, error, reload } =
    useApi<DashboardData>("/api/dashboard");

  if (loading) return <LoadingState label="Dashboard wird vorbereitet …" />;
  if (error || !data) return <ErrorState message={error} retry={reload} />;

  return (
    <>
      <PageHeader
        eyebrow="Dashboard"
        title="Bereit für die nächste Runde?"
        description="Plane Aufnahmen, behalte offene Clips im Blick und verteile jede Session nachvollziehbar fair."
        action={
          <Link href="/sessions/new" className="button">
            <Plus size={18} /> Neue Session
          </Link>
        }
      />

      <div className="dashboard-layout">
        <div>
          {data.sessions.length === 0 ? (
            <section className="card hero-card">
              <span className="chip">Dein fairer Aufnahmeplan</span>
              <h2>Aus Mitspielenden werden fair verteilte Clips.</h2>
              <p>
                Wähle ein Spiel, lade dein Team ein und ClipFair erzeugt pro
                Runde genau einen festen Clip-Platz für jede Person.
              </p>
              <Link href="/sessions/new" className="button">
                <Sparkles size={18} /> Erste Session planen
              </Link>
            </section>
          ) : (
            <>
              <section className="metric-grid" aria-label="Kennzahlen">
                <div className="card metric-card">
                  <Radio size={20} />
                  <strong>{data.metrics.activeSessions}</strong>
                  <span>Aktive Sessions</span>
                </div>
                <div className="card metric-card warning">
                  <Clapperboard size={20} />
                  <strong>{data.metrics.openRecordings}</strong>
                  <span>Offene Aufnahmen</span>
                </div>
                <div className="card metric-card magenta">
                  <CircleCheckBig size={20} />
                  <strong>{data.metrics.readyToPost}</strong>
                  <span>Bereit zum Posten</span>
                </div>
                <div className="card metric-card warning">
                  <AlertTriangle size={20} />
                  <strong>{data.metrics.problems}</strong>
                  <span>Sessions mit Bedarf</span>
                </div>
              </section>

              <section className="section">
                <div className="section-header">
                  <div>
                    <h2>Aktive Sessions</h2>
                    <p>Deine jüngsten Aufnahmepläne</p>
                  </div>
                  <Link href="/sessions" className="section-link">
                    Alle ansehen
                  </Link>
                </div>
                <div className="session-grid">
                  {data.sessions.slice(0, 4).map((session) => (
                    <SessionCard key={session.id} session={session} />
                  ))}
                </div>
              </section>
            </>
          )}
        </div>

        <aside className="dashboard-side">
          <section className="card card-pad">
            <div className="section-header">
              <div>
                <h2>Nächster Post</h2>
                <p>Geplante Veröffentlichung</p>
              </div>
              <CalendarClock size={20} className="subtle" />
            </div>
            {data.nextPublish ? (
              <Link
                href={`/sessions/${data.nextPublish.sessionId}`}
                className="compact-item"
              >
                <div>
                  <h3>
                    {data.nextPublish.title ||
                      `Clip #${data.nextPublish.sequence}`}
                  </h3>
                  <p>
                    {data.nextPublish.person?.name} ·{" "}
                    {data.nextPublish.plannedPublishAt &&
                      formatDate(data.nextPublish.plannedPublishAt, true)}
                  </p>
                </div>
                <StatusBadge status={data.nextPublish.status} />
              </Link>
            ) : (
              <EmptyState
                title="Noch nichts terminiert"
                text="Lege in einem Clip-Detail ein Veröffentlichungsdatum fest."
              />
            )}
          </section>

          <section className="section">
            <div className="section-header">
              <div>
                <h2>Bereit zum Posten</h2>
                <p>Diese Clips warten auf ihren Link</p>
              </div>
            </div>
            {data.readyClips.length ? (
              <div className="compact-list">
                {data.readyClips.map((clip) => (
                  <Link
                    key={clip.id}
                    href={`/sessions/${clip.sessionId}`}
                    className="compact-item"
                  >
                    <div>
                      <h3>{clip.title || `Clip #${clip.sequence}`}</h3>
                      <p>
                        {clip.person?.name} · {clip.session?.title}
                      </p>
                    </div>
                    <StatusBadge status={clip.status} />
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                title="Die Posting-Liste ist leer"
                text="Clips mit dem Status „Bereit zum Posten“ erscheinen hier."
              />
            )}
          </section>

          <section className="section">
            <div className="section-header">
              <div>
                <h2>Zuletzt veröffentlicht</h2>
                <p>Die jüngsten fertigen Clips</p>
              </div>
            </div>
            {data.recentPublished.length ? (
              <div className="compact-list">
                {data.recentPublished.map((clip) => (
                  <div key={clip.id} className="compact-item">
                    <div>
                      <h3>{clip.title || `Clip #${clip.sequence}`}</h3>
                      <p>
                        {clip.person?.name}
                        {clip.publishedAt &&
                          ` · ${formatDate(clip.publishedAt)}`}
                      </p>
                    </div>
                    {clip.tiktokUrl && (
                      <a
                        className="section-link"
                        href={clip.tiktokUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Öffnen
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="Noch kein Clip veröffentlicht"
                text="Veröffentlichte Clips werden mit Datum und Link aufgelistet."
              />
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
