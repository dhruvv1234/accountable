import { describe, it, expect } from "vitest";
import {
  money,
  percent,
  localDate,
  overdue,
  empty,
  pipelineTotals,
  newestFirst,
  filterContacts,
  searchRecords,
  sortRecords,
} from "./format";
describe("shared display and view models", () => {
  it("formats money, percentages, dates, overdue labels, and empty values", () => {
    expect(money(12500)).toBe("$12,500");
    expect(percent(0.255)).toBe("26%");
    expect(localDate("2026-12-14")).toBe("Dec 14, 2026");
    expect(overdue("2026-12-13", "2026-12-14")).toBe(true);
    expect(overdue("2026-12-14", "2026-12-14")).toBe(false);
    expect(empty("")).toBe("—");
  });
  it("excludes closed deals and sorts positions stably", () => {
    const result = pipelineTotals([
      { id: 4, stage: "New", value: 100, probability: 0.1, position: 2 },
      { id: 2, stage: "New", value: 100, probability: 0.1, position: 1 },
      { id: 3, stage: "Won", value: 900, probability: 1 },
    ]);
    expect(result.value).toBe(200);
    expect(result.expected).toBe(20);
    expect(result.stages[0].deals.map((d) => d.id)).toEqual([2, 4]);
  });
  it("orders activity newest first without mutating input", () => {
    const rows = [{ occurred_at: "2026-01-01" }, { occurred_at: "2026-01-03" }];
    expect(newestFirst(rows)[0].occurred_at).toBe("2026-01-03");
    expect(rows[0].occurred_at).toBe("2026-01-01");
  });
  it("searches and sorts records and filters contact statuses for empty and populated data", () => {
    const rows = [
      { name: "Northstar", status: "Lead", value: 100 },
      { name: "Brightpath", status: "Customer", value: 20 },
    ];
    expect(searchRecords(rows, "NORTH").map((x) => x.name)).toEqual([
      "Northstar",
    ]);
    expect(searchRecords([], "anything")).toEqual([]);
    expect(sortRecords(rows, "value").map((x) => x.value)).toEqual([20, 100]);
    expect(filterContacts(rows, "Lead").map((x) => x.name)).toEqual([
      "Northstar",
    ]);
    expect(filterContacts(rows, "Qualified")).toEqual([]);
    expect(filterContacts([], "Lead")).toEqual([]);
  });
});
