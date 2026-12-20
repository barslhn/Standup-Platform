import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import type { CreateDailyUpdateDto, DailyUpdate, UpdateDailyUpdateDto, UpdateStandupPolicyDto, UserRole } from "@/core/types";
import { standupClock, timeToMinutes } from "@/lib/time";
import { demoStats, demoUser, loadDemoData, saveDemoData } from "./demo-data";

function response(config: InternalAxiosRequestConfig, data: unknown, status = 200): AxiosResponse {
  return { data, status, statusText: String(status), headers: {}, config };
}

function fail(config: InternalAxiosRequestConfig, status: number, message: string): never {
  throw new AxiosError(message, AxiosError.ERR_BAD_REQUEST, config, undefined, response(config, { message, statusCode: status }, status));
}

function body<T>(config: InternalAxiosRequestConfig): T {
  return typeof config.data === "string" ? JSON.parse(config.data) as T : config.data as T;
}

export function createDemoAdapter(role: UserRole): AxiosAdapter {
  return async (config) => {
    const data = loadDemoData();
    const user = demoUser(role);
    const isManager = role === "MANAGER";
    const method = config.method?.toLowerCase();
    const path = config.url ?? "";
    const params = config.params ?? {};
    const result = (value: unknown) => response(config, value);
    const list = data.updates.filter((item) => isManager || item.userId === user.id);

    if (path === "/updates/policy") {
      if (method === "get") return result({ data: data.policy });
      if (method === "patch" && isManager) {
        const dto = body<UpdateStandupPolicyDto>(config);
        if (!dto.workingDays.length || timeToMinutes(dto.endTime) < timeToMinutes(dto.startTime)) fail(config, 400, "Invalid working hours.");
        data.policy = { ...data.policy, ...dto, updatedAt: new Date().toISOString() };
        saveDemoData(data);
        return result(data.policy);
      }
      return fail(config, 403, "Not permitted.");
    }

    if (path === "/updates/stats/team" && method === "get") {
      if (!isManager) return fail(config, 403, "Manager access required.");
      return result({ data: demoStats(data, params.date || standupClock().date, params.team) });
    }

    if (path === "/updates/versions/batch" && method === "get") {
      const ids = String(params.ids ?? "").split(",").filter(Boolean);
      return result({ data: Object.fromEntries(ids.filter((id) => list.some((item) => item.id === id)).map((id) => [id, data.versions.filter((version) => version.updateId === id)])) });
    }

    if (path === "/updates" && method === "get") {
      const search = String(params.search ?? "").toLowerCase();
      const filtered = list.filter((item) =>
        (!params.date || item.date === params.date) &&
        (!params.team || item.user?.team === params.team) &&
        (!params.status || item.status === params.status) &&
        (!search || [item.user?.name, item.yesterday, item.today, item.blockers].some((value) => value?.toLowerCase().includes(search))));
      const skip = Number(params.skip ?? 0);
      return result({ data: filtered.slice(skip, skip + Number(params.limit ?? 100)) });
    }

    const match = /^\/updates\/([^/]+)(\/versions)?$/.exec(path);
    if (match && method === "get") {
      const item = list.find((update) => update.id === match[1]);
      if (!item) return fail(config, 404, "Update not found.");
      return result({ data: match[2] ? data.versions.filter((version) => version.updateId === item.id) : item });
    }

    if ((path === "/updates" && method === "post") || (match && !match[2] && method === "patch")) {
      if (isManager) return fail(config, 403, "Employee access required.");
      const existing = match ? list.find((item) => item.id === match[1]) : undefined;
      if (match && !existing) return fail(config, 404, "Update not found.");
      const dto = body<CreateDailyUpdateDto & Partial<UpdateDailyUpdateDto>>(config);
      const clock = standupClock();
      const date = existing?.date ?? dto.date;
      if (date !== clock.date || !data.policy.workingDays.includes(clock.day) || clock.minutes < timeToMinutes(data.policy.startTime) || clock.minutes > timeToMinutes(data.policy.endTime)) return fail(config, 409, "The stand-up form is closed.");
      if (!existing && list.some((item) => item.date === date)) return fail(config, 409, "Already submitted for today.");
      if (existing?.status === "ON_LEAVE") return fail(config, 409, "On Leave updates cannot be edited.");
      if (existing && dto.expectedRevision !== existing.revision) return fail(config, 409, "This update changed on another device. Reload before editing.");
      const status = dto.status ?? existing?.status ?? "ACTIVE";
      const previous = list.filter((item) => item.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
      const hasBlocker = status === "ON_LEAVE" ? !!previous?.hasBlocker : dto.hasBlocker ?? existing?.hasBlocker ?? false;
      const yesterday = status === "ON_LEAVE" ? previous?.today ?? "-" : dto.yesterday ?? existing?.yesterday ?? "";
      const today = status === "ON_LEAVE" ? "On Leave" : dto.today ?? existing?.today ?? "";
      const blockers = hasBlocker ? (status === "ON_LEAVE" ? previous?.blockers : dto.blockers ?? existing?.blockers) ?? null : null;
      if (status === "ACTIVE" && (yesterday.trim().length < 3 || today.trim().length < 3 || (hasBlocker && (blockers?.trim().length ?? 0) < 3))) return fail(config, 400, "Please complete the stand-up fields.");
      const now = new Date().toISOString();
      const update: DailyUpdate = { id: existing?.id ?? crypto.randomUUID(), userId: user.id, user, date,
        yesterday, today, blockers, hasBlocker, status, createdAt: existing?.createdAt ?? now, updatedAt: now, revision: existing ? existing.revision + 1 : 0 };
      if (existing && ["yesterday", "today", "blockers", "hasBlocker", "status"].every((field) => existing[field as keyof DailyUpdate] === update[field as keyof DailyUpdate])) return result(existing);
      if (existing) {
        data.versions.unshift({ id: crypto.randomUUID(), updateId: existing.id, data: existing, changedBy: user.id, changedByUser: user, changedAt: now });
        data.updates = data.updates.map((item) => item.id === update.id ? update : item);
      } else data.updates.unshift(update);
      saveDemoData(data);
      return result(update);
    }

    // A demo request must never fall back to the production API.
    return fail(config, 404, "This action is not available in the demo.");
  };
}
