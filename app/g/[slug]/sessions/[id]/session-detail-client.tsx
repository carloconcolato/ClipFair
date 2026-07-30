"use client";

import {
  Archive,
  ArrowLeft,
  ArrowRightLeft,
  CalendarDays,
  CheckCircle2,
  Eye,
  ExternalLink,
  Gamepad2,
  Info,
  Minus,
  Pencil,
  Plus,
  RefreshCcw,
  Shuffle,
  TriangleAlert,
  Users,
  Video,
} from "lucide-react";
import Link from "@/components/group-link";
import { FormEvent, useMemo, useState } from "react";
import {
  Avatar,
  clipStatusLabels,
  ErrorState,
  formatDate,
  LoadingState,
  Modal,
  Notice,
  PageHeader,
  SessionProgress,
  StatusBadge,
} from "@/components/ui";
import { requestJson, useApi } from "@/lib/client";
import type { Clip, ClipStatus, Person, SessionView } from "@/lib/types";

const statusOptions = Object.entries(clipStatusLabels) as [ClipStatus, string][];

export function SessionDetailClient({ id }: { id: string }) {
  const sessionApi = useApi<SessionView>(`/api/sessions/${id}`);
  const peopleApi = useApi<Person[]>("/api/persons");
  const [view, setView] = useState<"rounds" | "people">("rounds");
  const [editingClip, setEditingClip] = useState<Clip | null>(null);
  const [swapOpen, setSwapOpen] = useState(false);
  const [sessionEditOpen, setSessionEditOpen] = useState(false);
  const [startArmed, setStartArmed] = useState(false);
  const [finishArmed, setFinishArmed] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState("");

  const session = sessionApi.data;
  const activeClips = useMemo(
    () => session?.clips.filter((clip) => clip.status !== "DISCARDED") || [],
    [session],
  );
  const discarded = useMemo(
    () => session?.clips.filter((clip) => clip.status === "DISCARDED") || [],
    [session],
  );

  async function sessionAction(
    key: string,
    url: string,
    options: RequestInit,
  ) {
    setBusy(key);
    setActionMessage("");
    setActionError("");
    try {
      const updated = await requestJson<SessionView>(url, options);
      sessionApi.setData(updated);
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Aktion fehlgeschlagen.");
    } finally {
      setBusy("");
    }
  }

  async function changeStatus(clip: Clip, status: ClipStatus) {
    if (!clip.canEdit) return;
    let discardReason: string | undefined;
    if (status === "DISCARDED") {
      const response = window.prompt("Optionaler Grund für das Verwerfen:", "");
      if (response === null) return;
      discardReason = response;
    }
    setBusy(clip.id);
    setActionError("");
    try {
      await requestJson(`/api/clips/${clip.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, discardReason }),
      });
      await sessionApi.reload();
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Status konnte nicht geändert werden.");
    } finally {
      setBusy("");
    }
  }

  if (sessionApi.loading) return <LoadingState label="Session wird geladen …" />;
  if (sessionApi.error || !session) {
    return <ErrorState message={sessionApi.error} retry={sessionApi.reload} />;
  }

  const ended = session.status === "ENDED";
  const archived = session.status === "ARCHIVED";
  const readOnly = ended || archived;

  return (
    <>
      <div className="button-row" style={{ marginBottom: 20 }}>
        <Link href="/sessions" className="button ghost small">
          <ArrowLeft size={16} /> Sessions
        </Link>
      </div>
      <PageHeader
        eyebrow={`${formatDate(session.date)} · ${session.game.name}`}
        title={session.title}
        description={
          session.notes ||
          `${session.participants.length} Personen, ${session.rounds} ${
            session.rounds === 1 ? "Runde" : "Runden"
          } und ${activeClips.length} aktive Clip-Plätze.`
        }
        action={<StatusBadge status={session.status} />}
      />

      {(actionMessage || actionError || readOnly || session.actions.structureLocked) && (
        <div className="feedback-stack">
          {actionMessage && <Notice tone="success">{actionMessage}</Notice>}
          {actionError && <Notice tone="warning">{actionError}</Notice>}
          {archived && (
            <Notice tone="warning">
              Diese Session ist archiviert, vollständig einsehbar und
              schreibgeschützt.
            </Notice>
          )}
          {ended && (
            <Notice tone="success">
              <CheckCircle2 size={16} /> Beendet am{" "}
              {session.endedAt && formatDate(session.endedAt, true)}. Diese
              Session ist nur noch einsehbar und wird am{" "}
              {session.autoArchiveAt && formatDate(session.autoArchiveAt)}{" "}
              automatisch archiviert.
            </Notice>
          )}
          {!readOnly && (
            <Notice>
              <CheckCircle2 size={16} /> Dein Zwischenstand wird direkt
              gespeichert. Du kannst die Session oder die App verlassen und
              später hier weiterarbeiten.
            </Notice>
          )}
          {session.actions.structureLocked && !readOnly && (
            <Notice tone="success">
              <CheckCircle2 size={16} /> Aufnahme gestartet: Teilnehmende,
              Rundenzahl, Spiel und Clip-Zuteilungen sind verbindlich gesperrt.
              Jedes Mitglied bearbeitet weiterhin nur die eigenen Clips.
            </Notice>
          )}
        </div>
      )}
      {session.actions.canStart && (
        <section className="card start-session-banner">
          <div>
            <Video size={22} />
            <div>
              <h2>Vorbereitung abschließen</h2>
              <p>
                Prüfe Verteilung und Teilnehmende. Nach dem Start ist die
                Struktur nur noch per Gemeinschaftsfreigabe änderbar.
              </p>
            </div>
          </div>
          <div className="button-row">
            {startArmed && (
              <button
                className="button ghost"
                disabled={Boolean(busy)}
                onClick={() => setStartArmed(false)}
              >
                Abbrechen
              </button>
            )}
            <button
              className="button"
              disabled={Boolean(busy)}
              onClick={() => {
                if (!startArmed) {
                  setStartArmed(true);
                  return;
                }
                setStartArmed(false);
                void sessionAction(
                  "start",
                  `/api/sessions/${session.id}/start`,
                  { method: "POST" },
                );
              }}
            >
              <Video size={17} />{" "}
              {startArmed ? "Start verbindlich bestätigen" : "Aufnahme starten"}
            </button>
          </div>
        </section>
      )}

      <div
        className={`fairness-banner ${session.progress.fairness.fair ? "" : "problem"}`}
      >
        {session.progress.fairness.fair ? (
          <CheckCircle2 size={23} />
        ) : (
          <TriangleAlert size={23} />
        )}
        <div>
          <h3>
            {session.progress.fairness.fair
              ? "Zuteilung ist fair"
              : "Zuteilung benötigt Aufmerksamkeit"}
          </h3>
          <p>
            Jede Person besitzt{" "}
            {session.progress.fairness.expectedPerPerson} aktive{" "}
            {session.progress.fairness.expectedPerPerson === 1
              ? "Clip-Zuteilung"
              : "Clip-Zuteilungen"}
            . Verworfene Clips zählen nicht; ihr Ersatz zählt automatisch.
          </p>
        </div>
      </div>

      <section className="card detail-card section">
        <SessionProgress session={session} />
      </section>

      <div className="detail-grid sidebar-layout section">
        <div>
          <div className="section-header clip-plan-header">
            <div>
              <h2>Clip-Plan</h2>
              <p>
                {readOnly
                  ? "Schreibgeschützter Stand dieser Session"
                  : "Status direkt während der Aufnahme aktualisieren"}
              </p>
            </div>
            <div className="tabs">
              <button
                className={`tab ${view === "rounds" ? "active" : ""}`}
                onClick={() => setView("rounds")}
              >
                Nach Runden
              </button>
              <button
                className={`tab ${view === "people" ? "active" : ""}`}
                onClick={() => setView("people")}
              >
                Nach Personen
              </button>
            </div>
          </div>

          <div className="toolbar">
            <button
              className="button secondary small"
              disabled={!session.actions.canAddRound || Boolean(busy)}
              onClick={() =>
                void sessionAction(
                  "add-round",
                  `/api/sessions/${session.id}/rounds`,
                  { method: "POST" },
                )
              }
            >
              <Plus size={15} /> Runde hinzufügen
            </button>
            <button
              className="button secondary small"
              disabled={!session.actions.canRemoveRound || Boolean(busy)}
              title={
                session.actions.canRemoveRound
                  ? ""
                  : "Nur möglich, wenn die letzte Runde vollständig geplant ist."
              }
              onClick={() => {
                if (window.confirm("Letzte vollständig geplante Runde entfernen?")) {
                  void sessionAction(
                    "remove-round",
                    `/api/sessions/${session.id}/rounds`,
                    { method: "DELETE" },
                  );
                }
              }}
            >
              <Minus size={15} /> Letzte Runde entfernen
            </button>
            <button
              className="button secondary small"
              disabled={!session.actions.canReroll || Boolean(busy)}
              title={
                session.actions.canReroll
                  ? ""
                  : "Nur möglich, solange alle Clips geplant sind."
              }
              onClick={() => {
                if (window.confirm("Die Reihenfolge aller Runden neu auslosen?")) {
                  void sessionAction(
                    "reroll",
                    `/api/sessions/${session.id}/reroll`,
                    { method: "POST" },
                  );
                }
              }}
            >
              <Shuffle size={15} /> Neu auslosen
            </button>
            <button
              className="button secondary small"
              disabled={!session.actions.canReroll || activeClips.length < 2}
              onClick={() => setSwapOpen(true)}
            >
              <ArrowRightLeft size={15} /> Zuteilungen tauschen
            </button>
          </div>

          {view === "rounds" ? (
            Array.from({ length: session.rounds }, (_, index) => index + 1).map(
              (round) => (
                <section className="round-section" key={round}>
                  <div className="round-title">
                    <h2>Runde {round}</h2>
                    <span className="chip">
                      {activeClips.filter((clip) => clip.round === round).length} Clips
                    </span>
                  </div>
                  <div className="clip-list">
                    {activeClips
                      .filter((clip) => clip.round === round)
                      .sort((a, b) => a.sequence - b.sequence)
                      .map((clip) => (
                        <ClipCard
                          key={clip.id}
                          clip={clip}
                          archived={readOnly}
                          busy={busy === clip.id}
                          onStatus={changeStatus}
                          onEdit={setEditingClip}
                        />
                      ))}
                  </div>
                </section>
              ),
            )
          ) : (
            session.participants.map(({ person }) => (
              <section className="round-section" key={person.id}>
                <div className="round-title">
                  <div className="person-row">
                    <Avatar person={person} size="sm" />
                    <h2>{person.name}</h2>
                  </div>
                  <span className="chip">
                    {activeClips.filter((clip) => clip.personId === person.id).length} Clips
                  </span>
                </div>
                <div className="clip-list">
                  {activeClips
                    .filter((clip) => clip.personId === person.id)
                    .sort((a, b) => a.round - b.round)
                    .map((clip) => (
                      <ClipCard
                        key={clip.id}
                        clip={clip}
                        archived={readOnly}
                        busy={busy === clip.id}
                        onStatus={changeStatus}
                        onEdit={setEditingClip}
                      />
                    ))}
                </div>
              </section>
            ))
          )}

          {discarded.length > 0 && (
            <details className="discarded-clips">
              <summary>{discarded.length} verworfene Clips anzeigen</summary>
              <div className="clip-list" style={{ marginTop: 12 }}>
                {discarded.map((clip) => (
                  <ClipCard
                    key={clip.id}
                    clip={clip}
                    archived
                    busy={false}
                    onStatus={changeStatus}
                    onEdit={setEditingClip}
                  />
                ))}
              </div>
            </details>
          )}
        </div>

        <aside className="sticky-side">
          <section className="card detail-card">
            <div className="section-header">
              <div>
                <h2>Session-Daten</h2>
                <p>Plan und Beteiligte</p>
              </div>
              <button
                className="icon-button"
                aria-label="Session bearbeiten"
                disabled={
                  !session.actions.canEditParticipants || peopleApi.loading
                }
                onClick={() => setSessionEditOpen(true)}
              >
                <Pencil size={16} />
              </button>
            </div>
            <div className="summary-list">
              <div className="summary-row">
                <span>
                  <CalendarDays size={14} /> Datum
                </span>
                <strong>{formatDate(session.date)}</strong>
              </div>
              <div className="summary-row">
                <span>
                  <Gamepad2 size={14} /> Spiel
                </span>
                <strong>
                  <Link href={`/games/${session.gameId}`}>{session.game.name}</Link>
                </strong>
              </div>
              <div className="summary-row">
                <span>
                  <RefreshCcw size={14} /> Runden
                </span>
                <strong>{session.rounds}</strong>
              </div>
              <div className="summary-row">
                <span>
                  <Users size={14} /> Personen
                </span>
                <strong>{session.participants.length}</strong>
              </div>
            </div>
            <div className="avatar-stack" style={{ marginTop: 16 }}>
              {session.participants.map(({ person }) => (
                <Avatar key={person.id} person={person} />
              ))}
            </div>
            {!session.actions.canEditParticipants && !readOnly && (
              <div style={{ marginTop: 14 }}>
                <Notice tone="warning">
                  Die Session-Struktur ist seit dem expliziten Aufnahmestart
                  gesperrt.
                </Notice>
              </div>
            )}
            <div className="button-row" style={{ marginTop: 16 }}>
              {session.actions.canFinish && (
                <>
                  {finishArmed && (
                    <button
                      className="button ghost small"
                      disabled={Boolean(busy)}
                      onClick={() => setFinishArmed(false)}
                    >
                      Abbrechen
                    </button>
                  )}
                  <button
                    className="button small"
                    disabled={Boolean(busy)}
                    onClick={() => {
                      if (!finishArmed) {
                        setFinishArmed(true);
                        return;
                      }
                      setFinishArmed(false);
                      void sessionAction(
                        "finish",
                        `/api/sessions/${session.id}/finish`,
                        { method: "POST" },
                      );
                    }}
                  >
                    <CheckCircle2 size={15} />
                    {finishArmed
                      ? "Beenden verbindlich bestätigen"
                      : "Session beenden"}
                  </button>
                </>
              )}
              {archived && (
                <button
                  className="button secondary small"
                  onClick={() => {
                    void requestJson("/api/critical-actions", {
                      method: "POST",
                      body: JSON.stringify({
                        type: "RESTORE_SESSION",
                        targetId: session.id,
                      }),
                    })
                      .then(() =>
                        setActionMessage(
                          "Das Zurückholen wurde als Gemeinschaftsaktion beantragt.",
                        ),
                      )
                      .catch((caught: unknown) =>
                        setActionError(
                          caught instanceof Error
                            ? caught.message
                            : "Anfrage fehlgeschlagen.",
                        ),
                      );
                  }}
                >
                  <Archive size={15} />
                  In vergangene Sessions zurückholen
                </button>
              )}
            </div>
          </section>
        </aside>
      </div>

      <ClipEditModal
        clip={editingClip}
        archived={readOnly}
        onClose={() => setEditingClip(null)}
        onSaved={async () => {
          setEditingClip(null);
          await sessionApi.reload();
        }}
      />
      <SwapModal
        open={swapOpen}
        session={session}
        clips={activeClips}
        onClose={() => setSwapOpen(false)}
        onSaved={(updated) => {
          sessionApi.setData(updated);
          setSwapOpen(false);
        }}
      />
      <SessionEditModal
        open={sessionEditOpen}
        session={session}
        people={(peopleApi.data || []).filter(
          (person) =>
            person.active ||
            session.participants.some(({ personId }) => personId === person.id),
        )}
        onClose={() => setSessionEditOpen(false)}
        onSaved={(updated) => {
          sessionApi.setData(updated);
          setSessionEditOpen(false);
        }}
      />
    </>
  );
}

function ClipCard({
  clip,
  archived,
  busy,
  onStatus,
  onEdit,
}: {
  clip: Clip;
  archived: boolean;
  busy: boolean;
  onStatus: (clip: Clip, status: ClipStatus) => Promise<void>;
  onEdit: (clip: Clip) => void;
}) {
  return (
    <article
      className={`clip-card ${clip.status === "DISCARDED" ? "discarded" : ""} ${
        clip.replacementForId ? "replacement" : ""
      }`}
    >
      <div className="clip-card-top">
        <div className="clip-owner">
          {clip.person ? <Avatar person={clip.person} size="sm" /> : <Info size={25} />}
          <div>
            <strong>{clip.person?.name || "Nicht zugewiesen"}</strong>
            <span>
              Clip #{clip.sequence} · Runde {clip.round}
              {clip.replacementFor && ` · Ersatz für #${clip.replacementFor.sequence}`}
            </span>
          </div>
        </div>
        <StatusBadge status={clip.status} />
      </div>
      {clip.title && <p className="clip-card-meta">{clip.title}</p>}
      {clip.status === "PUBLISHED" && !clip.tiktokUrl && (
        <p className="clip-warning">
          <TriangleAlert size={13} /> Veröffentlicht, aber noch ohne TikTok-Link
        </p>
      )}
      {clip.discardReason && (
        <p className="clip-card-meta">Grund: {clip.discardReason}</p>
      )}
      <div className="clip-card-actions">
        <select
          aria-label={`Status für Clip ${clip.sequence}`}
          value={clip.status}
          disabled={
            archived || !clip.canEdit || busy || clip.status === "DISCARDED"
          }
          onChange={(event) =>
            void onStatus(clip, event.target.value as ClipStatus)
          }
        >
          {statusOptions.map(([value, label]) => (
            <option value={value} key={value}>
              {label}
            </option>
          ))}
        </select>
        <button
          className="icon-button"
          aria-label={`Clip ${clip.sequence} ${clip.canEdit ? "bearbeiten" : "ansehen"}`}
          onClick={() => onEdit(clip)}
        >
          {clip.canEdit ? <Pencil size={15} /> : <Eye size={15} />}
        </button>
      </div>
      {clip.tiktokUrl && (
        <a
          className="section-link clip-external"
          href={clip.tiktokUrl}
          target="_blank"
          rel="noreferrer"
        >
          TikTok-Link öffnen <ExternalLink size={13} />
        </a>
      )}
    </article>
  );
}

function ClipEditModal({
  clip,
  archived,
  onClose,
  onSaved,
}: {
  clip: Clip | null;
  archived: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clip) return;
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await requestJson(`/api/clips/${clip.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: form.get("status"),
          title: form.get("title"),
          contentNotes: form.get("contentNotes"),
          hook: form.get("hook"),
          captionIdea: form.get("captionIdea"),
          localFilename: form.get("localFilename"),
          tiktokUrl: form.get("tiktokUrl"),
          plannedPublishAt: form.get("plannedPublishAt") || null,
          discardReason: form.get("discardReason"),
        }),
      });
      await onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Clip konnte nicht gespeichert werden.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={Boolean(clip)}
      title={clip ? `Clip #${clip.sequence} bearbeiten` : "Clip bearbeiten"}
      onClose={onClose}
    >
      {clip && (
        <form key={clip.id} onSubmit={(event) => void submit(event)}>
          <fieldset
            className="form-grid two-col clip-fieldset"
            disabled={archived || !clip.canEdit || clip.status === "DISCARDED"}
          >
            <label className="field">
              <span>Status</span>
              <select
                name="status"
                defaultValue={clip.status}
                disabled={archived || clip.status === "DISCARDED"}
              >
                {statusOptions.map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Lokaler Dateiname</span>
              <input name="localFilename" defaultValue={clip.localFilename || ""} />
            </label>
            <label className="field full">
              <span>Kurzer Titel</span>
              <input name="title" maxLength={120} defaultValue={clip.title || ""} />
            </label>
            <label className="field full">
              <span>Inhaltsnotiz</span>
              <textarea name="contentNotes" defaultValue={clip.contentNotes || ""} />
            </label>
            <label className="field full">
              <span>Hook</span>
              <textarea name="hook" defaultValue={clip.hook || ""} />
            </label>
            <label className="field full">
              <span>Caption-Idee</span>
              <textarea name="captionIdea" defaultValue={clip.captionIdea || ""} />
            </label>
            <label className="field">
              <span>Geplante Veröffentlichung</span>
              <input
                name="plannedPublishAt"
                type="datetime-local"
                defaultValue={toLocalInput(clip.plannedPublishAt)}
              />
            </label>
            <label className="field">
              <span>TikTok-Link</span>
              <input
                name="tiktokUrl"
                type="url"
                placeholder="https://…"
                defaultValue={clip.tiktokUrl || ""}
              />
            </label>
            <label className="field full">
              <span>Verwerfungsgrund (optional)</span>
              <textarea name="discardReason" defaultValue={clip.discardReason || ""} />
            </label>
          </fieldset>
          {clip.publishedAt && (
            <p className="muted" style={{ marginTop: 12 }}>
              Veröffentlicht am {formatDate(clip.publishedAt, true)}
            </p>
          )}
          {error && <p className="form-error">{error}</p>}
          <div className="form-actions">
            <button type="button" className="button secondary" onClick={onClose}>
              Schließen
            </button>
            {!archived && clip.canEdit && clip.status !== "DISCARDED" && (
              <button className="button" disabled={saving}>
                {saving ? "Speichert …" : "Clip speichern"}
              </button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}

function SwapModal({
  open,
  session,
  clips,
  onClose,
  onSaved,
}: {
  open: boolean;
  session: SessionView;
  clips: Clip[];
  onClose: () => void;
  onSaved: (session: SessionView) => void;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      const updated = await requestJson<SessionView>(
        `/api/sessions/${session.id}/swap`,
        {
          method: "POST",
          body: JSON.stringify({
            firstClipId: form.get("firstClipId"),
            secondClipId: form.get("secondClipId"),
          }),
        },
      );
      onSaved(updated);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Tausch fehlgeschlagen.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} title="Zuteilungen tauschen" onClose={onClose}>
      <Notice>
        Die beiden Personen wechseln ihre ausgewählten Clip-Plätze. Die Anzahl pro
        Person bleibt dadurch unverändert.
      </Notice>
      <form onSubmit={(event) => void submit(event)}>
        <div className="form-grid two-col" style={{ marginTop: 16 }}>
          {(["firstClipId", "secondClipId"] as const).map((name, index) => (
            <label className="field" key={name}>
              <span>{index === 0 ? "Erster Clip" : "Zweiter Clip"}</span>
              <select name={name} required defaultValue="">
                <option value="" disabled>
                  Clip auswählen
                </option>
                {clips.map((clip) => (
                  <option value={clip.id} key={clip.id}>
                    #{clip.sequence} · Runde {clip.round} · {clip.person?.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        {error && <p className="form-error">{error}</p>}
        <div className="form-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Abbrechen
          </button>
          <button className="button" disabled={saving}>
            <ArrowRightLeft size={17} />
            {saving ? "Tauscht …" : "Zuteilungen tauschen"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function SessionEditModal({
  open,
  session,
  people,
  onClose,
  onSaved,
}: {
  open: boolean;
  session: SessionView;
  people: Person[];
  onClose: () => void;
  onSaved: (session: SessionView) => void;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    const structural = session.actions.canEditParticipants;
    try {
      const updated = await requestJson<SessionView>(`/api/sessions/${session.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: form.get("title"),
          date: form.get("date"),
          notes: form.get("notes"),
          ...(structural
            ? {
                rounds: form.get("rounds"),
                participantIds: form.getAll("participantIds"),
              }
            : {}),
        }),
      });
      onSaved(updated);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Session konnte nicht gespeichert werden.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} title="Session bearbeiten" onClose={onClose}>
      <form onSubmit={(event) => void submit(event)}>
        <div className="form-grid two-col">
          <label className="field full">
            <span>Titel</span>
            <input name="title" required defaultValue={session.title} />
          </label>
          <label className="field">
            <span>Datum</span>
            <input name="date" type="date" required defaultValue={session.date.slice(0, 10)} />
          </label>
          <label className="field">
            <span>Runden</span>
            <input
              name="rounds"
              type="number"
              min="1"
              max="20"
              disabled={!session.actions.canEditParticipants}
              defaultValue={session.rounds}
            />
          </label>
          <label className="field full">
            <span>Notiz</span>
            <textarea name="notes" defaultValue={session.notes || ""} />
          </label>
        </div>
        <div className="section">
          <div className="section-header">
            <div>
              <h2>Teilnehmende</h2>
              <p>
                {session.actions.canEditParticipants
                  ? "Änderungen losen alle noch geplanten Clips neu aus."
                  : "Nach der ersten Aufnahme nicht mehr frei änderbar."}
              </p>
            </div>
          </div>
          <div className="selection-list">
            {people.map((person) => (
              <label className="select-card" key={person.id}>
                <input
                  name="participantIds"
                  type="checkbox"
                  value={person.id}
                  disabled={!session.actions.canEditParticipants}
                  defaultChecked={session.participants.some(
                    ({ personId }) => personId === person.id,
                  )}
                />
                <Avatar person={person} size="sm" />
                <div>
                  <strong>{person.name}</strong>
                </div>
              </label>
            ))}
          </div>
        </div>
        {error && <p className="form-error">{error}</p>}
        <div className="form-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Abbrechen
          </button>
          <button className="button" disabled={saving}>
            {saving ? "Speichert …" : "Session speichern"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function toLocalInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}
