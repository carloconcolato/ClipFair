"use client";

import {
  AlertCircle,
  Check,
  ChevronRight,
  LoaderCircle,
  X,
} from "lucide-react";
import Link from "@/components/group-link";
import type { ReactNode } from "react";
import type {
  ClipStatus,
  Person,
  ProgressPart,
  SessionView,
} from "@/lib/types";

export const clipStatusLabels: Record<ClipStatus, string> = {
  PLANNED: "Geplant",
  RECORDED: "Aufgenommen",
  EDITING: "In Bearbeitung",
  READY: "Bereit zum Posten",
  PUBLISHED: "Veröffentlicht",
  DISCARDED: "Verworfen",
};

export const sessionStatusLabels: Record<SessionView["status"], string> = {
  DRAFT: "Entwurf",
  ACTIVE: "Aktiv",
  RECORDING_COMPLETE: "Aufnahme abgeschlossen",
  PUBLICATION_COMPLETE: "Veröffentlichung abgeschlossen",
  ENDED: "Beendet",
  ARCHIVED: "Archiviert",
};

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action && <div className="page-action">{action}</div>}
    </header>
  );
}

export function Avatar({
  person,
  size = "md",
}: {
  person: Pick<Person, "name" | "color" | "avatarUrl">;
  size?: "sm" | "md" | "lg";
}) {
  const initials = person.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return person.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={`avatar avatar-${size}`} src={person.avatarUrl} alt="" />
  ) : (
    <span
      className={`avatar avatar-${size}`}
      style={{ backgroundColor: person.color }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

export function StatusBadge({
  status,
}: {
  status: ClipStatus | SessionView["status"];
}) {
  const label =
    status in clipStatusLabels
      ? clipStatusLabels[status as ClipStatus]
      : sessionStatusLabels[status as SessionView["status"]];
  return <span className={`status-badge status-${status.toLowerCase()}`}>{label}</span>;
}

export function ProgressBar({
  label,
  progress,
}: {
  label: string;
  progress: ProgressPart;
}) {
  const percent =
    progress.total === 0
      ? 0
      : Math.round((progress.current / progress.total) * 100);
  return (
    <div className="progress-block">
      <div className="progress-label">
        <span>
          {progress.complete && <Check size={14} aria-hidden="true" />} {label}
        </span>
        <strong>
          {progress.current}/{progress.total}
        </strong>
      </div>
      <div className="progress-track" aria-label={`${label}: ${percent} Prozent`}>
        <span style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export function SessionProgress({ session }: { session: SessionView }) {
  return (
    <div className="progress-grid">
      <ProgressBar label="Zuteilung" progress={session.progress.allocation} />
      <ProgressBar label="Aufnahme" progress={session.progress.recording} />
      <ProgressBar label="Veröffentlichung" progress={session.progress.publication} />
    </div>
  );
}

export function SessionCard({ session }: { session: SessionView }) {
  return (
    <Link href={`/sessions/${session.id}`} className="card session-card">
      <div className="card-topline">
        <span className="muted">
          {formatDate(session.date)} · {session.game.name}
        </span>
        <StatusBadge status={session.status} />
      </div>
      <div className="session-title-row">
        <div>
          <h3>{session.title}</h3>
          <p>
            {session.participants.length} Personen · {session.rounds}{" "}
            {session.rounds === 1 ? "Runde" : "Runden"}
          </p>
        </div>
        <ChevronRight size={20} aria-hidden="true" />
      </div>
      <SessionProgress session={session} />
    </Link>
  );
}

export function LoadingState({ label = "Daten werden geladen …" }: { label?: string }) {
  return (
    <div className="state-card" role="status">
      <LoaderCircle className="spin" size={24} />
      <p>{label}</p>
    </div>
  );
}

export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <div className="state-card error-state" role="alert">
      <AlertCircle size={24} />
      <p>{message}</p>
      {retry && (
        <button className="button secondary small" onClick={retry}>
          Erneut versuchen
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: ReactNode;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      {icon}
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}

export function Modal({
  open,
  title,
  children,
  onClose,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="modal-title">{title}</h2>
          <button className="icon-button" onClick={onClose} aria-label="Dialog schließen">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Notice({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "warning" | "success";
}) {
  return <div className={`notice notice-${tone}`}>{children}</div>;
}

export function formatDate(value: string | Date, withTime = false) {
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(new Date(value));
}
