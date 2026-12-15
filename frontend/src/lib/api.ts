const base = "/api";
import type { DashboardData, RecordRow } from "./types";

export async function request<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(base + path, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body: unknown = await res.json();
      if (
        typeof body === "object" &&
        body !== null &&
        "detail" in body &&
        typeof body.detail === "string"
      ) {
        message = body.detail;
      }
    } catch {
      // Keep the status-based fallback message when the response is not JSON.
    }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}
export const api = {
  list: (kind: string, query = "") => request<RecordRow[]>(`/${kind}${query}`),
  create: (kind: string, data: Record<string, unknown>) =>
    request(`/${kind}`, { method: "POST", body: JSON.stringify(data) }),
  update: (kind: string, id: number, data: Record<string, unknown>) =>
    request(`/${kind}/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  remove: (kind: string, id: number) =>
    request(`/${kind}/${id}`, { method: "DELETE" }),
  detail: (kind: string, id: number) =>
    request<RecordRow>(`/${kind}/${id}/detail`),
  dashboard: () => request<DashboardData>("/dashboard"),
};
