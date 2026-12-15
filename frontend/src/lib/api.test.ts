import { afterEach, describe, it, expect, vi } from "vitest";
import { request } from "./api";
afterEach(() => vi.unstubAllGlobals());
describe("API request states", () => {
  it("returns successful JSON responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ id: 4 }),
      }),
    );
    await expect(request("/organizations")).resolves.toEqual({ id: 4 });
  });
  it("surfaces validation and server errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 422,
          json: async () => ({ detail: "Name is required" }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          json: async () => ({ detail: "Database unavailable" }),
        }),
    );
    await expect(request("/contacts")).rejects.toThrow("Name is required");
    await expect(request("/deals")).rejects.toThrow("Database unavailable");
  });
});
