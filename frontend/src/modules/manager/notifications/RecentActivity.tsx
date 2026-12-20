"use client";

import Link from "next/link";
import { Bell, AlertTriangle, ClipboardCheck, Pencil } from "lucide-react";
import { useManagerActivityStore } from "./activity-store";
import { activityLabel } from "./activity";

export function RecentActivity() {
  const items = useManagerActivityStore((state) => state.items);
  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold"><Bell className="h-4 w-4" /> Recent live activity</h2>
          <p className="mt-1 text-xs text-muted-foreground">Updates received during this session.</p>
        </div>
        <Link href="/manager/updates" className="text-xs font-medium underline underline-offset-4">View stand-ups</Link>
      </div>
      {items.length ? (
        <ul className="max-h-72 divide-y overflow-y-auto">
          {items.map((item) => {
            const Icon = item.blocker ? AlertTriangle : item.action === "patch" ? Pencil : ClipboardCheck;
            return (
              <li key={item.key} className="flex items-center gap-3 py-2.5">
                <div className={`rounded-lg p-2 ${item.blocker ? "bg-red-500/10 text-red-600 dark:text-red-400" : "bg-muted text-muted-foreground"}`}><Icon className="h-4 w-4" /></div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{activityLabel(item)}</p>
                </div>
                <time dateTime={new Date(item.receivedAt).toISOString()} className="shrink-0 text-xs text-muted-foreground">
                  {new Date(item.receivedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </time>
              </li>
            );
          })}
        </ul>
      ) : <p className="py-3 text-sm text-muted-foreground">No live updates received yet.</p>}
    </section>
  );
}
