export const money = (value: number | null | undefined) =>
  value == null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }).format(value);
export const percent = (value: number | null | undefined) =>
  value == null ? "—" : `${Math.round(value * 100)}%`;
export const localDate = (value: string | null | undefined) =>
  value
    ? new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`))
    : "—";
export const overdue = (
  value: string | null | undefined,
  today = new Date().toISOString().slice(0, 10),
) => Boolean(value && value.slice(0, 10) < today);
export const empty = (value: unknown) =>
  value === null || value === undefined || value === "" ? "—" : String(value);
export const stages = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
];
export const probabilities: Record<string, number> = {
  New: 0.1,
  Qualified: 0.25,
  Proposal: 0.5,
  Negotiation: 0.75,
  Won: 1,
  Lost: 0,
};
type PipelineDeal = {
  id: number;
  stage: string;
  value: number;
  probability: number;
  position?: number;
};
export function pipelineTotals<T extends PipelineDeal>(deals: T[]) {
  const open = deals.filter((d) => !["Won", "Lost"].includes(d.stage));
  return {
    value: open.reduce((s, d) => s + d.value, 0),
    expected: Math.round(open.reduce((s, d) => s + d.value * d.probability, 0)),
    stages: stages.slice(0, 4).map((stage) => {
      const rows = open.filter((d) => d.stage === stage);
      return {
        stage,
        value: rows.reduce((s, d) => s + d.value, 0),
        expected: Math.round(
          rows.reduce((s, d) => s + d.value * d.probability, 0),
        ),
        deals: rows.sort(
          (a, b) => (a.position ?? 0) - (b.position ?? 0) || a.id - b.id,
        ),
      };
    }),
  };
}
export const newestFirst = <T extends { occurred_at?: string }>(items: T[]) =>
  [...items].sort((a, b) =>
    String(b.occurred_at).localeCompare(String(a.occurred_at)),
  );
export const filterContacts = <T extends { status?: string }>(
  items: T[],
  status = "",
) => (status ? items.filter((item) => item.status === status) : items);
export const searchRecords = <T extends object>(items: T[], query = "") => {
  const q = query.trim().toLocaleLowerCase();
  return q
    ? items.filter((item) =>
        Object.values(item).some((value) =>
          String(value ?? "")
            .toLocaleLowerCase()
            .includes(q),
        ),
      )
    : items;
};
export const sortRecords = <T extends object>(
  items: T[],
  key: string,
  direction: "asc" | "desc" = "asc",
) =>
  [...items].sort(
    (a, b) =>
      String((a as Record<string, unknown>)[key] ?? "").localeCompare(
        String((b as Record<string, unknown>)[key] ?? ""),
        undefined,
        { numeric: true, sensitivity: "base" },
      ) * (direction === "asc" ? 1 : -1),
  );
