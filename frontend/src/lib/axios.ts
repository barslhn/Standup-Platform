import axios, { AxiosError } from "axios";
import { getDemoRole, isDemoToken } from "@/lib/demo-token";
import { createDemoAdapter } from "@/modules/demo/demo-adapter";
import { config } from "@/core/config";
import { useAuthStore } from "@/modules/auth/store/useAuthStore";

export const api = axios.create({
  baseURL: config.NEXT_PUBLIC_API_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((req) => {
  const token = useAuthStore.getState().token;
  if (isDemoToken(token)) {
    // Public login and account-recovery requests still use real authentication,
    // without sending the local demo marker as an authorization credential.
    if (req.url?.startsWith("/auth/")) return req;
    const role = getDemoRole(token!);
    if (!role) throw new AxiosError("Demo expired. Please start a new demo.");
    req.adapter = createDemoAdapter(role);
    req.withCredentials = false;
    return req;
  }
  if (token) {
    req.headers.Authorization = `Bearer ${token}`;
  }
  return req;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("auth-storage");
      if (typeof globalThis !== "undefined" && globalThis.window && globalThis.window.location.pathname !== "/login") {
        globalThis.window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);