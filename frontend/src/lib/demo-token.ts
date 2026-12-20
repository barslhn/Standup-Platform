import type { UserRole } from "@/core/types";

const PREFIX = "standup-demo:";
export const DEMO_DURATION_MS = 60 * 60 * 1000;

export function isDemoToken(token: string | null | undefined): boolean {
  return !!token?.startsWith(PREFIX);
}

export function createDemoToken(role: UserRole, expiresAt = Date.now() + DEMO_DURATION_MS): string {
  return PREFIX + role + ":" + expiresAt;
}

export function demoExpiresAt(token: string): number {
  return Number(token.split(":")[2]);
}

export function getDemoRole(token: string): UserRole | null {
  if (!isDemoToken(token)) return null;
  const [, role, expiry] = token.split(":");
  if (Number(expiry) <= Date.now() || !Number.isFinite(Number(expiry))) return null;
  return role === "EMPLOYEE" || role === "MANAGER" ? role : null;
}
