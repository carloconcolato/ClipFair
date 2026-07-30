import { describe, expect, it } from "vitest";
import {
  assessFairness,
  calculateTotalClips,
  canRemoveLastRound,
  canReroll,
  createFairRound,
  createFairRounds,
  deriveSessionStatus,
  getPersonStatistics,
  getSessionProgress,
  type DomainClip,
} from "@/lib/domain";

const people = ["anna", "ben", "cleo", "david", "ella"];

describe("Clip-Berechnung und faire Runden", () => {
  it("berechnet die Gesamtzahl aus Personen und Runden", () => {
    expect(calculateTotalClips(5, 1)).toBe(5);
    expect(calculateTotalClips(4, 2)).toBe(8);
    expect(calculateTotalClips(3, 2)).toBe(6);
  });

  it("erzeugt pro Runde jede Person exakt einmal", () => {
    const clips = createFairRounds(people, 2, () => 0.25);
    expect(clips).toHaveLength(10);
    for (const round of [1, 2]) {
      const assignments = clips
        .filter((clip) => clip.round === round)
        .map((clip) => clip.personId);
      expect(new Set(assignments)).toEqual(new Set(people));
    }
    expect(assessFairness(people, clips, 2).fair).toBe(true);
  });

  it("liefert mit derselben Zufallsquelle eine stabile Reihenfolge", () => {
    const first = createFairRound(people, 1, 1, () => 0.5);
    const second = createFairRound(people, 1, 1, () => 0.5);
    expect(second).toEqual(first);
  });
});

describe("Rundenregeln", () => {
  const planned = createFairRounds(people.slice(0, 3), 2, () => 0.3);

  it("erlaubt das Entfernen einer unbenutzten letzten Runde", () => {
    expect(canRemoveLastRound(planned, 2)).toBe(true);
  });

  it("blockiert eine bereits verwendete letzte Runde", () => {
    const used: DomainClip[] = planned.map((clip) => ({
      ...clip,
      status:
        clip.round === 2 && clip.sequence === 4 ? "RECORDED" : "PLANNED",
    }));
    expect(canRemoveLastRound(used, 2)).toBe(false);
    expect(canReroll(used)).toBe(false);
  });
});

describe("Verwerfen, Fortschritt und Statistik", () => {
  const base: DomainClip[] = [
    { id: "a", personId: "anna", round: 1, sequence: 1, status: "DISCARDED" },
    { id: "b", personId: "anna", round: 1, sequence: 3, status: "PLANNED" },
    { id: "c", personId: "ben", round: 1, sequence: 2, status: "PUBLISHED" },
  ];

  it("ignoriert verworfene Clips und berücksichtigt den Ersatz", () => {
    const fairness = assessFairness(["anna", "ben"], base, 1);
    expect(fairness.fair).toBe(true);
    expect(fairness.activeCount).toBe(2);
    expect(fairness.counts).toEqual({ anna: 1, ben: 1 });
  });

  it("berechnet getrennte Session-Fortschritte", () => {
    const progress = getSessionProgress(["anna", "ben"], base, 1);
    expect(progress.allocation.complete).toBe(true);
    expect(progress.recording).toEqual({ complete: false, current: 1, total: 2 });
    expect(progress.publication).toEqual({
      complete: false,
      current: 1,
      total: 2,
    });
    expect(deriveSessionStatus(base, false)).toBe("ACTIVE");
  });

  it("berechnet die Personenstatistik ohne verworfene Clips", () => {
    const statistics = getPersonStatistics(["s1", "s2"], [
      ...base.filter((clip) => clip.personId === "anna"),
      {
        id: "d",
        personId: "anna",
        round: 1,
        sequence: 4,
        status: "EDITING",
      },
      {
        id: "e",
        personId: "anna",
        round: 1,
        sequence: 5,
        status: "READY",
      },
      {
        id: "f",
        personId: "anna",
        round: 1,
        sequence: 6,
        status: "PUBLISHED",
      },
    ]);
    expect(statistics).toEqual({
      sessions: 2,
      entitlements: 4,
      usableRecorded: 3,
      editing: 1,
      ready: 1,
      published: 1,
      missingRecordings: 1,
      unpublishedUsable: 2,
    });
  });
});
