"use client";

import { ArrowLeft, Save } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import Image from "next/image";
import { Notice } from "@/components/ui";
import { requestJson } from "@/lib/client";

type User = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  tiktokUsername: string | null;
  color: string;
};

export function AccountClient({ initialUser }: { initialUser: User }) {
  const [user, setUser] = useState(initialUser);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const updated = await requestJson<User>("/api/account", {
        method: "PATCH",
        body: JSON.stringify({
          name: form.get("name"),
          tiktokUsername: form.get("tiktokUsername"),
          color: form.get("color"),
          image: form.get("image"),
        }),
      });
      setUser(updated);
      setMessage("Dein Profil wurde aktualisiert.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Speichern fehlgeschlagen.");
    }
  }
  return (
    <main className="portal-page account-page">
      <header className="portal-header">
        <Image src="/clipfair-logo.png" width={1404} height={402} alt="ClipFair" className="portal-logo" />
        <Link href="/groups" className="button ghost small"><ArrowLeft size={16} /> Gruppen</Link>
      </header>
      <section className="auth-card account-card">
        <span className="eyebrow">Persönliches Konto</span>
        <h1>Account-Einstellungen</h1>
        <p>Änderungen werden in allen aktiven Gruppen gespiegelt. Historische Einträge bleiben nachvollziehbar.</p>
        {message && <Notice tone="success">{message}</Notice>}
        {error && <Notice tone="warning">{error}</Notice>}
        <form className="stack-form" onSubmit={(event) => void submit(event)}>
          <label className="field"><span>Anzeigename</span><input name="name" defaultValue={user.name} minLength={2} maxLength={80} required /></label>
          <label className="field"><span>E-Mail-Adresse</span><input value={user.email} disabled /><small>Eine E-Mail-Änderung wird später mit Verifizierung ergänzt.</small></label>
          <label className="field">
            <span>TikTok-Benutzername (optional)</span>
            <input
              name="tiktokUsername"
              defaultValue={user.tiktokUsername || ""}
              maxLength={80}
              placeholder="@deinname"
            />
            <small>Wird in deiner Mitgliederansicht und bei deinen Sessions angezeigt.</small>
          </label>
          <label className="field"><span>Avatar-URL (optional)</span><input name="image" type="url" defaultValue={user.image || ""} /></label>
          <label className="field color-field"><span>Profilfarbe</span><input name="color" type="color" defaultValue={user.color} /></label>
          <button className="button" type="submit"><Save size={17} /> Profil speichern</button>
        </form>
      </section>
    </main>
  );
}
