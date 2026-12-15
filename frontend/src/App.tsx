import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
  ColumnDef,
} from "@tanstack/react-table";
import { CSS } from "@dnd-kit/utilities";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Building2,
  Check,
  ChevronDown,
  CircleAlert,
  LayoutDashboard,
  Plus,
  Search,
  Users,
  BriefcaseBusiness,
  GripVertical,
  Pencil,
  Trash2,
  X,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { api } from "./lib/api";
import {
  empty,
  localDate,
  money,
  newestFirst,
  overdue,
  percent,
  probabilities,
  stages,
  pipelineTotals,
} from "./lib/format";
import type { DashboardData, RecordRow } from "./lib/types";
import type { CellContext, Row as TableRow } from "@tanstack/react-table";
type Row = RecordRow;
interface FormValues extends Record<string, unknown> {
  name?: string;
  website?: string;
  industry?: string;
  notes?: string;
  email?: string;
  phone?: string;
  job_title?: string;
  organization_id?: number | string | null;
  contact_id?: number | string | null;
  status?: string;
  stage?: string;
  close_date?: string;
  value?: number | string;
  probability?: number;
  position?: number;
  type?: string;
  description?: string;
  occurred_at?: string;
  follow_up_date?: string | null;
  completed?: boolean;
}
function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
type Section =
  "Dashboard" | "Organizations" | "Contacts" | "Deals" | "Pipeline";
