"use client";

import { Clock3, Plus, Search, Users } from "lucide-react";
import Link from "@/components/group-link";
import { FormEvent, useMemo, useState } from "react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  Notice,
  PageHeader,
} from "@/components/ui";
import { requestJson, useApi } from "@/lib/client";
import type { Game } from "@/lib/types";

function slugify(value: string) {
  return value
    .toLocaleLowerCase("de")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export default function GamesPage() {
  const { data, loading, error, reload } = useApi<Game[]>("/api/games");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [players, setPlayers] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [actionError, setActionError] = useState("");

  const categories = useMemo(
    () =>
      Array.from(new Set((data || []).map((game) => game.category))).sort((a, b) =>
        a.localeCompare(b, "de"),
      ),
    [data],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("de");
    const count = players ? Number(players) : null;
    return (data || []).filter(
      (game) =>
        (showInactive || game.active) &&
        (!needle ||
          game.name.toLocaleLowerCase("de").includes(needle) ||
          game.description.toLocaleLowerCase("de").includes(needle)) &&
        (!category || game.category === category) &&
        (!count || (game.minPlayers <= count && game.maxPlayers >= count)),
    );
  }, [category, data, players, query, showInactive]);

  async function toggle(game: Game) {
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

  return (
    <>
      <PageHeader
        eyebrow="Katalog"
        title="Spiele"
        description="27 vorinstallierte Ideen plus eure eigenen Formate – mit kurzen deutschen Regeln und TikTok-Hooks."
        action={
          <button className="button" onClick={() => setCreateOpen(true)}>
            <Plus size={18} /> Eigenes Spiel
          </button>
        }
      />

      <div className="filter-bar games-filter-bar">
        <label className="search-field">
          <Search size={17} />
          <input
            aria-label="Spiele durchsuchen"
            placeholder="Spiel suchen"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Kategorie</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">Alle Kategorien</option>
            {categories.map((item) => (
              <option value={item} key={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Spielerzahl</span>
          <input
            type="number"
            min="1"
            max="50"
            placeholder="z. B. 5"
            value={players}
            onChange={(event) => setPlayers(event.target.value)}
          />
        </label>
        <label className="select-card filter-toggle">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(event) => setShowInactive(event.target.checked)}
          />
          <div>
            <strong>Inaktive anzeigen</strong>
            <span>Auch ausgeblendete Spiele einbeziehen</span>
          </div>
        </label>
      </div>

      {actionError && <Notice tone="warning">{actionError}</Notice>}
      {loading ? (
        <LoadingState label="Spielekatalog wird geladen …" />
      ) : error ? (
        <ErrorState message={error} retry={reload} />
      ) : filtered.length ? (
        <div className="game-grid">
          {filtered.map((game) => (
            <article className="card game-card" key={game.id}>
              <div className="game-card-head">
                <div className="chip-row">
                  <span className="chip">{game.category}</span>
                  <span className="chip">
                    {game.preinstalled ? "Vorinstalliert" : "Eigene Idee"}
                  </span>
                  {!game.active && <span className="status-badge">Inaktiv</span>}
                </div>
              </div>
              <Link href={`/games/${game.id}`} className="game-card-link">
                <h3>{game.name}</h3>
                <p>{game.description}</p>
              </Link>
              <div className="game-facts">
                <span>
                  <Users size={14} /> {game.minPlayers}–{game.maxPlayers}
                </span>
                <span>
                  <Clock3 size={14} /> ca. {game.duration} Min.
                </span>
              </div>
              <div className="button-row" style={{ marginTop: 14 }}>
                {game.active ? (
                  <Link
                    href={`/sessions/new?game=${game.id}`}
                    className="button small"
                  >
                    Session planen
                  </Link>
                ) : (
                  <button className="button small" disabled>
                    Session planen
                  </button>
                )}
                <Link href={`/games/${game.id}`} className="button secondary small">
                  Details
                </Link>
                <button className="button ghost small" onClick={() => void toggle(game)}>
                  {game.active ? "Deaktivieren" : "Aktivieren"}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Kein passendes Spiel"
          text="Ändere Suche, Kategorie oder Spielerzahl."
        />
      )}

      <GameCreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={async () => {
          setCreateOpen(false);
          await reload();
        }}
      />
    </>
  );
}

function GameCreateModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "");
    try {
      await requestJson<Game>("/api/games", {
        method: "POST",
        body: JSON.stringify({
          name,
          slug: slugify(String(form.get("slug") || name)),
          description: form.get("description"),
          rules: form.get("rules"),
          minPlayers: form.get("minPlayers"),
          maxPlayers: form.get("maxPlayers"),
          duration: form.get("duration"),
          category: form.get("category"),
          clipIdea: form.get("clipIdea"),
          active: true,
        }),
      });
      await onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Speichern fehlgeschlagen.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} title="Eigenes Spiel anlegen" onClose={onClose}>
      <form onSubmit={(event) => void submit(event)}>
        <div className="form-grid two-col">
          <label className="field">
            <span>Name *</span>
            <input name="name" required maxLength={100} />
          </label>
          <label className="field">
            <span>Slug (optional)</span>
            <input name="slug" placeholder="wird aus dem Namen erzeugt" />
          </label>
          <label className="field">
            <span>Kategorie *</span>
            <input name="category" required defaultValue="Improvisation" />
          </label>
          <label className="field">
            <span>Dauer in Minuten *</span>
            <input name="duration" type="number" min="1" max="240" required defaultValue="10" />
          </label>
          <label className="field">
            <span>Min. Personen *</span>
            <input name="minPlayers" type="number" min="1" max="50" required defaultValue="3" />
          </label>
          <label className="field">
            <span>Max. Personen *</span>
            <input name="maxPlayers" type="number" min="1" max="50" required defaultValue="10" />
          </label>
          <label className="field full">
            <span>Kurzbeschreibung *</span>
            <textarea name="description" required minLength={10} maxLength={500} />
          </label>
          <label className="field full">
            <span>Regeln *</span>
            <textarea name="rules" required minLength={20} maxLength={3000} />
          </label>
          <label className="field full">
            <span>Clipidee / Hook *</span>
            <textarea name="clipIdea" required minLength={5} maxLength={500} />
          </label>
        </div>
        {error && <p className="form-error">{error}</p>}
        <div className="form-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Abbrechen
          </button>
          <button className="button" disabled={saving}>
            {saving ? "Speichert …" : "Spiel speichern"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
