"use client";

import {
  ArrowLeft,
  Clock3,
  Lightbulb,
  Play,
  Save,
  Trash2,
  Users,
} from "lucide-react";
import Link from "@/components/group-link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import {
  ErrorState,
  LoadingState,
  Notice,
  PageHeader,
} from "@/components/ui";
import { requestJson, useApi } from "@/lib/client";
import { useGroup } from "@/components/group-context";
import type { Game } from "@/lib/types";

export function GameDetailClient({ id }: { id: string }) {
  const group = useGroup();
  const router = useRouter();
  const { data: game, loading, error, reload } = useApi<Game>(`/api/games/${id}`);
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!game) return;
    setSaving(true);
    setActionError("");
    const form = new FormData(event.currentTarget);
    try {
      await requestJson(`/api/games/${game.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: form.get("name"),
          slug: form.get("slug"),
          description: form.get("description"),
          rules: form.get("rules"),
          minPlayers: form.get("minPlayers"),
          maxPlayers: form.get("maxPlayers"),
          duration: form.get("duration"),
          category: form.get("category"),
          clipIdea: form.get("clipIdea"),
          active: game.active,
        }),
      });
      setEditing(false);
      await reload();
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Speichern fehlgeschlagen.");
    } finally {
      setSaving(false);
    }
  }

  async function toggle() {
    if (!game) return;
    setActionError("");
    try {
      await requestJson(`/api/games/${game.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !game.active }),
      });
      await reload();
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Aktion fehlgeschlagen.");
    }
  }

  async function remove() {
    if (!game || !window.confirm(`Spiel „${game.name}“ wirklich löschen?`)) return;
    setActionError("");
    try {
      await requestJson(`/api/games/${game.id}`, { method: "DELETE" });
      router.push(`/g/${group.slug}/games`);
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Löschen fehlgeschlagen.");
    }
  }

  if (loading) return <LoadingState label="Spiel wird geladen …" />;
  if (error || !game) return <ErrorState message={error} retry={reload} />;

  return (
    <>
      <div className="button-row" style={{ marginBottom: 20 }}>
        <Link href="/games" className="button ghost small">
          <ArrowLeft size={16} /> Spiele
        </Link>
      </div>
      <PageHeader
        eyebrow={`${game.category} · ${game.preinstalled ? "Vorinstalliert" : "Benutzerdefiniert"}`}
        title={game.name}
        description={game.description}
        action={game.active ? (
          <Link
            href={`/sessions/new?game=${game.id}`}
            className="button"
          >
            <Play size={17} /> Session planen
          </Link>
        ) : (
          <button className="button" disabled>
            <Play size={17} /> Spiel ist inaktiv
          </button>
        )}
      />

      {actionError && <Notice tone="warning">{actionError}</Notice>}

      <div className="detail-grid sidebar-layout">
        <div>
          {editing ? (
            <form className="card detail-card" onSubmit={(event) => void submit(event)}>
              <div className="section-header">
                <div>
                  <h2>Spiel bearbeiten</h2>
                  <p>Änderungen gelten auch für die künftige Auswahl.</p>
                </div>
              </div>
              <div className="form-grid two-col">
                <label className="field">
                  <span>Name *</span>
                  <input name="name" required defaultValue={game.name} />
                </label>
                <label className="field">
                  <span>Slug *</span>
                  <input name="slug" required defaultValue={game.slug} />
                </label>
                <label className="field">
                  <span>Kategorie *</span>
                  <input name="category" required defaultValue={game.category} />
                </label>
                <label className="field">
                  <span>Dauer (Min.) *</span>
                  <input name="duration" type="number" min="1" max="240" required defaultValue={game.duration} />
                </label>
                <label className="field">
                  <span>Min. Personen *</span>
                  <input name="minPlayers" type="number" min="1" max="50" required defaultValue={game.minPlayers} />
                </label>
                <label className="field">
                  <span>Max. Personen *</span>
                  <input name="maxPlayers" type="number" min="1" max="50" required defaultValue={game.maxPlayers} />
                </label>
                <label className="field full">
                  <span>Beschreibung *</span>
                  <textarea name="description" required defaultValue={game.description} />
                </label>
                <label className="field full">
                  <span>Regeln *</span>
                  <textarea name="rules" required minLength={20} defaultValue={game.rules} />
                </label>
                <label className="field full">
                  <span>Clipidee / Hook *</span>
                  <textarea name="clipIdea" required defaultValue={game.clipIdea} />
                </label>
              </div>
              <div className="form-actions">
                <button type="button" className="button secondary" onClick={() => setEditing(false)}>
                  Abbrechen
                </button>
                <button className="button" disabled={saving}>
                  <Save size={17} /> {saving ? "Speichert …" : "Speichern"}
                </button>
              </div>
            </form>
          ) : (
            <>
              <section className="card detail-card">
                <h2>So funktioniert’s</h2>
                <p className="rules-text">{game.rules}</p>
              </section>
              <section className="card detail-card section">
                <div className="clip-idea">
                  <Lightbulb size={22} />
                  <div>
                    <h2>Clipidee</h2>
                    <p>{game.clipIdea}</p>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>

        <aside className="sticky-side">
          <section className="card detail-card">
            <h2>Rahmen</h2>
            <div className="summary-list">
              <div className="summary-row">
                <span>Personen</span>
                <strong>
                  <Users size={14} /> {game.minPlayers}–{game.maxPlayers}
                </strong>
              </div>
              <div className="summary-row">
                <span>Dauer</span>
                <strong>
                  <Clock3 size={14} /> ca. {game.duration} Min.
                </strong>
              </div>
              <div className="summary-row">
                <span>Status</span>
                <strong>{game.active ? "Aktiv" : "Inaktiv"}</strong>
              </div>
              <div className="summary-row">
                <span>Sessions</span>
                <strong>{game._count?.sessions || 0}</strong>
              </div>
            </div>
            <div className="button-row" style={{ marginTop: 16 }}>
              <button className="button secondary small" onClick={() => setEditing(!editing)}>
                {editing ? "Ansicht" : "Bearbeiten"}
              </button>
              <button className="button secondary small" onClick={() => void toggle()}>
                {game.active ? "Deaktivieren" : "Aktivieren"}
              </button>
              {!game.preinstalled && (
                <button className="button danger small" onClick={() => void remove()}>
                  <Trash2 size={15} /> Löschen
                </button>
              )}
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
