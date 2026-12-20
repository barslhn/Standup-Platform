import type { NewBlockerEvent, UpdateChangedEvent } from "@/common/hooks/useSocket";

export interface LiveActivity {
  key: string;
  updateId: string;
  name: string;
  date: string;
  action?: "create" | "patch";
  blocker: boolean;
  receivedAt: number;
  read: boolean;
}

export function toActivity(event: NewBlockerEvent | UpdateChangedEvent, read = false, now = Date.now()): LiveActivity {
  return {
    key: event.updateId + ":" + (event.revision ?? event.date),
    updateId: event.updateId, date: event.date, name: event.user?.name ?? "Unknown employee",
    action: "action" in event ? event.action : undefined,
    blocker: !("action" in event),
    receivedAt: now, read,
  };
}

export function mergeActivity(previous: LiveActivity | undefined, incoming: LiveActivity): LiveActivity {
  if (!previous) return incoming;
  return {
    ...previous,
    name: incoming.name === "Unknown employee" ? previous.name : incoming.name,
    action: incoming.action ?? previous.action,
    blocker: previous.blocker || incoming.blocker,
    read: incoming.read,
    receivedAt: incoming.receivedAt,
  };
}

export function isNewActivity(previous: LiveActivity | undefined, incoming: LiveActivity): boolean {
  return !previous || (!!incoming.action && previous.action !== incoming.action) || (incoming.blocker && !previous.blocker);
}

export function activityLabel(item: LiveActivity): string {
  if (item.blocker) return "Critical blocker reported";
  return item.action === "patch" ? "Stand-up edited" : "Stand-up submitted";
}

export function summarizeActivity(items: LiveActivity[]) {
  const submissions = items.filter((item) => item.action === "create").length;
  const edits = items.filter((item) => item.action === "patch").length;
  const blockers = items.filter((item) => item.blocker).length;
  const parts = [
    submissions && `${submissions} new submission${submissions === 1 ? "" : "s"}`,
    edits && `${edits} edit${edits === 1 ? "" : "s"}`,
    blockers && `${blockers} critical blocker${blockers === 1 ? "" : "s"}`,
  ].filter(Boolean).join(" · ");
  return {
    title: items.length === 1 ? activityLabel(items[0]) : `${items.length} stand-up updates`,
    description: items.length === 1 ? items[0].name : parts,
    critical: blockers > 0,
  };
}
