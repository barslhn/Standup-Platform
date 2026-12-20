import type { DailyUpdate, StandupPolicy, TeamStats, UpdateVersion, User, UserRole } from "@/core/types";
import { standupClock } from "@/lib/time";
import { DEMO_DURATION_MS } from "@/lib/demo-token";

const KEY = "standup-demo-data";
export const demoEmployee: User = { id: "demo-employee", email: "employee@example.test", name: "Demo Employee", role: "EMPLOYEE", team: "FULL_STACK_DEVELOPER" };
export const demoManager: User = { id: "demo-manager", email: "manager@example.test", name: "Demo Manager", role: "MANAGER" };
const alex: User = { id: "demo-alex", email: "alex@example.test", name: "Alex Morgan", role: "EMPLOYEE", team: "FULL_STACK_DEVELOPER" };
const sam: User = { id: "demo-sam", email: "sam@example.test", name: "Sam Taylor", role: "EMPLOYEE", team: "MOBILE" };
const jordan: User = { id: "demo-jordan", email: "jordan@example.test", name: "Jordan Lee", role: "EMPLOYEE", team: "UI_UX" };
const users = [demoEmployee, alex, sam, jordan, demoManager];

export function demoUser(role: UserRole): User {
  return role === "MANAGER" ? demoManager : demoEmployee;
}

export interface DemoData {
  expiresAt: number;
  updates: DailyUpdate[];
  versions: UpdateVersion[];
  policy: StandupPolicy;
}

function seed(): DemoData {
  const date = standupClock().date;
  const now = new Date().toISOString();
  const report = (user: User, yesterday: string, today: string, blockers: string | null): DailyUpdate => ({
    id: crypto.randomUUID(), userId: user.id, user, date, yesterday, today, blockers,
    hasBlocker: !!blockers, status: "ACTIVE", createdAt: now, updatedAt: now, revision: 0,
  });
  const sample = report(sam, "Fixed the notification layout", "Test notifications on mobile", "Waiting for API access");
  const previousDate = new Date(Date.parse(date + "T00:00:00Z") - 86400000).toISOString().slice(0, 10);
  const previous = { ...report(demoEmployee, "Reviewed the API contracts", "Implement stand-up validation", null), date: previousDate };
  const edited = { ...sample, today: "Test notifications and resolve API access", revision: 1, updatedAt: new Date(Date.now() + 1).toISOString() };
  return {
    expiresAt: Date.now() + DEMO_DURATION_MS,
    updates: [report(alex, "Implemented the daily update API", "Write integration tests", null), edited, { ...report(jordan, "-", "On Leave", null), status: "ON_LEAVE" }, previous],
    versions: [{ id: crypto.randomUUID(), updateId: sample.id, data: sample, changedBy: sam.id, changedByUser: sam, changedAt: edited.updatedAt }],
    policy: { id: 1, workingDays: [0, 1, 2, 3, 4, 5, 6], startTime: "00:00", endTime: "23:59", lateStart: "09:00", lateAfter: "09:30", updatedAt: now },
  };
}

export function saveDemoData(data: DemoData): void {
  sessionStorage.setItem(KEY, JSON.stringify(data));
}

export function loadDemoData(): DemoData {
  const raw = sessionStorage.getItem(KEY);
  if (raw) {
    try {
      const data = JSON.parse(raw) as DemoData;
      if (data.expiresAt > Date.now()) return data;
    } catch {
      // Replace an unreadable or expired temporary session.
    }
  }
  const data = seed();
  saveDemoData(data);
  return data;
}

export function clearDemoData(): void {
  sessionStorage.removeItem(KEY);
}

export function demoStats(data: DemoData, date: string, team?: string): TeamStats {
  const employees = users.filter((user) => user.role === "EMPLOYEE" && (!team || user.team === team));
  const managers = users.filter((user) => user.role === "MANAGER");
  const updates = data.updates.filter((item) => item.date === date && employees.some((user) => user.id === item.userId));
  const missing = employees.filter((user) => !updates.some((item) => item.userId === user.id));
  const blockerCount = updates.filter((item) => item.hasBlocker).length;
  return {
    date, team: team || "ALL", totalEmployees: employees.length, totalManagers: managers.length,
    totalUsers: employees.length + managers.length, submittedCount: updates.length, missingCount: missing.length,
    blockerCount, onLeaveCount: updates.filter((item) => item.status === "ON_LEAVE").length,
    editedCount: updates.filter((item) => item.revision > 0).length,
    blockerRate: updates.length ? Number((blockerCount / updates.length * 100).toFixed(1)) : 0,
    employeeUsers: employees, managerUsers: managers, missingUsers: missing,
  };
}
