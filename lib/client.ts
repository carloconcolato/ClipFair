"use client";

import { useCallback, useEffect, useState } from "react";
import { resolveGroupApi, useOptionalGroup } from "@/components/group-context";

export async function requestJson<T>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(resolveGroupApi(url), {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(body?.error || "Die Anfrage ist fehlgeschlagen.");
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function useApi<T>(url: string) {
  const group = useOptionalGroup();
  const resolvedUrl = resolveGroupApi(url, group);
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await requestJson<T>(resolvedUrl));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unbekannter Fehler");
    } finally {
      setLoading(false);
    }
  }, [resolvedUrl]);

  useEffect(() => {
    let cancelled = false;
    requestJson<T>(resolvedUrl)
      .then((value) => {
        if (!cancelled) {
          setData(value);
          setError("");
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(
            caught instanceof Error ? caught.message : "Unbekannter Fehler",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedUrl]);

  return { data, setData, error, loading, reload };
}
