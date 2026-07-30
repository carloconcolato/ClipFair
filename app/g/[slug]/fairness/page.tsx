"use client";

import { AlertTriangle, RefreshCcw, Scale, ShieldCheck } from "lucide-react";
import Link from "@/components/group-link";
import {
  Avatar,
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  PageHeader,
  SessionCard,
} from "@/components/ui";
import { useApi } from "@/lib/client";
import type { Clip, Person, SessionView } from "@/lib/types";

type FairnessData = {
  people: Person[];
  replacements: Clip[];
  missingRecordings: SessionView[];
  incompletePublications: SessionView[];
  unfairSessions: SessionView[];
};

export default function FairnessPage() {
  const { data, loading, error, reload } =
    useApi<FairnessData>("/api/fairness");

  if (loading) return <LoadingState label="Fairness wird berechnet …" />;
  if (error || !data) return <ErrorState message={error} retry={reload} />;

  return (
    <>
      <PageHeader
        eyebrow="Nachvollziehbare Verteilung"
        title="Fairness"
        description="Keine globale Rangliste: Der faire Anspruch entsteht pro Person ausschließlich aus den Sessions, an denen sie tatsächlich teilgenommen hat."
      />

      <section className="card hero-card">
        <span className="chip">Fairness pro Session</span>
        <h2>Gleicher Anspruch bei gleicher Teilnahme.</h2>
        <p>
          Jede Runde reserviert jeder teilnehmenden Person exakt einen aktiven
          Clip. Verworfene Clips werden dokumentiert, aber erst ihr Ersatz zählt
          wieder zum Anspruch.
        </p>
      </section>

      {data.unfairSessions.length ? (
        <div className="section">
          <Notice tone="warning">
            <strong>{data.unfairSessions.length} Session(s)</strong> besitzen eine
            unvollständige oder abweichende aktive Zuteilung. Öffne sie zur Prüfung.
          </Notice>
        </div>
      ) : (
        <div className="section">
          <Notice tone="success">
            <ShieldCheck size={16} /> Alle aktiven Session-Zuteilungen sind gleichmäßig.
          </Notice>
        </div>
      )}

      <section className="section">
        <div className="section-header">
          <div>
            <h2>Anspruch je Person</h2>
            <p>Absolutwerte im Kontext der tatsächlichen Teilnahmen</p>
          </div>
        </div>
        {data.people.length ? (
          <div className="people-grid">
            {data.people.map((person) => (
              <Link href={`/people/${person.id}`} className="card person-card" key={person.id}>
                <div className="person-row">
                  <Avatar person={person} />
                  <div>
                    <h3>{person.name}</h3>
                    <p>
                      {person.statistics?.sessions || 0} Teilnahmen ·{" "}
                      {person.active ? "Aktiv" : "Inaktiv"}
                    </p>
                  </div>
                </div>
                <div className="mini-stats">
                  <div className="mini-stat">
                    <strong>{person.statistics?.entitlements || 0}</strong>
                    <span>Anspruch</span>
                  </div>
                  <div className="mini-stat">
                    <strong>{person.statistics?.missingRecordings || 0}</strong>
                    <span>Fehlt</span>
                  </div>
                  <div className="mini-stat">
                    <strong>{person.statistics?.published || 0}</strong>
                    <span>Gepostet</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Scale size={26} />}
            title="Noch keine Personen"
            text="Sobald Personen und Sessions existieren, wird der Anspruch hier erklärt."
          />
        )}
      </section>

      <div className="detail-grid two section">
        <section>
          <div className="section-header">
            <div>
              <h2>Offene Ersatzclips</h2>
              <p>Verworfen, aber noch nicht neu aufgenommen</p>
            </div>
            <RefreshCcw size={19} className="subtle" />
          </div>
          {data.replacements.length ? (
            <div className="compact-list">
              {data.replacements.map((clip) => (
                <Link
                  href={`/sessions/${clip.sessionId}`}
                  className="compact-item"
                  key={clip.id}
                >
                  <div>
                    <h3>{clip.person?.name}: Ersatz für Clip #{clip.replacementFor?.sequence}</h3>
                    <p>{clip.session?.title} · Runde {clip.round}</p>
                  </div>
                  <span className="status-badge status-ready">Ersatz offen</span>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Keine offenen Ersatzclips"
              text="Alle aktiven Clip-Plätze sind regulär oder bereits ersetzt."
            />
          )}
        </section>

        <section>
          <div className="section-header">
            <div>
              <h2>Fehlende Aufnahmen</h2>
              <p>Sessions mit geplantem Aufnahmebedarf</p>
            </div>
            <AlertTriangle size={19} className="subtle" />
          </div>
          {data.missingRecordings.length ? (
            <div className="session-grid">
              {data.missingRecordings.slice(0, 6).map((session) => (
                <SessionCard key={session.id} session={session} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="Alles aufgenommen"
              text="Aktuell besitzt keine aktive Session fehlende Aufnahmen."
            />
          )}
        </section>
      </div>

      <section className="section">
        <div className="section-header">
          <div>
            <h2>Unvollständige Veröffentlichungen</h2>
            <p>Verwendbare Clips, die noch nicht vollständig gepostet wurden</p>
          </div>
        </div>
        {data.incompletePublications.length ? (
          <div className="session-grid">
            {data.incompletePublications.map((session) => (
              <SessionCard key={session.id} session={session} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Keine offene Veröffentlichung"
            text="Sobald verwendbare Clips entstehen, wird ihr Posting-Fortschritt hier sichtbar."
          />
        )}
      </section>
    </>
  );
}
