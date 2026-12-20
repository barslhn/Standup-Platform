import { create } from "zustand";
import { mergeActivity, isNewActivity, type LiveActivity } from "./activity";

interface ActivityState {
  items: LiveActivity[];
  unread: number;
  record: (incoming: LiveActivity) => LiveActivity | null;
  markRead: () => void;
  reset: () => void;
}

export const useManagerActivityStore = create<ActivityState>((set, get) => ({
  items: [],
  unread: 0,
  record: (incoming) => {
    const previous = get().items.find((entry) => entry.key === incoming.key);
    if (!isNewActivity(previous, incoming)) return null;
    const merged = mergeActivity(previous, incoming);
    set((state) => ({
      items: [merged, ...state.items.filter((entry) => entry.key !== merged.key)].slice(0, 50),
      unread: Math.max(0, state.unread + (merged.read ? 0 : 1) - (previous && !previous.read ? 1 : 0)),
    }));
    return merged;
  },
  markRead: () => set((state) => ({ items: state.items.map((entry) => ({ ...entry, read: true })), unread: 0 })),
  reset: () => set({ items: [], unread: 0 }),
}));
