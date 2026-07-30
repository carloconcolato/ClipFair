"use client";

import { Archive, Plus, Search, Trash2 } from "lucide-react";
import Link from "@/components/group-link";
import { useMemo, useState } from "react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  PageHeader,
  SessionCard,
} from "@/components/ui";
import { requestJson, useApi } from "@/lib/client";
import type { SessionView } from "@/lib/types";

export default function SessionsPage() {
  const { data, loading, error, reload } =
    useApi<SessionView[]>("/api/sessions");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [game, setGame] = useState("");
  const [month, setMonth] = useState("");
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const games = useMemo(
    () =>
      Array.from(
        new Map(
          (data || []).map((session) => [session.game.id, session.game]),
        ).values(),
      ),
    [data],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("de");
    return (data || []).filter((session) => {
      const matchesText =
        !needle ||
        session.title.toLocaleLowerCase("de").includes(needle) ||
        session.game.name.toLocaleLowerCase("de").includes(needle);
      const matchesMonth = !month || session.date.slice(0, 7) === month;
      return (
        matchesText &&
        (!status || session.status === status) &&
        (!game || session.gameId === game) &&
        matchesMonth
      );
    });
  }, [data, game, month, query, status]);

  const openSessions = filtered.filter(
    (session) => !["ENDED", "ARCHIVED"].includes(session.status),
  );
  const pastSessions = filtered.filter((session) => session.status === "ENDED");
  const archivedSessions = filtered.filter(
    (session) => session.status === "ARCHIVED",
  );

  async function restore(session: SessionView) {
    setActionError("");
    setActionMessage("");
    try {
      await requestJson("/api/critical-actions", {
        method: "POST",
        body: JSON.stringify({
          type: "RESTORE_SESSION",
          targetId: session.id,
        }),
      });
      setActionMessage(
        "Das Zurückholen wurde als Gemeinschaftsaktion beantragt.",
      );
      await reload();
    } catch (caught) {
      setActionError(
        caught instanceof Error ? caught.message : "Aktion fehlgeschlagen.",
      );
    }
  }

  async function remove(session: SessionView) {
    if (
      !window.confirm(
        `Gemeinschaftsanfrage zum dauerhaften Löschen von „${session.title}“ erstellen?`,
      )
    ) {
      return;
    }
    setActionError("");
    setActionMessage("");
    try {
      await requestJson(`/api/sessions/${session.id}`, { method: "DELETE" });
      setActionMessage("Die Löschung wurde als Gemeinschaftsaktion beantragt.");
      await reload();
    } catch (caught) {
      setActionError(
        caught instanceof Error ? caught.message : "Löschen fehlgeschlagen.",
      );
    }
  }

  function renderSessions(sessions: SessionView[], archived = false) {
    return (
      <div className="session-grid">
        {sessions.map((session) => (
          <div className="session-list-item" key={session.id}>
            <SessionCard session={session} />
            <div className="session-list-actions">
              {archived && (
                <button
                  className="button ghost small"
                  onClick={() => void restore(session)}
                >
                  Zurückholen beantragen
                </button>
              )}
              <button
                className="button danger small"
                onClick={() => void remove(session)}
              >
                <Trash2 size={15} /> Löschung beantragen
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Planung"
        title="Sessions"
        description="Offene Aufnahmepläne, beendete Sessions und das langfristige Archiv."
        action={
          <Link href="/sessions/new" className="button">
            <Plus size={18} /> Neue Session
          </Link>
        }
      />

      <div className="filter-bar sessions-filter-bar">
        <label className="search-field">
          <Search size={17} aria-hidden="true" />
          <input
            aria-label="Sessions durchsuchen"
            placeholder="Titel oder Spiel suchen"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Status</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">Alle Status</option>
            <option value="DRAFT">Entwurf</option>
            <option value="ACTIVE">Aktiv</option>
            <option value="RECORDING_COMPLETE">Aufnahme abgeschlossen</option>
            <option value="PUBLICATION_COMPLETE">
              Veröffentlichung abgeschlossen
            </option>
            <option value="ENDED">Beendet</option>
            <option value="ARCHIVED">Archiviert</option>
          </select>
        </label>
        <label className="field">
          <span>Spiel</span>
          <select
            value={game}
            onChange={(event) => setGame(event.target.value)}
          >
            <option value="">Alle Spiele</option>
            {games.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Monat</span>
          <input
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          />
        </label>
      </div>

      {(actionMessage || actionError) && (
        <div className="feedback-stack">
          {actionMessage && <Notice tone="success">{actionMessage}</Notice>}
          {actionError && <Notice tone="warning">{actionError}</Notice>}
        </div>
      )}

      {loading ? (
        <LoadingState label="Sessions werden geladen …" />
      ) : error ? (
        <ErrorState message={error} retry={reload} />
      ) : filtered.length ? (
        <div className="session-collections">
          {openSessions.length > 0 && (
            <section className="session-collection">
              <div className="collection-heading">
                <div>
                  <h2>Offene Sessions</h2>
                  <p>
                    Entwürfe und gestartete Sessions bleiben gespeichert und
                    können später fortgesetzt werden.
                  </p>
                </div>
                <span className="chip">{openSessions.length}</span>
              </div>
              {renderSessions(openSessions)}
            </section>
          )}

          {pastSessions.length > 0 && (
            <section className="session-collection">
              <div className="collection-heading">
                <div>
                  <h2>Vergangene Sessions</h2>
                  <p>
                    Beendete Sessions sind schreibgeschützt und werden nach 30
                    Tagen automatisch archiviert.
                  </p>
                </div>
                <span className="chip">{pastSessions.length}</span>
              </div>
              {renderSessions(pastSessions)}
            </section>
          )}

          {archivedSessions.length > 0 && (
            <details
              className="archive-vault"
              open={archiveOpen || status === "ARCHIVED"}
              onToggle={(event) =>
                setArchiveOpen(event.currentTarget.open)
              }
            >
              <summary>
                <span>
                  <Archive size={17} /> Archivierte Sessions
                </span>
                <span className="chip">{archivedSessions.length}</span>
              </summary>
              <p>
                Langfristig abgelegte Sessions bleiben vollständig einsehbar,
                aber schreibgeschützt.
              </p>
              {renderSessions(archivedSessions, true)}
            </details>
          )}
        </div>
      ) : (
        <EmptyState
          title={data?.length ? "Keine passenden Sessions" : "Noch keine Session"}
          text={
            data?.length
              ? "Passe Suche oder Filter an."
              : "Erstelle deinen ersten fair verteilten Aufnahmeplan."
          }
          action={
            !data?.length && (
              <Link href="/sessions/new" className="button">
                <Plus size={18} /> Session erstellen
              </Link>
            )
          }
        />
      )}
    </>
  );
}
