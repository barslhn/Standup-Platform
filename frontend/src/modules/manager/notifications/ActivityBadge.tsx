"use client";

import { useManagerActivityStore } from "./activity-store";

export function ActivityBadge() {
  const unread = useManagerActivityStore((state) => state.unread);
  if (!unread) return null;
  return (
    <span aria-label={`${unread} unread updates`} className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
      {unread > 99 ? "99+" : unread}
    </span>
  );
}
