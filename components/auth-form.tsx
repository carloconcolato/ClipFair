"use client";

import { Eye, EyeOff, LogIn, UserPlus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

function authMessage(error: { code?: string; message?: string } | null) {
  if (!error) return "";
  const code = error.code || "";
  if (code.includes("INVALID_EMAIL_OR_PASSWORD")) {
    return "E-Mail-Adresse oder Passwort sind nicht korrekt.";
  }
  if (code.includes("USER_ALREADY_EXISTS")) {
    return "Für diese E-Mail-Adresse existiert bereits ein Konto.";
  }
  if (code.includes("PASSWORD_TOO_SHORT")) {
    return "Das Passwort muss mindestens 10 Zeichen lang sein.";
  }
  if (code.includes("TOO_MANY_REQUESTS")) {
    return "Zu viele Versuche. Bitte warte kurz und versuche es erneut.";
  }
  return error.message || "Die Anmeldung ist fehlgeschlagen.";
}

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const register = mode === "register";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") || "").trim().toLowerCase();
    const password = String(data.get("password") || "");
    const result = register
      ? await authClient.signUp.email({
          name: String(data.get("name") || "").trim(),
          email,
          password,
        })
      : await authClient.signIn.email({ email, password });
    setBusy(false);
    if (result.error) {
      setError(authMessage(result.error));
      return;
    }
    const next = searchParams.get("next");
    router.replace(next?.startsWith("/") ? next : "/groups");
    router.refresh();
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Image
          src="/clipfair-logo.png"
          alt="ClipFair"
          width={1404}
          height={402}
          className="auth-logo"
          priority
        />
        <div className="auth-copy">
          <span className="eyebrow">{register ? "Konto erstellen" : "Willkommen"}</span>
          <h1>{register ? "Gemeinsam fair aufnehmen" : "Schön, dass du da bist"}</h1>
          <p>
            {register
              ? "Erstelle dein persönliches Konto und tritt privaten Gruppen bei."
              : "Melde dich an, um deine Gruppen und Clips zu öffnen."}
          </p>
        </div>
        <form
          method="post"
          onSubmit={(event) => void submit(event)}
          className="stack-form"
        >
          {register && (
            <label className="field">
              <span>Anzeigename</span>
              <input
                name="name"
                autoComplete="name"
                minLength={2}
                maxLength={80}
                required
                autoFocus
              />
            </label>
          )}
          <label className="field">
            <span>E-Mail-Adresse</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              autoFocus={!register}
            />
          </label>
          <label className="field">
            <span>Passwort</span>
            <span className="password-field">
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={register ? "new-password" : "current-password"}
                minLength={10}
                maxLength={128}
                required
              />
              <button
                type="button"
                aria-label={showPassword ? "Passwort verbergen" : "Passwort anzeigen"}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
            {register && <small>Mindestens 10 Zeichen</small>}
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button" disabled={busy} type="submit">
            {register ? <UserPlus size={18} /> : <LogIn size={18} />}
            {busy
              ? "Bitte warten …"
              : register
                ? "Konto erstellen"
                : "Anmelden"}
          </button>
        </form>
        <p className="auth-switch">
          {register ? "Du hast bereits ein Konto?" : "Noch nicht dabei?"}{" "}
          <Link href={register ? "/login" : "/register"}>
            {register ? "Anmelden" : "Jetzt registrieren"}
          </Link>
        </p>
      </section>
    </main>
  );
}