type RecordSection = Exclude<Section, "Dashboard" | "Pipeline">;
type RecordConfig = {
  kind: string;
  label: string;
  columns: Array<[string, string]>;
};
const nav: { name: Section; icon: LucideIcon }[] = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Organizations", icon: Building2 },
  { name: "Contacts", icon: Users },
  { name: "Deals", icon: BriefcaseBusiness },
  { name: "Pipeline", icon: Workflow },
];
const configs: Record<RecordSection, RecordConfig> = {
  Organizations: {
    kind: "organizations",
    label: "Organization",
    columns: [
      ["name", "Organization"],
      ["industry", "Industry"],
      ["website", "Website"],
    ],
  },
  Contacts: {
    kind: "contacts",
    label: "Contact",
    columns: [
      ["name", "Name"],
      ["job_title", "Title"],
      ["email", "Email"],
      ["status", "Status"],
    ],
  },
  Deals: {
    kind: "deals",
    label: "Deal",
    columns: [
      ["name", "Deal"],
      ["organization_name", "Organization"],
      ["stage", "Stage"],
      ["value", "Value"],
      ["probability", "Probability"],
      ["close_date", "Close date"],
    ],
  },
};
function App() {
  const [section, setSection] = useState<Section>("Dashboard");
  const [refresh, setRefresh] = useState(0);
  const [toast, setToast] = useState("");
  const [detail, setDetail] = useState<{ kind: string; row: Row } | null>(null);
  const [form, setForm] = useState<{
    kind: string;
    row?: Row;
    stage?: string;
  } | null>(null);
  const reload = useCallback(() => setRefresh((v) => v + 1), []);
  const notify = useCallback((s: string) => {
    setToast(s);
    setTimeout(() => setToast(""), 3500);
  }, []);
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-mark">A</div>
        <div className="brand-name">
          Accountable<span>SALES WORKSPACE</span>
        </div>
        <nav>
          {nav.map(({ name, icon: Icon }) => (
            <button
              className={section === name ? "nav-link selected" : "nav-link"}
              key={name}
              onClick={() => {
                setSection(name);
                setDetail(null);
              }}
            >
              <Icon size={19} />
              <span>{name}</span>
              {section === name && <i />}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="avatar">AM</div>
          <div>
            <b>Alex Morgan</b>
            <small>Private workspace</small>
          </div>
          <ChevronDown size={15} />
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="crumb">
            Workspace <span>/</span> {detail ? detail.row.name : section}
          </div>
          <div className="top-actions">
            <span className="secure">
              <i />
              Local and private
            </span>
            <button
              className="button primary"
              onClick={() =>
                setForm({
                  kind:
                    configs[section as RecordSection]?.kind || "organizations",
                  stage: section === "Pipeline" ? "New" : undefined,
                })
              }
            >
              <Plus size={16} /> Quick add
            </button>
          </div>
        </header>
        <div className="page">
          {detail ? (
            <DetailView
              detail={detail}
              back={() => setDetail(null)}
              onEdit={(row: Row) => setForm({ kind: detail.kind, row })}
              refresh={refresh}
              reload={reload}
            />
          ) : section === "Dashboard" ? (
            <Dashboard key={refresh} reload={reload} notify={notify} />
          ) : section === "Pipeline" ? (
            <Pipeline
              key={refresh}
              onOpen={(row: Row) => setDetail({ kind: "deals", row })}
              onCreate={(stage: string) => setForm({ kind: "deals", stage })}
              onEdit={(row: Row) => setForm({ kind: "deals", row })}
              reload={reload}
              notify={notify}
            />
          ) : (
            <RecordTable
              key={`${section}-${refresh}`}
              section={section}
              onOpen={(kind: string, row: Row) => setDetail({ kind, row })}
              onCreate={() => setForm({ kind: configs[section].kind })}
              onEdit={(kind: string, row: Row) => setForm({ kind, row })}
              reload={reload}
              notify={notify}
            />
          )}
        </div>
      </main>
      {form && (
        <RecordForm
          kind={form.kind}
          row={form.row}
          initialStage={form.stage}
          close={() => setForm(null)}
          saved={() => {
            setForm(null);
            reload();
            notify("Changes saved");
          }}
        />
      )}
      {toast && (
        <div className="toast">
          <Check size={17} />
          {toast}
        </div>
      )}
    </div>
  );
}
function useRecords(kind: string, query = "") {
  const [data, setData] = useState<Row[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [turn, setTurn] = useState(0);
  const reload = useCallback(() => setTurn((x) => x + 1), []);
  useEffect(() => {
    let live = true;
    setLoading(true);
    api
      .list(kind, query)
      .then((x) => {
        if (live) {
          setData(x);
          setError("");
        }
      })
      .catch((e: unknown) => live && setError(errorMessage(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [kind, query, turn]);
  return { data, loading, error, reload };
}
function Heading({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}
function Dashboard({
  reload,
  notify,
}: {
  reload: () => void;
  notify: (s: string) => void;
}) {
  const [data, setData] = useState<DashboardData | null>(null),
    [error, setError] = useState("");
  const load = useCallback(
    () =>
      api
        .dashboard()
        .then(setData)
        .catch((e: unknown) => setError(errorMessage(e))),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);
  if (error) return <ErrorState error={error} retry={load} />;
  if (!data) return <Loading />;
  const dash = data;
  return (
    <>
      <Heading
        eyebrow="MONDAY | YOUR SALES AT A GLANCE"
        title="Good morning, Alex"
        subtitle="Here is what is moving in your business."
      />
      <section className="metrics-grid">
        <Metric
          title="Revenue won"
          value={money(dash.wonRevenue)}
          meta="All closed deals"
          icon="$"
        />
        <Metric
          title="Deals won"
          value={dash.wonCount}
          meta="Across your pipeline"
          icon="W"
        />
        <Metric
          title="Open pipeline"
          value={money(dash.openValue)}
          meta={`${dash.lateDeals.length} deals running late`}
          alert={dash.lateDeals.length > 0}
          icon="P"
        />
        <Metric
          title="Expected revenue"
          value={money(dash.expectedRevenue)}
          meta="Weighted by close probability"
          icon="E"
        />
      </section>
      <div className="dash-grid">
        <div className="dash-main">
          <div className="chart-grid">
            <article className="panel chart-panel">
              <PanelTitle title="Revenue won" note="Monthly | last 6 months" />
              <ResponsiveContainer width="100%" height={230}>
                <AreaChart data={dash.monthly}>
                  <defs>
                    <linearGradient id="areaGreen" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#06D6A0"
                        stopOpacity={0.32}
                      />
                      <stop
                        offset="100%"
                        stopColor="#06D6A0"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 5"
                    vertical={false}
                    stroke="#eaf0f1"
                  />
                  <XAxis
                    dataKey="month"
                    tickFormatter={(v) =>
                      new Intl.DateTimeFormat("en", {
                        month: "short",
                        timeZone: "UTC",
                      }).format(new Date(`${v}-01T00:00:00Z`))
                    }
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                  />
                  <Tooltip
                    formatter={(value) =>
                      money(typeof value === "number" ? value : Number(value))
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue"
                    stroke="#05775A"
                    strokeWidth={3}
                    fill="url(#areaGreen)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </article>
            <article className="panel chart-panel">
              <PanelTitle title="Deals won" note="Monthly count" />
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={dash.monthly}>
                  <CartesianGrid
                    strokeDasharray="3 5"
                    vertical={false}
                    stroke="#eaf0f1"
                  />
                  <XAxis
                    dataKey="month"
                    tickFormatter={(v) => v.slice(5)}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    width={30}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    name="Deals won"
                    fill="#118AB2"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </article>
          </div>
          <article className="panel pipeline-chart">
            <PanelTitle
              title="Pipeline by stage"
              note="Open deal value and expected revenue"
            />
            <div className="stage-chart">
              {dash.stages.map((s, i: number) => (
                <div className="stage-row" key={s.stage}>
                  <span className={`stage-dot color-${i}`} />
                  <b>{s.stage}</b>
                  <div className="stage-track">
                    <i
                      style={{
                        width: `${dash.openValue ? Math.max(3, (s.value / dash.openValue) * 100) : 0}%`,
                      }}
                      className={`color-bg-${i}`}
                    />
                  </div>
                  <strong>{money(s.value)}</strong>
                  <small>{money(s.expected)} exp.</small>
                </div>
              ))}
            </div>
          </article>
        </div>
        <aside className="dash-rail">
          <article className="panel follow-panel">
            <PanelTitle title="Follow-ups" note="Your next steps" />
            <div className="list-block">
              {dash.followUps.length === 0 ? (
                <EmptyState title="All caught up" text="No open follow-ups." />
              ) : (
                dash.followUps.map((f) => (
                  <div className="follow-row" key={f.id}>
                    <button
                      className="check-button"
                      title="Mark follow-up complete"
                      onClick={async () => {
                        await api.update("activities", f.id, {
                          ...f,
                          completed: true,
                        });
                        reload();
                        notify("Follow-up completed");
                      }}
                    >
                      <Check size={14} />
                    </button>
                    <div className="follow-copy">
                      <b>{f.description}</b>
                      <small>{f.related || "Related record"}</small>
                    </div>
                    <span className={f.overdue ? "due overdue-label" : "due"}>
                      {f.overdue ? "Overdue" : localDate(f.follow_up_date)}
                    </span>
                  </div>
                ))
              )}
            </div>
            <button
              className="link-button"
              onClick={() => {
                window.dispatchEvent(
                  new CustomEvent("navigate", { detail: "Contacts" }),
                );
              }}
            >
              View contacts <span></span>
            </button>
          </article>
          <article className="panel activity-panel">
            <PanelTitle title="Recent activity" note="Latest updates" />
            {dash.activities.length === 0 ? (
              <EmptyState
                title="No activity yet"
                text="Log a note, call, or email from a record."
              />
            ) : (
              <div className="list-block">
                {dash.activities.slice(0, 7).map((a) => (
                  <div className="activity-row" key={a.id}>
                    <span className="activity-symbol">
                      {a.type === "call"
                        ? "C"
                        : a.type === "email"
                          ? "E"
                          : a.type === "stage_change"
                            ? "S"
                            : "N"}
                    </span>
                    <div>
                      <b>{a.description}</b>
                      <small>
                        {a.related || "Accountable"} {localDate(a.occurred_at)}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>
        </aside>
      </div>
    </>
  );
}
function Metric({
  title,
  value,
  meta,
  icon,
  alert = false,
}: {
  title: string;
  value: ReactNode;
  meta: ReactNode;
  icon: ReactNode;
  alert?: boolean;
}) {
  return (
    <article className="metric-card">
      <div className="metric-top">
        <span>{title}</span>
        <i>{icon}</i>
      </div>
      <strong>{value}</strong>
      <small className={alert ? "text-alert" : ""}>{meta}</small>
    </article>
  );
}
function PanelTitle({ title, note }: { title: string; note: string }) {
  return (
    <div className="panel-title">
      <div>
        <h2>{title}</h2>
        <p>{note}</p>
      </div>
      <button aria-label={`More about ${title}`} className="more"></button>
    </div>
  );
}
function RecordTable({
  section,
  onOpen,
  onCreate,
  onEdit,
  reload,
  notify,
}: {
  section: RecordSection;
  onOpen: (kind: string, row: Row) => void;
  onCreate: () => void;
  onEdit: (kind: string, row: Row) => void;
  reload: () => void;
  notify: (message: string) => void;
}) {
  const cfg = configs[section];
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const query = useMemo(
    () =>
      `?search=${encodeURIComponent(search)}&sort=name&direction=asc${status ? `&status=${status}` : ""}`,
    [search, status],
  );
  const { data, error, loading } = useRecords(cfg.kind, query);
  const remove = useCallback(
    async (row: Row) => {
      if (
        !window.confirm(
          `Delete ${row.name}? Linked contacts or deals must be removed first. This cannot be undone.`,
        )
      )
        return;
      try {
        await api.remove(cfg.kind, row.id);
        reload();
        notify("Record deleted");
      } catch (e: unknown) {
        notify(errorMessage(e));
      }
    },
    [cfg.kind, notify, reload],
  );
  const columns = useMemo<ColumnDef<Row>[]>(
    () => [
      ...cfg.columns.map(([key, label]: string[]) => ({
        accessorKey: key,
        header: label,
        cell: (context: CellContext<Row, unknown>) =>
          key === "name" ? (
            <button
              className="record-name"
              onClick={() => onOpen(cfg.kind, context.row.original)}
            >
              {empty(context.getValue())}
            </button>
          ) : (
            renderField(key, context.row.original)
          ),
      })),
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }: { row: TableRow<Row> }) => (
          <div className="row-actions">
            <button title="Edit" onClick={() => onEdit(cfg.kind, row.original)}>
              <Pencil size={16} />
            </button>
            <button title="Delete" onClick={() => remove(row.original)}>
              <Trash2 size={16} />
            </button>
          </div>
        ),
      },
    ],
    [cfg, onOpen, onEdit, remove],
  );
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    state: { sorting },
    onSortingChange: setSorting,
  });
  return (
    <>
      <Heading
        eyebrow="YOUR BUSINESS"
        title={section}
        subtitle={`Manage your ${section.toLowerCase()} and keep every relationship up to date.`}
        actions={
          <button className="button primary" onClick={onCreate}>
            <Plus size={16} /> Add {cfg.label.toLowerCase()}
          </button>
        }
      />
      <div className="toolbar">
        <label className="search-box">
          <Search size={17} />
          <input
            placeholder="Search records..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button onClick={() => setSearch("")}>
              <X size={14} />
            </button>
          )}
        </label>
        {section === "Contacts" && (
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {["Lead", "Qualified", "Customer"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        )}
        <span className="result-count">{data.length} records</span>
      </div>
      {error ? (
        <ErrorState error={error} retry={reload} />
      ) : loading ? (
        <Loading />
      ) : (
        <div className="panel table-panel">
          {data.length === 0 ? (
            <EmptyState
              title="No records found"
              text={
                search
                  ? "Try a different search."
                  : "Create your first record to get started."
              }
            />
          ) : (
            <table>
              <thead>
                {table.getHeaderGroups().map((group) => (
                  <tr key={group.id}>
                    {group.headers.map((header) => (
                      <th
                        key={header.id}
                        className={
                          header.column.id === "actions" ? "actions-cell" : ""
                        }
                      >
                        <button
                          disabled={!header.column.getCanSort()}
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                          {header.column.getIsSorted() === "asc"
                            ? " (asc)"
                            : header.column.getIsSorted() === "desc"
                              ? " (desc)"
                              : ""}
                        </button>
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className={
                          cell.column.id === "actions" ? "row-actions" : ""
                        }
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}
function renderField(key: string, row: Row) {
  if (key === "value") return money(row.value);
  if (key === "probability") return percent(row.probability);
  if (key === "close_date")
    return (
      <span
        className={
          overdue(row.close_date) && !["Won", "Lost"].includes(row.stage ?? "")
            ? "late-text"
            : ""
        }
      >
        {localDate(row.close_date)}
        {overdue(row.close_date) && !["Won", "Lost"].includes(row.stage ?? "")
          ? " | Late"
          : ""}
      </span>
    );
  if (key === "status")
    return <span className="status-chip">{row.status}</span>;
  return empty(row[key]);
}
function RecordForm({
  kind,
  row,
  initialStage,
  close,
  saved,
  initial = {},
}: {
  kind: string;
  row?: Row;
  initialStage?: string;
  close: () => void;
  saved: () => void;
  initial?: FormValues;
}) {
  const [values, setValues] = useState<FormValues>(row || initial),
    [orgs, setOrgs] = useState<Row[]>([]),
    [people, setPeople] = useState<Row[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (kind === "contacts" || kind === "deals")
      api.list("organizations").then(setOrgs);
    if (kind === "deals") api.list("contacts").then(setPeople);
  }, [kind]);
  const set = (key: string, value: unknown) =>
    setValues((current) => ({ ...current, [key]: value }));
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const body: FormValues = { ...values };
    if (kind === "activities") {
      body.type = values.type || "note";
      body.occurred_at = values.occurred_at || new Date().toISOString();
      body.completed = Boolean(values.completed);
    }
    if (kind === "deals") {
      body.stage = values.stage || initialStage || "New";
      body.probability = Number(
        values.probability ?? probabilities[body.stage],
      );
      body.value = Number(values.value || 0);
      body.position = values.position ?? 0;
    }
    try {
      if (row) await api.update(kind, row.id, body);
      else await api.create(kind, body);
      saved();
    } catch (e: unknown) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const title =
    kind === "organizations"
      ? "Organization"
      : kind === "contacts"
        ? "Contact"
        : kind === "deals"
          ? "Deal"
          : "Activity";
  return (
    <div className="modal-backdrop">
      <form className="modal" onSubmit={submit}>
        <div className="modal-head">
          <div>
            <span className="eyebrow">{row ? "EDIT" : "NEW"} RECORD</span>
            <h2>
              {row
                ? `Edit ${title.toLowerCase()}`
                : `Add ${title.toLowerCase()}`}
            </h2>
          </div>
          <button type="button" className="icon-button" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {error && (
          <div className="form-error">
            <CircleAlert size={16} />
            {error}
          </div>
        )}
        <RecordFields
          kind={kind}
          values={values}
          set={set}
          orgs={orgs}
          people={people}
          initialStage={initialStage}
        />
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={close}>
            Cancel
          </button>
          <button className="button primary" disabled={busy}>
            {busy
              ? "Saving"
              : row
                ? "Save changes"
                : `Create ${title.toLowerCase()}`}
          </button>
        </div>
      </form>
    </div>
  );
}
function RecordFields({
  kind,
  values,
  set,
  orgs,
  people,
  initialStage,
}: {
  kind: string;
  values: FormValues;
  set: (key: string, value: unknown) => void;
  orgs: Row[];
  people: Row[];
  initialStage?: string;
}) {
  switch (kind) {
    case "organizations":
      return <OrganizationsFields values={values} set={set} />;
    case "contacts":
      return <ContactsFields values={values} set={set} orgs={orgs} />;
    case "deals":
      return (
        <DealsFields
          values={values}
          set={set}
          orgs={orgs}
          people={people}
          initialStage={initialStage}
        />
      );
    case "activities":
      return <ActivitiesFields values={values} set={set} />;
    default:
      return null;
  }
}
function ActivitiesFields({
  values,
  set,
}: {
  values: FormValues;
  set: (key: string, value: unknown) => void;
}) {
  return (
    <>
      <SelectField
        label="Type"
        value={values.type || "note"}
        onChange={(v) => set("type", v)}
        options={["note", "call", "email"].map((x) => [x, x])}
      />
      <Field
        label="Description"
        required
        textarea
        value={values.description || ""}
        onChange={(v) => set("description", v)}
      />
      <Field
        label="Activity date"
        type="datetime-local"
        value={values.occurred_at || new Date().toISOString().slice(0, 16)}
        onChange={(v) => set("occurred_at", v)}
      />
      <Field
        label="Follow-up date"
        type="date"
        value={values.follow_up_date || ""}
        onChange={(v) => set("follow_up_date", v)}
      />
    </>
  );
}

function DealsFields({
  values,
  set,
  orgs,
  people,
  initialStage,
}: {
  values: FormValues;
  set: (key: string, value: unknown) => void;
  orgs: Row[];
  people: Row[];
  initialStage?: string;
}) {
  return (
    <>
      <Field
        label="Deal name"
        required
        value={values.name || ""}
        onChange={(v) => set("name", v)}
      />
      <SelectField
        label="Organization"
        value={values.organization_id || ""}
        onChange={(v) => set("organization_id", Number(v))}
        options={orgs.filter((x) => x.name).map((o) => [o.id, o.name])}
      />
      <SelectField
        label="Primary contact"
        value={values.contact_id || ""}
        onChange={(v) => set("contact_id", Number(v) || null)}
        options={people.map((o) => [o.id, o.name])}
      />
      <div className="form-row">
        <SelectField
          label="Stage"
          value={values.stage || initialStage || "New"}
          onChange={(v) => set("stage", v)}
          options={stages.map((x) => [x, x])}
        />
        <Field
          label="Value USD"
          required
          type="number"
          min="0"
          value={values.value ?? ""}
          onChange={(v) => set("value", v)}
        />
      </div>
      <div className="form-row">
        <Field
          label="Probability  %"
          type="number"
          min="0"
          max="100"
          value={Math.round(
            (values.probability ?? probabilities[initialStage || "New"]) * 100,
          )}
          onChange={(v) => set("probability", Number(v) / 100)}
        />
        <Field
          label="Expected close"
          required
          type="date"
          value={values.close_date || new Date().toISOString().slice(0, 10)}
          onChange={(v) => set("close_date", v)}
        />
      </div>
      <small className="form-hint">
        Stage changes set the usual probability. You can adjust it here.
      </small>
    </>
  );
}

function ContactsFields({
  values,
  set,
  orgs,
}: {
  values: FormValues;
  set: (key: string, value: unknown) => void;
  orgs: Row[];
}) {
  return (
    <>
      <Field
        label="Full name"
        required
        value={values.name || ""}
        onChange={(v) => set("name", v)}
      />
      <div className="form-row">
        <Field
          label="Email"
          type="email"
          value={values.email || ""}
          onChange={(v) => set("email", v)}
        />
        <Field
          label="Phone"
          value={values.phone || ""}
          onChange={(v) => set("phone", v)}
        />
      </div>
      <Field
        label="Job title"
        value={values.job_title || ""}
        onChange={(v) => set("job_title", v)}
      />
      <SelectField
        label="Organization"
        value={values.organization_id || ""}
        onChange={(v) => set("organization_id", v)}
        options={orgs.map((o) => [o.id, o.name])}
      />
      <SelectField
        label="Status"
        value={values.status || "Lead"}
        onChange={(v) => set("status", v)}
        options={["Lead", "Qualified", "Customer"].map((x) => [x, x])}
      />
    </>
  );
}

function OrganizationsFields({
  values,
  set,
}: {
  values: FormValues;
  set: (key: string, value: unknown) => void;
}) {
  return (
    <>
      <Field
        label="Organization name"
        required
        value={values.name || ""}
        onChange={(v) => set("name", v)}
      />
      <Field
        label="Website"
        value={values.website || ""}
        onChange={(v) => set("website", v)}
      />
      <Field
        label="Industry"
        value={values.industry || ""}
        onChange={(v) => set("industry", v)}
      />
      <Field
        label="Notes"
        textarea
        value={values.notes || ""}
        onChange={(v) => set("notes", v)}
      />
    </>
  );
}
function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  textarea = false,
  min,
  max,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  textarea?: boolean;
  min?: string;
  max?: string;
}) {
  return (
    <label className="field">
      <span>
        {label}
        {required ? " *" : ""}
      </span>
      {textarea ? (
        <textarea
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          type={type}
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          min={min}
          max={max}
        />
      )}
    </label>
  );
}
function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  options: Array<[string | number, string]>;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select</option>
        {options.map(([val, name]) => (
          <option value={val} key={val}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
function DetailView({
  detail,
  back,
  onEdit,
  refresh,
  reload,
}: {
  detail: { kind: string; row: Row };
  back: () => void;
  onEdit: (row: Row) => void;
  refresh: number;
  reload: () => void;
}) {
  const [data, setData] = useState<Row | null>(null),
    [form, setForm] = useState<FormValues | null>(null),
    [error, setError] = useState("");
  const { kind, row } = detail;
  useEffect(() => {
    api
      .detail(kind, row.id)
      .then(setData)
      .catch((e: unknown) => setError(errorMessage(e)));
  }, [kind, row.id, refresh]);
  const related = useMemo(
    () => (data?.activities ? newestFirst(data.activities) : []),
    [data],
  );
  return (
    <>
      <button className="back-link" onClick={back}>
        {" "}
        Back to {kind}
      </button>
      {error ? (
        <ErrorState error={error} retry={() => setError("")} />
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <Heading
            eyebrow={`${kind.toUpperCase()}  RECORD ${data.id}`}
            title={data.name}
            subtitle={
              kind === "deals"
                ? `${data.stage}  ${money(data.value)}  ${percent(data.probability)} probability`
                : data.industry || data.email || "Record details"
            }
            actions={
              <button className="button secondary" onClick={() => onEdit(data)}>
                <Pencil size={15} /> Edit record
              </button>
            }
          />
          <div className="detail-grid">
            <article className="panel detail-card">
              <PanelTitle title="Details" note="Record information" />
              {Object.entries(data)
                .filter(
                  ([k]) =>
                    ![
                      "id",
                      "activities",
                      "contacts",
                      "deals",
                      "created_at",
                    ].includes(k),
                )
                .map(([k, v]) => (
                  <div className="detail-field" key={k}>
                    <span>{k.replaceAll("_", " ")}</span>
                    <b>
                      {k === "value"
                        ? money(v as number)
                        : k === "probability"
                          ? percent(v as number)
                          : k.endsWith("date")
                            ? localDate(String(v))
                            : empty(v)}
                    </b>
                  </div>
                ))}
              {kind === "organizations" && (
                <>
                  <Related title="Contacts" items={data.contacts} />
                  <Related title="Deals" items={data.deals} />
                </>
              )}
              {kind === "contacts" && (
                <Related title="Related deals" items={data.deals} />
              )}{" "}
            </article>
            {kind !== "organizations" && (
              <article className="panel timeline">
                <div className="panel-title">
                  <div>
                    <h2>Activity</h2>
                    <p>Newest first</p>
                  </div>
                  <button
                    className="button primary small"
                    onClick={() => setForm({})}
                  >
                    <Plus size={15} /> Log activity
                  </button>
                </div>
                {related.length === 0 ? (
                  <EmptyState
                    title="No activity yet"
                    text="Add a note, call, or email to start the timeline."
                  />
                ) : (
                  related.map((a: Row) => (
                    <div className="timeline-row" key={a.id}>
                      <span className="activity-symbol">
                        {a.type === "call"
                          ? "C"
                          : a.type === "email"
                            ? "E"
                            : "N"}
                      </span>
                      <div>
                        <b>{a.description}</b>
                        <small>
                          {a.type} {localDate(a.occurred_at)}
                        </small>
                        {a.follow_up_date && (
                          <small className="follow-meta">
                            Follow-up: {localDate(a.follow_up_date)}{" "}
                            {a.completed ? " Done" : ""}
                          </small>
                        )}
                      </div>
                      <button
                        title="Edit activity"
                        className="quiet-action"
                        onClick={() => setForm(a)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        title="Delete activity"
                        className="quiet-action"
                        onClick={async () => {
                          if (window.confirm(`Delete ${a.description}?`)) {
                            await api.remove("activities", a.id);
                            reload();
                          }
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))
                )}
              </article>
            )}
          </div>
        </>
      )}
      {form && (
        <RecordForm
          kind="activities"
          row={typeof form.id === "number" ? (form as Row) : undefined}
          close={() => setForm(null)}
          saved={() => {
            setForm(null);
            reload();
          }}
          initial={{
            [kind === "contacts" ? "contact_id" : "deal_id"]: data?.id,
          }}
        />
      )}
    </>
  );
}
function Related({ title, items }: { title: string; items?: Row[] }) {
  return (
    <div className="related">
      <b>{title}</b>
      {items?.map((x: Row) => (
        <span key={x.id}>{x.name}</span>
      ))}
    </div>
  );
}
function Pipeline({
  onOpen,
  onCreate,
  onEdit,
  reload,
  notify,
}: {
  onOpen: (row: Row) => void;
  onCreate: (stage: string) => void;
  onEdit: (row: Row) => void;
  reload: () => void;
  notify: (message: string) => void;
}) {
  const { data: deals, error, loading } = useRecords("deals");
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );
  const totals = pipelineTotals(
    deals.filter(
      (
        deal,
      ): deal is Row & {
        stage: string;
        value: number;
        probability: number;
      } =>
        typeof deal.stage === "string" &&
        typeof deal.value === "number" &&
        typeof deal.probability === "number",
    ),
  );
  async function onDragEnd(e: DragEndEvent) {
    const id = Number(e.active.id),
      target = String(e.over?.id || "");
    if (!target) return;
    const original = deals.find((d) => d.id === id);
    if (!original) return;
    const dest = stages.includes(target)
      ? target
      : deals.find((d) => d.id === Number(target))?.stage;
    if (!dest) return;
    const destRows = deals
      .filter((d) => d.stage === dest && d.id !== id)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || a.id - b.id);
    const overDeal = deals.find((d) => d.id === Number(target));
    const index = overDeal
      ? destRows.findIndex((d) => d.id === overDeal.id)
      : destRows.length;
    destRows.splice(Math.max(0, index), 0, {
      ...original,
      stage: dest,
      position: index,
    });
    try {
      await api.update("deals", id, {
        ...original,
        stage: dest,
        probability:
          dest === original.stage ? original.probability : probabilities[dest],
        position: index,
      });
      await Promise.all(
        destRows
          .filter((d) => d.id !== id)
          .map((d, i) =>
            api.update("deals", d.id, {
              ...d,
              position: i < index ? i : i + 1,
            }),
          ),
      );
      reload();
      notify(`Moved to ${dest}`);
    } catch (e: unknown) {
      notify(errorMessage(e));
    }
  }
  if (error) return <ErrorState error={error} retry={reload} />;
  if (loading) return <Loading />;
  return (
    <>
      <Heading
        eyebrow="SALES WORKSPACE"
        title="Pipeline"
        subtitle="Keep every opportunity moving toward a decision."
        actions={
          <button className="button primary" onClick={() => onCreate("New")}>
            <Plus size={16} /> Add deal
          </button>
        }
      />
      <div className="panel board-summary">
        <div>
          <small>OPEN PIPELINE</small>
          <b>{money(totals.value)}</b>
        </div>
        <div>
          <small>EXPECTED REVENUE</small>
          <b>{money(totals.expected)}</b>
        </div>
        <div>
          <small>OPEN DEALS</small>
          <b>
            {
              deals.filter((d) => !["Won", "Lost"].includes(d.stage ?? ""))
                .length
            }
          </b>
        </div>
        <div>
          <small>RUNNING LATE</small>
          <b className="text-alert">
            {
              deals.filter(
                (d) =>
                  overdue(d.close_date) &&
                  !["Won", "Lost"].includes(d.stage ?? ""),
              ).length
            }
          </b>
        </div>
      </div>
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="board">
          {stages.map((stage, i) => {
            const list = deals
              .filter((d) => d.stage === stage)
              .sort(
                (a, b) => (a.position ?? 0) - (b.position ?? 0) || a.id - b.id,
              );
            const sum = totals.stages.find((s) => s.stage === stage);
            return (
              <section
                className={`board-column column-${i}`}
                key={stage}
                id={stage}
              >
                <div className="column-head">
                  <div>
                    <span className={`stage-dot color-${i}`} />
                    <b>{stage}</b>
                    <span className="column-count">{list.length}</span>
                  </div>
                  <button
                    className="icon-button"
                    title={`Add deal in ${stage}`}
                    onClick={() => onCreate(stage)}
                  >
                    <Plus size={16} />
                  </button>
                  <strong>{sum ? money(sum.value) : ""}</strong>
                  {sum && <small>Expected {money(sum.expected)}</small>}
                </div>
                <SortableContext
                  items={list.map((d) => String(d.id))}
                  strategy={verticalListSortingStrategy}
                >
                  <DropZone stage={stage}>
                    {list.length === 0 && (
                      <div className="drop-hint">Drop a deal here</div>
                    )}
                    {list.map((d) => (
                      <DealCard
                        key={d.id}
                        deal={d}
                        onOpen={() => onOpen(d)}
                        onEdit={() => onEdit(d)}
                      />
                    ))}
                  </DropZone>
                </SortableContext>
              </section>
            );
          })}
        </div>
      </DndContext>
    </>
  );
}
function DealCard({
  deal,
  onOpen,
  onEdit,
}: {
  deal: Row;
  onOpen: () => void;
  onEdit: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: String(deal.id) });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
  };
  return (
    <article ref={setNodeRef} style={style} className="deal-card">
      <div className="deal-card-top">
        <button
          className="drag-handle"
          aria-label="Drag deal"
          {...attributes}
          {...listeners}
        >
          <GripVertical size={15} />
        </button>
        <button className="deal-title" onClick={onOpen}>
          {deal.name}
        </button>
        <button className="quiet-action" title="Edit deal" onClick={onEdit}>
          <Pencil size={14} />
        </button>
      </div>
      <div className="deal-org">
        {deal.organization_name || `Organization #${deal.organization_id}`}
      </div>
      <div className="deal-numbers">
        <b>{money(deal.value)}</b>
        <span>{percent(deal.probability)}</span>
      </div>
      <div className="deal-foot">
        <small
          className={
            overdue(deal.close_date) &&
            !["Won", "Lost"].includes(deal.stage ?? "")
              ? "late-text"
              : ""
          }
        >
          {overdue(deal.close_date) &&
          !["Won", "Lost"].includes(deal.stage ?? "")
            ? "Late  "
            : ""}
          {localDate(deal.close_date)}
        </small>
      </div>
    </article>
  );
}
function Loading() {
  return (
    <div className="panel loading-state">
      <i className="spinner" />
      Loading your workspace
    </div>
  );
}
function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty-state">
      <div>A</div>
      <b>{title}</b>
      <p>{text}</p>
    </div>
  );
}
function ErrorState({ error, retry }: { error: string; retry: () => void }) {
  return (
    <div className="panel error-state">
      <CircleAlert size={20} />
      <div>
        <b>Could not load this page</b>
        <p>{error}</p>
        <button className="button secondary small" onClick={retry}>
          Try again
        </button>
      </div>
    </div>
  );
}
export default App;
function DropZone({ stage, children }: { stage: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  return (
    <div
      ref={setNodeRef}
      className="deal-list"
      data-stage={stage}
      style={{ background: isOver ? "#ffffff65" : undefined }}
    >
      {children}
    </div>
  );
}
