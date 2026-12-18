import { keyFor } from "./sources";
export type Prefs = {
  theme: "night" | "sea" | "iris";
  lang: "sv" | "en";
  notify: boolean;
};
export type Job = {
  id: string;
  name: string;
  role: string;
  city: string;
  employment?: string;
  workplace?: string;
  logo?: string;
  url: string;
  deadline: string;
  task: string;
  date: string;
  time: string;
  note: string;
  s: number;
  history: [number, string][];
  archived: boolean;
  rev: number;
  done?: string;
};
export type State = { jobs: Job[]; prefs: Prefs; version: 1 };
export function empty(): State {
  return {
    version: 1,
    jobs: [],
    prefs: { theme: "night", lang: "sv", notify: false },
  };
}
export function blank(): Job {
  return {
    id: crypto.randomUUID(),
    name: "",
    role: "",
    city: "",
    url: "",
    deadline: "",
    task: "",
    date: "",
    time: "",
    note: "",
    s: 0,
    history: [],
    rev: 0,
    archived: false,
  };
}
export const day = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export function validDay(v: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && day(new Date(v + "T12:00")) === v;
}
export function cleanURL(s: string) {
  try {
    const u = new URL(s);
    if (
      !["http:", "https:"].includes(u.protocol) ||
      u.username ||
      u.password ||
      u.href.length > 2048 ||
      /token|secret|session|password|auth=|signature=|[?&](?:code|email|key|access_key|api_key)=/i.test(
        decodeURIComponent(u.search + u.hash),
      )
    )
      return "";
    for (const k of [...u.searchParams.keys()])
      if (/^(utm_.*|fbclid|gclid|msclkid)$/i.test(k)) u.searchParams.delete(k);
    u.searchParams.sort();
    if (u.hash === "#apply") u.hash = "";
    return u.href;
  } catch {
    return "";
  }
}
export type Command =
  | { kind: "get" }
  | { kind: "save"; job: Job }
  | { kind: "remove"; id: string; rev: number }
  | { kind: "prefs"; prefs: Prefs }
  | { kind: "import"; data: State }
  | { kind: "capture"; tab: number; url: string };
export type Result = {
  state: State;
  error?: string;
  duplicate?: string;
  draft?: Job;
  review?:
    "list" | "conflict" | "incomplete" | "changed" | "expired" | "closed";
  confirmation?: { suggestedId?: string };
  saved?: Job;
};
const validPrefs = (p: Prefs) =>
  p &&
  ["sv", "en"].includes(p.lang) &&
  ["night", "sea", "iris"].includes(p.theme) &&
  typeof p.notify === "boolean";
export function validLogo(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 12000 &&
    /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(value)
  );
}
const validJob = (j: Job) =>
  j &&
  Object.entries(blank()).every(
    ([k, v]) =>
      typeof j[k as keyof Job] === typeof v &&
      (typeof v !== "string" || String(j[k as keyof Job]).length < 30000),
  ) &&
  !!j.name.trim() &&
  (j.employment === undefined ||
    (typeof j.employment === "string" && j.employment.length <= 160)) &&
  (j.workplace === undefined ||
    (typeof j.workplace === "string" && j.workplace.length <= 80)) &&
  (j.logo === undefined || validLogo(j.logo)) &&
  /^[\w-]{1,80}$/.test(j.id) &&
  Number.isSafeInteger(j.rev) &&
  j.rev >= 0 &&
  Number.isInteger(j.s) &&
  j.s >= 0 &&
  j.s <= 4 &&
  (!j.url || !!cleanURL(j.url)) &&
  (!j.date || validDay(j.date)) &&
  (!j.deadline || validDay(j.deadline)) &&
  (!j.time || /^([01]\d|2[0-3]):[0-5]\d$/.test(j.time)) &&
  Array.isArray(j.history) &&
  j.history.every(
    (row) =>
      Array.isArray(row) &&
      Number.isInteger(row[0]) &&
      row[0] >= 0 &&
      row[0] <= 4 &&
      Number.isFinite(Date.parse(row[1])),
  );
