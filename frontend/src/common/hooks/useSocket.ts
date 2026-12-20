"use client";

import { useEffect, useRef } from "react";
import { getSocket } from "@/lib/socket";

export interface NewBlockerEvent {
  updateId: string;
  revision?: number;
  user?: {
    id?: string;
    name?: string;
    email?: string;
  };
  blockers?: string | null;
  date: string;
}

export interface UpdateChangedEvent {
  action: "create" | "patch";
  updateId: string;
  revision?: number;
  user?: {
    id?: string;
    name?: string;
    email?: string;
  };
  date: string;
  hasBlocker: boolean;
}

interface UseSocketOptions {
  token?: string | null;
  enabled?: boolean;
  onNewBlocker?: (payload: NewBlockerEvent) => void;
  onUpdateChanged?: (payload: UpdateChangedEvent) => void;
  onConnect?: () => void;
}

export function useSocket({
  token,
  enabled = true,
  onNewBlocker,
  onUpdateChanged,
  onConnect,
}: UseSocketOptions) {
  const callbacks = useRef({ onNewBlocker, onUpdateChanged, onConnect });
  useEffect(() => {
    callbacks.current = { onNewBlocker, onUpdateChanged, onConnect };
  }, [onNewBlocker, onUpdateChanged, onConnect]);
  useEffect(() => {
    if (!enabled || !token) {
      return;
    }

    const socket = getSocket(token);

    const handleNewBlocker = (payload: NewBlockerEvent) => {
      callbacks.current.onNewBlocker?.(payload);
    };

    const handleUpdateChanged = (payload: UpdateChangedEvent) => {
      callbacks.current.onUpdateChanged?.(payload);
    };

    const handleConnect = () => callbacks.current.onConnect?.();
    socket.on("connect", handleConnect);
    socket.on("new_blocker", handleNewBlocker);
    socket.on("update_changed", handleUpdateChanged);

    if (!socket.connected) {
      socket.connect();
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("new_blocker", handleNewBlocker);
      socket.off("update_changed", handleUpdateChanged);
    };
  }, [enabled, token]);
}
