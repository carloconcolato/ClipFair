"use client";

import { ArrowRight, Users } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorState, LoadingState } from "@/components/ui";
import { requestJson, useApi } from "@/lib/client";

type InviteInfo = {
  expiresAt: string;
  group: { name: string; imageUrl: string | null };
};

export function InviteClient({ token }: { token: string }) {
  const router = useRouter();
  const invite = useApi<InviteInfo>(`/api/invites/${token}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function accept() {
    setBusy(true);
    setError("");
    try {
      const result = await requestJson<{ group: { slug: string } }>(
        `/api/invites/${token}`,
        { method: "POST" },
      );
      router.replace(`/g/${result.group.slug}`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Beitritt fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card invite-card">
        <Image src="/clipfair-logo.png" width={1404} height={402} alt="ClipFair" className="auth-logo" />
        {invite.loading ? (
          <LoadingState label="Einladung wird geprüft …" />
        ) : invite.error || !invite.data ? (
          <ErrorState message={invite.error || "Einladung nicht gefunden."} />
        ) : (
          <>
            <Users size={36} className="accent" />
            <h1>Einladung zu {invite.data.group.name}</h1>
            <p>
              Mit dem Beitritt siehst du die Gruppeninhalte und besitzt dieselben
              funktionalen Rechte wie alle anderen Mitglieder.
            </p>
            {error && <p className="form-error">{error}</p>}
            <button className="button" disabled={busy} onClick={() => void accept()}>
              {busy ? "Bitte warten …" : "Einladung annehmen"} <ArrowRight size={18} />
            </button>
          </>
        )}
      </section>
    </main>
  );
}
