"use client";

import { Minus, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Avatar,
  ErrorState,
  LoadingState,
  Notice,
  PageHeader,
} from "@/components/ui";
import { requestJson, useApi } from "@/lib/client";
import { useGroup } from "@/components/group-context";
import type { Game, Person, SessionView } from "@/lib/types";

const steps = ["Grunddaten", "Teilnehmer", "Verteilung", "Kontrolle"];
function today() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

function suggestedTitle(game: Game | undefined, date: string) {
  if (!game || !date) return "";
  return `${game.name} – ${new Intl.DateTimeFormat("de-DE").format(
    new Date(`${date}T12:00:00`),
  )}`;
}

export function NewSessionClient({ requestedGame }: { requestedGame?: string }) {
  const router = useRouter();
  const group = useGroup();
  const peopleApi = useApi<Person[]>("/api/persons");
  const gamesApi = useApi<Game[]>("/api/games");
  const [step, setStep] = useState(0);
  const [manualTitle, setManualTitle] = useState("");
  const [titleTouched, setTitleTouched] = useState(false);
  const [date, setDate] = useState(today);
  const [gameId, setGameId] = useState(requestedGame || "");
  const [notes, setNotes] = useState("");
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [rounds, setRounds] = useState(1);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const activePeople = (peopleApi.data || []).filter((person) => person.active);
  const activeGames = (gamesApi.data || []).filter((game) => game.active);
  const selectedGame = activeGames.find((game) => game.id === gameId);
  const title = titleTouched
    ? manualTitle
    : suggestedTitle(selectedGame, date);

  const participantWarning = (() => {
    if (!selectedGame || participantIds.length === 0) return "";
    if (participantIds.length < selectedGame.minPlayers) {
      return `${selectedGame.name} ist für mindestens ${selectedGame.minPlayers} Personen gedacht. Du kannst trotzdem fortfahren.`;
    }
    if (participantIds.length > selectedGame.maxPlayers) {
      return `${selectedGame.name} ist für höchstens ${selectedGame.maxPlayers} Personen gedacht. Du kannst trotzdem fortfahren.`;
    }
    return "";
  })();

  function validateCurrentStep() {
    setError("");
    if (step === 0 && (!title.trim() || !date || !gameId)) {
      setError("Bitte Titel, Datum und Spiel vollständig angeben.");
      return false;
    }
    if (step === 1 && participantIds.length === 0) {
      setError("Bitte mindestens eine Person auswählen.");
      return false;
    }
    return true;
  }

  function next() {
    if (validateCurrentStep()) setStep((current) => Math.min(3, current + 1));
  }

  async function submit() {
    setSaving(true);
    setError("");
    try {
      const session = await requestJson<SessionView>("/api/sessions", {
        method: "POST",
        body: JSON.stringify({
          title,
          date,
          gameId,
          notes,
          participantIds,
          rounds,
        }),
      });
      router.push(`/g/${group.slug}/sessions/${session.id}`);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Session konnte nicht erstellt werden.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (peopleApi.loading || gamesApi.loading) {
    return <LoadingState label="Session-Assistent wird geladen …" />;
  }
  if (peopleApi.error || gamesApi.error) {
    return (
      <ErrorState
        message={peopleApi.error || gamesApi.error}
        retry={() => {
          void peopleApi.reload();
          void gamesApi.reload();
        }}
      />
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Geführte Planung"
        title="Neue Session"
        description="Vier kurze Schritte bis zur dauerhaft gespeicherten, fairen Clip-Verteilung."
      />

      <div className="stepper" aria-label={`Schritt ${step + 1} von 4`}>
        {steps.map((label, index) => (
          <div
            className={`step ${index === step ? "active" : ""} ${index < step ? "done" : ""}`}
            key={label}
          >
            <div className="step-line" />
            <span>{index + 1}. {label}</span>
          </div>
        ))}
      </div>

      <section className="card wizard-card">
        {step === 0 && (
          <>
            <h2>Was nehmt ihr auf?</h2>
            <p>Lege den Rahmen fest. Den Titel schlagen wir passend zum Spiel vor.</p>
            <div className="form-grid two-col">
              <label className="field full">
                <span>Titel *</span>
                <input
                  value={title}
                  maxLength={120}
                  onChange={(event) => {
                    setManualTitle(event.target.value);
                    setTitleTouched(true);
                  }}
                  placeholder="z. B. Impostor – 28.07.2026"
                />
              </label>
              <label className="field">
                <span>Datum *</span>
                <input
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                />
              </label>
              <label className="field">
                <span>Spiel *</span>
                <select value={gameId} onChange={(event) => setGameId(event.target.value)}>
                  <option value="">Spiel auswählen</option>
                  {activeGames.map((game) => (
                    <option value={game.id} key={game.id}>
                      {game.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field full">
                <span>Notiz</span>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Ort, Requisiten oder Ideen …"
                />
              </label>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h2>Wer ist dabei?</h2>
            <p>
              Hier erscheinen ausschließlich aktive Mitglieder mit eigenem
              ClipFair-Konto.
            </p>
            {activePeople.length ? (
              <div className="selection-list">
                {activePeople.map((person) => {
                  const selected = participantIds.includes(person.id);
                  return (
                    <label className={`select-card ${selected ? "selected" : ""}`} key={person.id}>
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() =>
                          setParticipantIds((current) =>
                            selected
                              ? current.filter((id) => id !== person.id)
                              : [...current, person.id],
                          )
                        }
                      />
                      <Avatar person={person} />
                      <div>
                        <strong>{person.name}</strong>
                        <span>
                          {person.tiktokUsername
                            ? `@${person.tiktokUsername.replace(/^@/, "")}`
                            : "Kein TikTok-Name"}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            ) : (
              <Notice tone="warning">
                Lade zuerst weitere Mitglieder per Gruppencode oder
                Einladungslink ein.
              </Notice>
            )}
            {participantWarning && (
              <div style={{ marginTop: 14 }}>
                <Notice tone="warning">{participantWarning}</Notice>
              </div>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <h2>Wie viele Clips erhält jede Person?</h2>
            <p>Eine Runde erzeugt exakt einen geplanten Clip pro ausgewählter Person.</p>
            <div className="round-picker">
              <button
                className="icon-button"
                aria-label="Eine Runde weniger"
                disabled={rounds <= 1}
                onClick={() => setRounds((value) => Math.max(1, value - 1))}
              >
                <Minus size={20} />
              </button>
              <div className="round-value">
                <strong>{rounds}</strong>
                <span>{rounds === 1 ? "Runde" : "Runden"}</span>
              </div>
              <button
                className="icon-button primary"
                aria-label="Eine Runde mehr"
                disabled={rounds >= 20}
                onClick={() => setRounds((value) => Math.min(20, value + 1))}
              >
                <Plus size={20} />
              </button>
            </div>
            <div className="calculation">
              <strong>
                {participantIds.length} Personen × {rounds}{" "}
                {rounds === 1 ? "Clip" : "Clips"} = {participantIds.length * rounds} Clips
              </strong>
            </div>
            <Notice>
              Innerhalb jeder Runde wird die Reihenfolge einmal zufällig gemischt und
              anschließend dauerhaft gespeichert.
            </Notice>
          </>
        )}

        {step === 3 && selectedGame && (
          <>
            <h2>Alles bereit?</h2>
            <p>
              Nach dem Erstellen bleibt die Session zunächst in Vorbereitung. Mit
              „Aufnahme starten“ sperrst du die Struktur und kannst deine Clips pflegen.
            </p>
            <div className="summary-list">
              <div className="summary-row">
                <span>Titel</span>
                <strong>{title}</strong>
              </div>
              <div className="summary-row">
                <span>Datum</span>
                <strong>
                  {new Intl.DateTimeFormat("de-DE").format(new Date(`${date}T12:00:00`))}
                </strong>
              </div>
              <div className="summary-row">
                <span>Spiel</span>
                <strong>{selectedGame.name}</strong>
              </div>
              <div className="summary-row">
                <span>Teilnehmende</span>
                <strong>
                  {activePeople
                    .filter((person) => participantIds.includes(person.id))
                    .map((person) => person.name)
                    .join(", ")}
                </strong>
              </div>
              <div className="summary-row">
                <span>Verteilung</span>
                <strong>
                  {rounds} {rounds === 1 ? "Clip" : "Clips"} pro Person ·{" "}
                  {participantIds.length * rounds} gesamt
                </strong>
              </div>
            </div>
            <Notice tone="success">
              Jede Person erhält in jeder Runde genau einen aktiven Clip-Platz.
            </Notice>
          </>
        )}

        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          {step > 0 && (
            <button className="button secondary" onClick={() => setStep((value) => value - 1)}>
              Zurück
            </button>
          )}
          {step < 3 ? (
            <button className="button" onClick={next}>
              Weiter
            </button>
          ) : (
            <button className="button" disabled={saving} onClick={() => void submit()}>
              {saving ? "Wird erstellt …" : "Session verbindlich erstellen"}
            </button>
          )}
        </div>
      </section>

    </>
  );
}
