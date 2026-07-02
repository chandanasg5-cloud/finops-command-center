"use client";
import { useCallback, useEffect, useState } from "react";

export type ReviewStatus = "reviewed" | "dismissed";

const KEY = "finops.anomalyReview.v1";
const EVENT = "finops:review-changed";

function read(): Record<string, ReviewStatus> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function useAnomalyReview() {
  const [statuses, setStatuses] = useState<Record<string, ReviewStatus>>({});
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const sync = () => setStatuses(read());
    sync();
    setHydrated(true);
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setStatus = useCallback((id: string, status: ReviewStatus | null) => {
    const next = read();
    if (status) next[id] = status;
    else delete next[id];
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }, []);

  const clearAll = useCallback(() => {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { statuses, hydrated, setStatus, clearAll };
}
