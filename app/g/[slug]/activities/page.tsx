"use client";

import { Activity, Clock3 } from "lucide-react";
import { EmptyState, ErrorState, LoadingState, PageHeader, formatDate } from "@/components/ui";
import { useApi } from "@/lib/client";

type ActivityData = {
  items: Array<{
    id: string;
    action: string;
    description: string;
    createdAt: string;
    actor: { displayName: string; color: string } | null;
  }>;
  nextCursor: string | null;
};

export default function ActivitiesPage() {
  const { data, loading, error, reload } = useApi<ActivityData>("/api/activities");
  return (
    <>
      <PageHeader
        eyebrow="Nachvollziehbarkeit"
        title="Aktivitäten"
        description="Unveränderliche Gruppenhistorie für Beitritte, Sessions, Clips, Spiele und Gemeinschaftsaktionen."
      />
      {loading ? (
        <LoadingState label="Aktivitäten werden geladen …" />
      ) : error ? (
        <ErrorState message={error} retry={reload} />
      ) : data?.items.length ? (
        <ol className="activity-list">
          {data.items.map((item) => (
            <li className="card activity-item" key={item.id}>
              <span className="activity-icon"><Activity size={17} /></span>
              <div>
                <p>{item.description}</p>
                <small>
                  <Clock3 size={13} /> {formatDate(item.createdAt, true)}
                  {item.actor ? ` · ${item.actor.displayName}` : ""}
                </small>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState title="Noch keine Aktivitäten" text="Neue Gruppenaktionen erscheinen hier automatisch." />
      )}
    </>
  );
}