export function apply(state: State, c: Command): Result {
  const fail = (error: string) => ({ state, error });
  if (c.kind === "get") return { state };
  if (c.kind === "prefs")
    return validPrefs(c.prefs)
      ? { state: { ...state, prefs: c.prefs } }
      : fail("invalid");
  if (c.kind === "import") {
    if (state.jobs.length) return fail("occupied");
    const d = c.data;
    if (
      !d ||
      d.version !== 1 ||
      !validPrefs(d.prefs) ||
      !Array.isArray(d.jobs) ||
      d.jobs.length > 10000 ||
      !d.jobs.every((j) => validJob(j) && j.history.at(-1)?.[0] === j.s)
    )
      return fail("invalid");
    const urls = d.jobs.filter((j) => j.url).map((j) => cleanURL(j.url));
    if (
      new Set(d.jobs.map((j) => j.id)).size !== d.jobs.length ||
      new Set(urls).size !== urls.length
    )
      return fail("invalid");
    return {
      state: {
        version: 1,
        jobs: d.jobs.map((j) => ({ ...j, url: cleanURL(j.url) })),
        prefs: { ...d.prefs, notify: false },
      },
    };
  }
  if (c.kind === "remove") {
    if (!state.jobs.some((j) => j.id === c.id && j.rev === c.rev))
      return fail("conflict");
    return {
      state: { ...state, jobs: state.jobs.filter((j) => j.id !== c.id) },
    };
  }
  if (c.kind !== "save" || !validJob(c.job)) return fail("invalid");
  const j = { ...c.job, url: cleanURL(c.job.url) },
    prev = state.jobs.find((x) => x.id === j.id);
  if ((prev?.rev ?? 0) !== j.rev) return fail("conflict");
  // Legacy backups may contain two URL variants. Both remain editable.
  const key = j.url && j.url !== prev?.url && keyFor(j.url);
  const dupe =
    key && state.jobs.find((x) => x.id !== j.id && keyFor(x.url) === key);
  if (dupe) return { state, duplicate: dupe.id };
  if (prev?.s !== j.s)
    j.history = [
      ...(prev?.history ?? j.history),
      [j.s, new Date().toISOString()],
    ];
  else j.history = prev.history;
  if (prev?.time !== j.time || prev?.date !== j.date || prev?.task !== j.task)
    delete j.done;
  j.rev++;
  return {
    state: {
      ...state,
      jobs: prev
        ? state.jobs.map((x) => (x.id === j.id ? j : x))
        : [j, ...state.jobs],
    },
    saved: j,
  };
}
export function due(j: Job) {
  return !j.archived && j.s !== 4 && j.date
    ? new Date(j.date + "T" + (j.time || "09:00")).getTime()
    : 0;
}

// Empty task means "follow the stage", including records exported by 0.1.0.
// Only user text is persisted so a language change never rewrites an application.
export function nextStep(j: Job, t: (sv: string, en: string) => string) {
  if (j.s !== 4 && j.task.trim()) return j.task.trim();
  return [
    t("Skicka din ansökan", "Send your application"),
    t("Väntar på svar", "Waiting for a response"),
    t("Förbered dig inför intervjun", "Prepare for your interview"),
    t("Ta ställning till erbjudandet", "Review the offer"),
    t("Inga fler steg", "No further steps"),
  ][j.s];
}

export function changeStage(j: Job, s: number): Job {
  if (s === j.s) return j;
  // A reminder for the old automatic step should not follow the new step.
  if (!j.task.trim()) return { ...j, s, date: "", time: "" };
  return { ...j, s };
}

export function completeStep(j: Job): Job {
  const submitted = j.s === 0 && !j.task.trim();
  return { ...j, task: "", date: "", time: "", s: submitted ? 1 : j.s };
}
