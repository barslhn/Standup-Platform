import type { UserRole } from "@/core/types";
import { setCookie } from "@/lib/cookies";
import { createDemoToken } from "@/lib/demo-token";
import { disconnectSocket } from "@/lib/socket";
import { useAuthStore } from "@/modules/auth/store/useAuthStore";
import { getRedirectPathByToken } from "@/modules/auth/utils/auth-redirect";
import { clearDemoData, demoUser, loadDemoData } from "./demo-data";

export function enterDemo(role: UserRole, reset = false): void {
  if (reset) clearDemoData();
  const data = loadDemoData();
  const token = createDemoToken(role, data.expiresAt);
  disconnectSocket();
  setCookie("auth-token", token, 1 / 24);
  useAuthStore.getState().login(demoUser(role), token);
  // Reload so the new role never reuses query results from the previous session.
  globalThis.location.assign(getRedirectPathByToken(token));
}
