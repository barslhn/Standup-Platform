"use client";

import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import type { NewBlockerEvent, UpdateChangedEvent } from "@/common/hooks/useSocket";
import { summarizeActivity, toActivity, type LiveActivity } from "./activity";
import { useManagerActivityStore } from "./activity-store";

const BATCH_WINDOW = 800;
const TOAST_ID = "manager-live-activity";

export function useLiveActivity({
  enabled, viewing, refresh, openNotifications,
}: {
  enabled: boolean;
  viewing: boolean;
  refresh: () => void;
  openNotifications: () => void;
}) {
  const pending = useRef(new Map<string, LiveActivity>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callbacks = useRef({ refresh, openNotifications });
  useEffect(() => { callbacks.current = { refresh, openNotifications }; }, [refresh, openNotifications]);

  useEffect(() => {
    if (viewing) useManagerActivityStore.getState().markRead();
  }, [viewing]);

  useEffect(() => {
    const batch = pending.current;
    return () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      batch.clear();
      toast.dismiss(TOAST_ID);
      useManagerActivityStore.getState().reset();
    };
  }, [enabled]);

  return useCallback((event: NewBlockerEvent | UpdateChangedEvent) => {
    if (!enabled) return;
    const activity = useManagerActivityStore.getState().record(toActivity(event, viewing));
    if (!activity) return;
    pending.current.set(activity.key, activity);
    if (timer.current) return;
    timer.current = setTimeout(() => {
      const items = Array.from(pending.current.values());
      pending.current.clear();
      timer.current = null;
      if (!items.length) return;
      callbacks.current.refresh();
      const summary = summarizeActivity(items);
      const notify = summary.critical ? toast.warning : toast.info;
      notify(summary.title, {
        id: TOAST_ID,
        description: summary.description,
        duration: summary.critical ? 7000 : 4500,
        action: { label: "View", onClick: () => callbacks.current.openNotifications() },
      });
    }, BATCH_WINDOW);
  }, [enabled, viewing]);
}
