"use client";

import {
  ArrowRight,
  LogOut,
  Plus,
  Settings,
  TicketCheck,
  Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ErrorState, LoadingState, Notice, formatDate } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { requestJson, useApi } from "@/lib/client";

type GroupSummary = {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  memberCount: number;
  lastSession: { title: string; date: string } | null;
  lastActivity: { description: string; createdAt: string } | null;
};

export function GroupsClient({ userName }: { userName: string }) {
  const router = useRouter();
  const groups = useApi<GroupSummary[]>("/api/groups");
  const [mode, setMode] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = new FormData(event.currentTarget);
      const result =
        mode === "create"
          ? await requestJson<{ group: GroupSummary }>("/api/groups", {
              method: "POST",
              body: JSON.stringify({
                name: data.get("name"),
                imageUrl: data.get("imageUrl"),
              }),
            })
          : await requestJson<{ group: GroupSummary }>("/api/groups/join", {
              method: "POST",
              body: JSON.stringify({ code: data.get("code") }),
            });
      router.push(`/g/${result.group.slug}`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Aktion fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <main className="portal-page">
      <header className="portal-header">
        <Image
          src="/clipfair-logo.png"
          width={1404}
          height={402}
          alt="ClipFair"
          className="portal-logo"
          priority
        />
        <div className="portal-account">
          <span>Hallo, {userName}</span>
          <Link href="/account" className="icon-button" aria-label="Account-Einstellungen">
            <Settings size={19} />
          </Link>
          <button className="icon-button" onClick={() => void logout()} aria-label="Abmelden">
            <LogOut size={19} />
          </button>
        </div>
      </header>

      <section className="portal-hero">
        <span className="eyebrow">Deine privaten Bereiche</span>
        <h1>Welche Gruppe möchtest du öffnen?</h1>
        <p>Jede Gruppe hat eigene Mitglieder, Spiele, Sessions und Statistiken.</p>
        <div className="portal-actions">
          <button className="button" onClick={() => setMode("create")}>
            <Plus size={18} /> Gruppe erstellen
          </button>
          <button className="button secondary" onClick={() => setMode("join")}>
            <TicketCheck size={18} /> Mit Code beitreten
          </button>
        </div>
      </section>

      {mode && (
        <section className="card portal-form-card">
          <div className="section-header">
            <div>
              <h2>{mode === "create" ? "Neue Gruppe" : "Gruppe beitreten"}</h2>
              <p>
                {mode === "create"
                  ? "Alle 27 ClipFair-Spielideen sind direkt verfügbar und können in dieser Gruppe unabhängig angepasst werden."
                  : "Den Code erhältst du von einem Gruppenmitglied."}
              </p>
            </div>
            <button className="button ghost small" onClick={() => setMode(null)}>
              Schließen
            </button>
          </div>
          <form onSubmit={(event) => void submit(event)} className="inline-form">
            {mode === "create" ? (
              <>
                <label className="field">
                  <span>Gruppenname</span>
                  <input name="name" minLength={2} maxLength={80} required autoFocus />
                </label>
                <label className="field">
                  <span>Gruppenbild (optional)</span>
                  <input name="imageUrl" type="url" placeholder="https://…" />
                </label>
              </>
            ) : (
              <label className="field">
                <span>Gruppencode</span>
                <input name="code" placeholder="CF-7K4P9X" required autoFocus />
              </label>
            )}
            <button className="button" disabled={busy} type="submit">
              {busy ? "Bitte warten …" : mode === "create" ? "Erstellen" : "Beitreten"}
            </button>
          </form>
          {error && <Notice tone="warning">{error}</Notice>}
        </section>
      )}

      <section className="section">
        <div className="section-header">
          <div>
            <h2>Meine Gruppen</h2>
            <p>Du kannst jederzeit wechseln – ohne Abmeldung.</p>
          </div>
        </div>
        {groups.loading ? (
          <LoadingState label="Gruppen werden geladen …" />
        ) : groups.error ? (
          <ErrorState message={groups.error} retry={groups.reload} />
        ) : groups.data?.length ? (
          <div className="group-grid">
            {groups.data.map((group) => (
              <Link href={`/g/${group.slug}`} className="card group-card" key={group.id}>
                <span className="group-card-avatar">
                  {group.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={group.imageUrl} alt="" />
                  ) : (
                    group.name.slice(0, 1).toUpperCase()
                  )}
                </span>
                <div>
                  <h3>{group.name}</h3>
                  <p><Users size={14} /> {group.memberCount} Mitglieder</p>
                  <small>
                    {group.lastActivity
                      ? `${group.lastActivity.description} · ${formatDate(group.lastActivity.createdAt)}`
                      : group.lastSession
                        ? `Letzte Session: ${group.lastSession.title}`
                        : "Noch keine Aktivität"}
                  </small>
                </div>
                <ArrowRight size={20} />
              </Link>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h3>Noch keine Gruppe</h3>
            <p>Erstelle eine Gruppe oder tritt mit einem Code bei.</p>
          </div>
        )}
      </section>
    </main>
  );
}
