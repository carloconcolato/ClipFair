"use client";

import {
  Check,
  Clipboard,
  Download,
  Link2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ErrorState,
  LoadingState,
  Notice,
  PageHeader,
  formatDate,
} from "@/components/ui";
import { useGroup } from "@/components/group-context";
import { requestJson, useApi } from "@/lib/client";

type SettingsData = {
  name: string;
  slug: string;
  joinCode: string;
  joinCodeVersion: number;
};

type CriticalRequest = {
  id: string;
  type: string;
  description: string;
  status: "OPEN" | "COMPLETED" | "WITHDRAWN" | "EXPIRED";
  requiredApprovals: number;
  expiresAt: string;
  requestedBy: { id: string; displayName: string };
  approvals: Array<{ membership: { id: string; displayName: string } }>;
};

export default function GroupSettingsPage() {
  const router = useRouter();
  const group = useGroup();
  const settings = useApi<SettingsData>("/api/settings");
  const requests = useApi<CriticalRequest[]>("/api/critical-actions");
  const [inviteUrl, setInviteUrl] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function copy(value: string, message: string) {
    await navigator.clipboard.writeText(value);
    setNotice(message);
  }

  async function createInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      const form = new FormData(event.currentTarget);
      const result = await requestJson<{ url: string }>("/api/invites", {
        method: "POST",
        body: JSON.stringify({
          expiresInHours: Number(form.get("expiresInHours")),
          maxUses: Number(form.get("maxUses")),
        }),
      });
      setInviteUrl(result.url);
      setNotice("Der Einladungslink wurde erstellt.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Einladung fehlgeschlagen.");
    }
  }

  async function critical(type: string, targetId?: string) {
    setError("");
    try {
      await requestJson("/api/critical-actions", {
        method: "POST",
        body: JSON.stringify({ type, targetId }),
      });
      setNotice("Die Gemeinschaftsanfrage wurde erstellt.");
      await Promise.all([requests.reload(), settings.reload()]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Anfrage fehlgeschlagen.");
    }
  }

  async function approve(id: string) {
    try {
      await requestJson(`/api/critical-actions/${id}/approve`, { method: "POST" });
      await Promise.all([requests.reload(), settings.reload()]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Bestätigung fehlgeschlagen.");
    }
  }

  async function withdraw(id: string) {
    try {
      await requestJson(`/api/critical-actions/${id}/withdraw`, { method: "POST" });
      await requests.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Zurückziehen fehlgeschlagen.");
    }
  }

  async function leave() {
    if (!window.confirm("Diese Gruppe wirklich verlassen? Historische Zuteilungen bleiben erhalten.")) return;
    try {
      await requestJson("/api/leave", { method: "POST" });
      router.replace("/groups");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Austritt fehlgeschlagen.");
    }
  }

  if (settings.loading || requests.loading) return <LoadingState label="Gruppeneinstellungen werden geladen …" />;
  if (settings.error || requests.error || !settings.data) {
    return <ErrorState message={settings.error || requests.error} retry={() => void Promise.all([settings.reload(), requests.reload()])} />;
  }
  const settingsData = settings.data;

  return (
    <>
      <PageHeader
        eyebrow="Gleichberechtigte Gruppe"
        title="Gruppeneinstellungen"
        description="Code, Einladungen, Datensicherung und gemeinsam bestätigte Aktionen."
        action={
          <div className="backup-action">
            <span>Optionales Gruppen-Backup</span>
            <a className="button secondary" href={`/api/groups/${group.id}/export`}>
              <Download size={17} /> Datensicherung herunterladen
            </a>
          </div>
        }
      />
      {(notice || error) && (
        <div className="feedback-stack">
          {notice && <Notice tone="success"><Check size={16} /> {notice}</Notice>}
          {error && <Notice tone="warning">{error}</Notice>}
        </div>
      )}

      <div className="settings-grid">
        <section className="card card-pad">
          <div className="section-header"><div><h2>Gruppencode</h2><p>Nur für angemeldete Gruppenmitglieder sichtbar.</p></div><ShieldCheck /></div>
          <div className="secret-code">
            <code>{settingsData.joinCode}</code>
            <button className="icon-button" onClick={() => void copy(settingsData.joinCode, "Gruppencode kopiert.")} aria-label="Gruppencode kopieren"><Clipboard size={18} /></button>
          </div>
          <button className="button ghost" onClick={() => void critical("ROTATE_JOIN_CODE")}>
            <RefreshCw size={16} /> Erneuerung gemeinsam beantragen
          </button>
        </section>

        <section className="card card-pad">
          <div className="section-header"><div><h2>Einladungslink</h2><p>Zeitlich begrenzt und mit Nutzungslimit.</p></div><Link2 /></div>
          <form onSubmit={(event) => void createInvite(event)} className="inline-form invite-form">
            <label className="field"><span>Gültigkeit</span><select name="expiresInHours" defaultValue="72"><option value="24">24 Stunden</option><option value="72">3 Tage</option><option value="168">7 Tage</option></select></label>
            <label className="field"><span>Nutzungen</span><input name="maxUses" type="number" min="1" max="100" defaultValue="1" /></label>
            <button className="button" type="submit">Link erstellen</button>
          </form>
          {inviteUrl && (
            <div className="copy-row"><input readOnly value={inviteUrl} /><button className="icon-button" onClick={() => void copy(inviteUrl, "Einladungslink kopiert.")}><Clipboard size={18} /></button></div>
          )}
        </section>
      </div>

      <section className="card profile-settings-shortcut">
        <div>
          <UserRound size={21} />
          <div>
            <h2>Dein ClipFair-Profil</h2>
            <p>Anzeigename, TikTok-Benutzername, Avatar und Profilfarbe bearbeiten.</p>
          </div>
        </div>
        <Link href="/account" className="button secondary small">
          Account &amp; TikTok bearbeiten
        </Link>
      </section>

      <section className="section">
        <div className="section-header"><div><h2>Gemeinschaftsaktionen</h2><p>Offene Anfragen laufen nach 72 Stunden ab.</p></div></div>
        <div className="approval-list">
          {(requests.data || []).filter((item) => item.status === "OPEN").map((item) => (
            <article className="card approval-card" key={item.id}>
              <div>
                <h3>{item.description}</h3>
                <p>Beantragt von {item.requestedBy.displayName} · läuft am {formatDate(item.expiresAt, true)} ab</p>
                <strong>{item.approvals.length} von {item.requiredApprovals} Bestätigungen</strong>
                <small>{item.approvals.map((approval) => approval.membership.displayName).join(", ")}</small>
              </div>
              <div className="approval-actions">
                {!item.approvals.some((approval) => approval.membership.id === group.membershipId) && (
                  <button className="button small" onClick={() => void approve(item.id)}><Check size={15} /> Bestätigen</button>
                )}
                {item.requestedBy.id === group.membershipId && (
                  <button className="button ghost small" onClick={() => void withdraw(item.id)}>Zurückziehen</button>
                )}
              </div>
            </article>
          ))}
          {!requests.data?.some((item) => item.status === "OPEN") && (
            <div className="empty-state"><h3>Keine offene Anfrage</h3><p>Kritische Änderungen werden hier gemeinsam entschieden.</p></div>
          )}
        </div>
      </section>

      <section className="card card-pad danger-zone">
        <h2>Gruppe verlassen oder löschen</h2>
        <p>Beim Austritt bleiben deine historischen Sessions und Clips korrekt erhalten.</p>
        <div>
          <button className="button secondary" onClick={() => void leave()}><LogOut size={16} /> Gruppe verlassen</button>
          <button className="button danger" onClick={() => void critical("DELETE_GROUP")}>Löschung gemeinsam beantragen</button>
        </div>
      </section>
    </>
  );
}
