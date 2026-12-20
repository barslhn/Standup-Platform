"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { useAuthStore } from "@/modules/auth/store/useAuthStore";
import { useSocket } from "@/common/hooks/useSocket";
import { deleteCookie } from "@/lib/cookies";
import { getTokenRole } from "@/lib/jwt";
import { updateKeys } from "@/modules/daily-updates/hooks/useUpdates";
import { useLiveActivity } from "@/modules/manager/notifications/useLiveActivity";
import { standupClock } from "@/lib/time";
import { demoExpiresAt, isDemoToken } from "@/lib/demo-token";
import { clearDemoData } from "@/modules/demo/demo-data";
import { enterDemo } from "@/modules/demo/demo-session";
import { Button } from "@/components/ui/button";

export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { token, _hasHydrated } = useAuthStore();
  const role = token ? getTokenRole(token) : null;
  const isDemo = isDemoToken(token);

  const receiveActivity = useLiveActivity({
    enabled: _hasHydrated && role === "MANAGER",
    viewing: pathname === "/manager/notifications",
    refresh: () => { void queryClient.invalidateQueries({ queryKey: updateKeys.all }); },
    openNotifications: () => router.push("/manager/notifications"),
  });

  function previewNotifications() {
    const date = standupClock().date;
    const names = ["Alex Morgan", "Sam Taylor", "Jordan Lee", "Casey Miller", "Robin Chen", "Jamie Patel", "Morgan Reed", "Avery Kim", "Riley Brooks", "Taylor Nguyen"];
    const previewId = crypto.randomUUID();
    for (let index = 0; index < 10; index++) {
      const user = { name: names[index] };
      const updateId = `${previewId}-${index}`;
      receiveActivity({ updateId, revision: 0, user, date, action: index < 8 ? "create" : "patch", hasBlocker: index === 0 });
      if (index === 0) receiveActivity({ updateId, revision: 0, user, date, blockers: "Sample blocker" });
    }
  }

  useSocket({
    token,
    enabled: _hasHydrated && !!token && !isDemo,
    onConnect: () => { void queryClient.invalidateQueries({ queryKey: updateKeys.all }); },
    onNewBlocker: receiveActivity,
    onUpdateChanged: (payload) => {
      if (role === "MANAGER") receiveActivity(payload);
      else void queryClient.invalidateQueries({ queryKey: updateKeys.all });
    },
  });

  useEffect(() => {
    if (!_hasHydrated) return;

    if (!token || !role) {
      deleteCookie("auth-token");
      router.replace("/login");
    }
  }, [_hasHydrated, token, role, pathname, router]);

  useEffect(() => {
    if (!token || !isDemo) return;
    const timer = window.setTimeout(() => {
      clearDemoData();
      useAuthStore.getState().logout();
      deleteCookie("auth-token");
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login");
    }, Math.max(0, demoExpiresAt(token) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [token, isDemo]);

  if (!_hasHydrated) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-muted border-t-foreground" />
      </div>
    );
  }

  if (!token || !role) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-muted border-t-foreground" />
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden bg-muted/30 p-3">
      <div className="flex h-full overflow-hidden rounded-2xl bg-background/70 shadow-sm">
        <div className="hidden w-64 shrink-0 bg-muted/20 p-3 md:block">
          <Sidebar />
        </div>
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="md:hidden"><Header /></div>
          {isDemo && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b bg-muted/40 px-4 py-2.5 text-sm">
              <div>
                <p className="font-medium">Demo workspace</p>
                <p className="text-xs text-muted-foreground">Sample data in this browser only. Resets on sign out or after one hour.</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => enterDemo(role === "MANAGER" ? "EMPLOYEE" : "MANAGER")}>
                Switch to {role === "MANAGER" ? "Employee" : "Manager"}
              </Button>
              {role === "MANAGER" && (
                <Button size="sm" variant="ghost" onClick={previewNotifications}>Preview 10 sample alerts</Button>
              )}
            </div>
          )}
          <main className="flex-1 overflow-y-auto p-3 md:p-4">
            <div className="w-full rounded-xl bg-background p-4 shadow-sm md:p-5">
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
