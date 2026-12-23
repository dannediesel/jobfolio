import { Finder } from "./finder";
import { Match, fromTab } from "./match";
import { extract, matchConfirmation } from "./capture";
import { identify, keyFor } from "./sources";
import { createRoot } from "react-dom/client";
import {
  useEffect,
  useRef,
  useState,
  useLayoutEffect,
  type FormEvent,
} from "react";
import {
  ArrowUpRight,
  Archive,
  Check,
  ChevronDown,
  Columns3,
  Ellipsis,
  Globe2,
  List,
  Moon,
  Plus,
  Puzzle,
  Search,
  Settings2,
  SlidersHorizontal,
  Sun,
  X,
} from "lucide-react";
import {
  Brand,
  Button,
  Company,
  Intro,
  languages,
  Modal,
  Ring,
  Terrain,
  Themes,
  type T,
} from "./design";
import {
  apply,
  changeStage,
  completeStep,
  nextStep,
  blank,
  cleanURL,
  day,
  empty,
  type Job,
  type Prefs,
  type State,
  type Result,
  type Command,
} from "./model";
const page = document.body.dataset.page,
  demo = page === "demo",
  popup = page === "popup";
const today = day();
const toDay = (i: number) => {
  const d = new Date();
  d.setDate(d.getDate() + i);
  return day(d);
};
function demoCapture(example: "listing" | "review" | "sent" | "repeat") {
  const ad = {
    "@type": "JobPosting",
    title: "Frontend Engineer",
    hiringOrganization: { name: "Linje" },
    jobLocation: { address: { addressLocality: "Linköping" } },
    employmentType: "FULL_TIME",
    validThrough: toDay(15),
  };
  const review = example === "review";
  return extract({
    heading: review ? "UX Designer" : ad.title,
    url: review
      ? "https://example.org/jobs/design"
      : example === "repeat"
        ? "https://example.org/jobs/frontend?utm_source=another"
        : "https://example.org/jobs/frontend?utm_source=demo",
    blocks: review ? [] : [JSON.stringify(ad)],
    confirmed: example === "sent",
    hints: review
      ? {
          name: "Sund",
          city: "Lund",
          workplace: "Hybrid",
          employment: "PART_TIME",
        }
      : {},
  });
}
function labelFor(value: string | undefined, t: T) {
  const labels: Record<string, string> = {
    FULL_TIME: t("Heltid", "Full-time"),
    PART_TIME: t("Deltid", "Part-time"),
    CONTRACTOR: t("Uppdrag", "Contract"),
    TEMPORARY: t("Tillfällig", "Temporary"),
    INTERN: t("Praktik", "Internship"),
    VOLUNTEER: t("Ideellt", "Volunteer"),
    PER_DIEM: t("Daganställning", "Per diem"),
    REMOTE: t("Distans", "Remote"),
    HYBRID: "Hybrid",
    ON_SITE: t("På plats", "On-site"),
  };
  return (value || "")
    .split(" · ")
    .map((s) => {
      const key = s.toUpperCase().replace(/[- ]/g, "_");
      return Object.hasOwn(labels, key) ? labels[key] : s;
    })
    .join(" · ");
}
function jobDetails(j: Job, t: T) {
  return [j.city, labelFor(j.employment, t), labelFor(j.workplace, t)]
    .filter(Boolean)
    .join(" · ");
}
function sourceName(j: Job) {
  if (!j.url) return "";
  const source = identify(j.url).source;
  return source === "Other"
    ? new URL(j.url).hostname.replace(/^www[.]/, "")
    : source;
}
function reviewMessage(reason: Result["review"], t: T) {
  switch (reason) {
    case "list":
      return t(
        "Öppna en enskild annons för att spara den, eller fyll i själv.",
        "Open an individual listing to save it, or enter details manually.",
      );
    case "conflict":
      return t(
        "Annonsens länk stämmer inte med sidan. Kontrollera jobbet och ange rätt länk.",
        "The listing link differs from this page. Check the job and enter the correct URL.",
      );
    case "changed":
      return t(
        "Sidan ändrades. Öppna Jobfolio igen på rätt annons.",
        "The page changed. Reopen Jobfolio on the correct listing.",
      );
    case "closed":
      return t(
        "Annonsen verkar stängd. Vill du ändå spara den?",
        "This job appears closed. Save it anyway?",
      );
    case "expired":
      return t(
        "Sista ansökningsdagen har passerat. Kontrollera datumet.",
        "The deadline has passed. Check the date.",
      );
    case "incomplete":
      return t(
        "Kontrollera förslagen. Inget har sparats ännu.",
        "Review the suggestions. Nothing has been saved yet.",
      );
    default:
      return t(
        "Kontrollera uppgifterna innan du sparar.",
        "Review these details before saving.",
      );
  }
}
function examples(t: T) {
  const data: [string, string, number, string, number, string][] = [
    [
      "Nordform",
      t("Frontendutvecklare", "Frontend Developer"),
      2,
      "",
      0,
      "10:00",
    ],
    ["Luma", "Software Engineer", 0, "", 0, "16:00"],
    [
      "Forma",
      t("Produktutvecklare", "Product Developer"),
      1,
      t("Följ upp", "Follow up"),
      3,
      "09:00",
    ],
    [
      "Fjord",
      t("Fullstackutvecklare", "Full Stack Developer"),
      2,
      t("Teknisk intervju", "Technical interview"),
      4,
      "13:30",
    ],
    [
      "Orbit",
      t("Sommarjobb inom IT", "IT Internship"),
      0,
      t("Se över CV", "Review CV"),
      5,
      "11:00",
    ],
    ["Klint", t("Backendutvecklare", "Backend Developer"), 3, "", 10, "15:00"],
    ["Vektor", "", 1, "", 0, ""],
    ["Ateljé", "UX Engineer", 4, "", 0, ""],
  ];
  return data.map(([name, role, s, task, i, time]) => ({
    ...blank(),
    name,
    role,
    s,
    task,
    date: time ? toDay(i) : "",
    time,
    city: "Linköping",
    rev: 1,
    history: (s === 4
      ? [0, 1, 4]
      : Array.from({ length: s + 1 }, (_, i) => i)
    ).map((k, n) => [k, toDay(-9 + n * 2)] as [number, string]),
  }));
}
type Toast = { msg: string; undo?: () => void };
const stages = (t: T) => [
  t("Sparad", "Saved"),
  t("Skickad", "Applied"),
  t("Intervju", "Interview"),
  t("Erbjudande", "Offer"),
  t("Avslutad", "Closed"),
];
function read(c: Command): Promise<Result> {
  return chrome.runtime.sendMessage(c);
}
function applyTheme(p: Prefs) {
  document.body.classList.toggle("dark", p.theme === "night");
  document.body.dataset.tone = p.theme === "iris" ? "2" : "0";
  document.documentElement.lang = p.lang;
}
function App() {
  const [state, set] = useState<State>(empty),
    [intro, welcome] = useState(page === "welcome" || demo),
    [ready, readySet] = useState(demo),
    [err, error] = useState(""),
    [toast, ping] = useState<Toast>(),
    [edit, editing] = useState<Job>(),
    [reason, reviewReason] = useState<Result["review"]>(),
    [prefs, settings] = useState(false),
    [receipt, show] = useState<Result & { previous?: Job }>(),
    [flash, setFlash] = useState(false);
  const p = state.prefs,
    t = languages(p),
    ss = stages(t),
    role = (j: Job) => j.role || t("Spontanansökan", "Unsolicited application");
  const format = (d: string, long = false) =>
    d
      ? new Date(d.length === 10 ? d + "T12:00" : d)
          .toLocaleDateString(
            p.lang === "sv" ? "sv-SE" : "en-GB",
            long
              ? { weekday: "long", day: "numeric", month: "long" }
              : { month: "short", day: "numeric" },
          )
          .replace(/\.$/, "")
      : "";
  const prevLight = useRef<Prefs["theme"]>("sea");
  useLayoutEffect(() => {
    applyTheme(p);
    if (p.theme !== "night") prevLight.current = p.theme;
  }, [p]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => ping(undefined), 5500);
    return () => clearTimeout(id);
  }, [toast]);
  const stateRef = useRef(state);
  stateRef.current = state;
  async function send(c: Command) {
    error("");
    try {
      const r = demo ? apply(stateRef.current, c) : await read(c);
      if (r.state) {
        stateRef.current = r.state;
        set(r.state);
        readySet(true);
      }
      if (r.error) {
        error(
          (
            {
              invalid: t(
                "Kontrollera uppgifterna eller filformatet.",
                "Check the details or file format.",
              ),
              occupied: t(
                "Import kräver en tom översikt.",
                "Import requires an empty board.",
              ),
              conflict: t(
                "Ansökan har ändrats. Öppna den igen.",
                "Application changed. Open it again.",
              ),
            } as Record<string, string>
          )[r.error] ||
            t("Kunde inte spara. Försök igen.", "Unable to save. Try again."),
        );
        return;
      }
      return r;
    } catch {
      error(
        t(
          "Kunde inte nå lagringen. Försök igen.",
          "Storage unavailable. Please try again.",
        ),
      );
    }
  }
  useEffect(() => {
    if (demo) return;
    async function start() {
      if (popup) {
        try {
          const [tab] = await chrome.tabs.query({
            active: true,
            currentWindow: true,
          });
          const r = await send({
            kind: "capture",
            tab: tab.id!,
            url: tab.url || "",
          });
          if (r?.confirmation) show(r);
          else if (r?.draft) {
            reviewReason(r.review);
            editing(r.draft);
          } else if (r) show(r);
        } catch {
          error("Jobfolio · Try again");
        }
      } else await send({ kind: "get" });
    }
    void start();
    const sync = (m: { changed?: boolean }) => {
      if (m.changed && !popup) void send({ kind: "get" });
    };
    chrome.runtime.onMessage.addListener(sync);
    return () => chrome.runtime.onMessage.removeListener(sync);
  }, []);
  const pick = async (prefs: Prefs) => {
    await send({ kind: "prefs", prefs });
  };
  const openBoard = (id = "") => {
    if (demo) {
      show(undefined);
      if (id) editing(state.jobs.find((j) => j.id === id));
      return;
    }
    void chrome.tabs.create({
      url:
        chrome.runtime.getURL("index.html") +
        (id ? "#" + encodeURIComponent(id) : ""),
    });
  };
  useEffect(() => {
    if (ready && location.hash && !demo && !popup) {
      editing(state.jobs.find((j) => j.id === location.hash.slice(1)));
      history.replaceState(null, "", location.pathname);
    }
  }, [ready]);
  const [view, setView] = useState(
      new URLSearchParams(location.search).has("match")
        ? 4
        : new URLSearchParams(location.search).has("find")
          ? 3
          : 0,
    ),
    [board, setBoard] = useState(false),
    [q, query] = useState(""),
    [filter, filterBy] = useState(-1),
    [search, searching] = useState(false),
    [archive, archiving] = useState(false),
    [sort, sorting] = useState(0);
  const reset = () => {
    query("");
    filterBy(-1);
    searching(false);
    archiving(false);
  };
  const changeView = (v: number) => {
    setView(v);
    reset();
    window.scrollTo(0, 0);
  };
  const clearModal = () => {
    editing(undefined);
    settings(false);
    reviewReason(undefined);
    show(undefined);
    error("");
  };
  const [demoStarted, started] = useState(false);
  const go = () => {
    if (demo && !demoStarted) {
      set({ ...state, jobs: examples(t) });
      started(true);
    }
    if (page === "welcome") location.replace("index.html");
    else {
      welcome(false);
      window.scrollTo(0, 0);
      setFlash(true);
    }
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        intro ||
        popup ||
        edit ||
        prefs ||
        receipt ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey
      )
        return;
      if (e.key === "Escape") reset();
      if ((e.target as Element).matches("input,textarea,select")) return;
      if (e.key === "/") {
        e.preventDefault();
        setView(0);
        searching(true);
        requestAnimationFrame(() =>
          document.querySelector<HTMLInputElement>("#search")?.focus(),
        );
      }
      if (e.key === "n") editing(blank());
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [intro, popup, edit, prefs, receipt]);
  if (!ready)
    return (
      <div className="loading">
        <Brand />
        <p>{err || t("Öppnar…", "Opening…")}</p>
        {err && (
          <button className="lite" onClick={() => location.reload()}>
            {t("Försök igen", "Try again")}
          </button>
        )}
      </div>
    );
  if (intro) return <Intro p={p} pick={pick} enter={go} demo={demo} />;
  const jobs = state.jobs.filter((j) => !j.archived);
  const current = state.jobs.filter(
    (j) =>
      j.archived === archive &&
      (filter === -1 || j.s === filter) &&
      [j.name, role(j), jobDetails(j, t), sourceName(j)]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const byDate = (x: Job, y: Job) =>
    ((x.date || "9999") + x.time).localeCompare((y.date || "9999") + y.time);
  if (sort)
    current.sort(
      (a, b) =>
        Math.sign(sort) *
        [
          a.name.localeCompare(b.name),
          role(a).localeCompare(role(b)),
          a.s - b.s,
          byDate(a, b),
        ][Math.abs(sort) - 1],
    );
  const deadlines = jobs.filter(
    (j) => j.s === 0 && j.deadline && j.deadline !== j.date,
  );
  const due = jobs.filter((j) => j.s !== 4 && j.date).sort(byDate),
    now = due.filter((j) => j.date <= today);
  const undoSave = async (j: Job) => {
    const r = await send({ kind: "remove", id: j.id, rev: j.rev });
    if (r) {
      show(undefined);
      if (popup) window.close();
    }
  };
  async function save(j: Job) {
    const old = state.jobs.find((x) => x.id === j.id);
    const r = await send({ kind: "save", job: j });
    if (!r) return;
    if (r.duplicate || popup) {
      editing(undefined);
      show(r);
      return;
    }
    clearModal();
    if (!old) {
      changeView(0);
      sorting(0);
    }
    if (r.saved)
      ping({
        msg: j.name + " · " + ss[j.s],
        undo: old
          ? () => {
              ping(undefined);
              void send({ kind: "save", job: { ...old, rev: r.saved!.rev } });
            }
          : () => {
              ping(undefined);
              void undoSave(r.saved!);
            },
      });
  }
  function move(j: Job, s: number) {
    if (s === j.s) return;
    void save(changeStage(j, s));
  }
  const complete = (j: Job) => save(completeStep(j));
  const task = (j: Job) => (
    <div className="task" key={j.id}>
      <button
        className="check"
        aria-label={t("Markera som klar", "Mark complete") + " · " + j.name}
        onClick={() => complete(j)}
      >
        <Check size={15} />
      </button>
      <button className="tasktext" onClick={() => editing(j)}>
        <span className="tasktitle">{nextStep(j, t)}</span>
        <span className="sep">·</span>
        <span className="companyHint">{j.name}</span>
        <span className={"mono " + (j.date < today ? "hot" : "")}>
          {j.date < today && view === 0
            ? format(j.date)
            : j.time.replace(":", ".")}
        </span>
      </button>
    </div>
  );
  const todayLabel = t("Idag", "Today");
  function next(j: Job) {
    const deadline =
      j.s === 0 && j.deadline && (!j.date || j.deadline <= j.date);
    const date = deadline ? j.deadline : j.s === 4 ? "" : j.date;
    return (
      <div className="next">
        <span className="trim">{nextStep(j, t)}</span>
        <span className={"when " + (date && date <= today ? "hot" : "")}>
          {deadline && t("Sök senast ", "Apply by ")}
          {date === today ? todayLabel : format(date)}
        </span>
      </div>
    );
  }
  function status(j: Job) {
    return (
      <label className="status" onClick={(e) => e.stopPropagation()}>
        <Ring s={j.s} />
        {ss[j.s]}
        <ChevronDown size={13} />
        <select
          aria-label={t("Byt status för ", "Change stage for ") + j.name}
          value={j.s}
          onChange={(e) => move(j, +e.target.value)}
        >
          {ss.map((s, i) => (
            <option value={i} key={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const open = (j: Job) => ({
    tabIndex: 0,
    onClick: () => editing(j),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.target === e.currentTarget && e.key === "Enter") editing(j);
    },
  });
  const tryPopup = async (repeated = false) => {
    const { job } = demoCapture(repeated ? "repeat" : "listing");
    const r = await send({ kind: "save", job });
    if (r) show(r);
  };
  function demoAction(value: string) {
    if (value === "review") {
      const { job, review } = demoCapture("review");
      show(undefined);
      reviewReason(review);
      editing(job);
    } else if (value === "sent") {
      const { job } = demoCapture("sent");
      const match = matchConfirmation(state.jobs, "", job);
      show({ state, draft: job, confirmation: { suggestedId: match?.id } });
    } else if (value === "listing") void tryPopup(true);
  }
  async function markApplied(job: Job) {
    if (job.s !== 0 || job.archived) return;
    const r = await send({ kind: "save", job: changeStage(job, 1) });
    if (r?.saved) show({ ...r, previous: job });
  }
  async function undoReceipt(job: Job) {
    if (!receipt?.previous) return undoSave(job);
    const r = await send({
      kind: "save",
      job: { ...receipt.previous, rev: job.rev },
    });
    if (r?.saved) show({ state: r.state, duplicate: r.saved.id });
  }
  const j =
    receipt?.saved || state.jobs.find((x) => x.id === receipt?.duplicate);
  const result = j && (
    <>
      <div className="dialogtop">
        <Brand />
        {!popup && (
          <Button label={t("Stäng", "Close")} click={clearModal}>
            <X />
          </Button>
        )}
      </div>
      <div className="confirm">
        <Check size={16} />
        {receipt?.previous
          ? t("Markerad som skickad", "Marked as applied")
          : receipt?.duplicate
            ? t("Redan sparad", "Already saved")
            : t("Annons sparad", "Job saved")}
      </div>
      <h2>{role(j)}</h2>
      <p className="small">
        {[j.name, jobDetails(j, t)].filter(Boolean).join(" · ")}
      </p>
      {j.url && <span className="listingSource">{sourceName(j)}</span>}
      <div className="divider" />
      <div className="cluster small">
        <Ring s={j.s} />
        {ss[j.s]}
        {j.s === 0 && j.deadline && (
          <span className="push">
            {t("Sök senast ", "Apply by ")}
            {format(j.deadline)}
          </span>
        )}
      </div>
      <p className="stepSummary" aria-live="polite">
        {nextStep(j, t)}
      </p>
      {j.s === 0 && !j.archived && (
        <button className="link markSent" onClick={() => markApplied(j)}>
          {t("Markera som skickad", "Mark as applied")}
        </button>
      )}
      <div className="foot">
        {!receipt?.duplicate && (
          <button className="link" onClick={() => undoReceipt(j)}>
            {t("Ångra", "Undo")}
          </button>
        )}
        <button className="primary push" onClick={() => openBoard(j.id)}>
          {t("Öppna ansökan", "Open application")}
        </button>
      </div>
      {err && <p role="alert">{err}</p>}
    </>
  );
  const remove = async (j: Job) => {
    if (await send({ kind: "remove", id: j.id, rev: j.rev })) {
      clearModal();
      ping({ msg: t("Ansökan borttagen", "Application removed") });
    }
  };
  const form = edit && (
    <Editor
      job={edit}
      t={t}
      save={save}
      close={popup ? () => openBoard() : clearModal}
      remove={remove}
      format={format}
      err={err}
      jobs={state.jobs}
      reason={reason}
    />
  );
  const confirmation = receipt?.confirmation && receipt.draft && (
    <Confirmation
      close={clearModal}
      t={t}
      jobs={jobs.filter((j) => j.s === 0)}
      suggestedId={receipt.confirmation.suggestedId}
      mark={markApplied}
      create={() => {
        editing(receipt.draft);
        show(undefined);
      }}
      err={err}
    />
  );
  if (popup)
    return (
      <div className="capture">
        {confirmation || form || result || err}
        {!demo && (
          <button
            className="match-now"
            onClick={() =>
              chrome.tabs.create({
                url: chrome.runtime.getURL("index.html?find=1"),
              })
            }
          >
            {t("Hitta jobb med mitt CV", "Find jobs with my CV")} ↗
          </button>
        )}
        {!confirmation && !demo && (
          <button
            className="match-now"
            onClick={() =>
              fromTab().catch(() =>
                chrome.tabs.create({
                  url: chrome.runtime.getURL("index.html?match=manual"),
                }),
              )
            }
          >
            {t("Jämför denna annons", "Compare this listing")} ↗
          </button>
        )}
        {!form && (
          <button className="link boardlink" onClick={() => openBoard()}>
            {t("Översikt", "Overview")}
          </button>
        )}
      </div>
    );
  const dateLabel = format(today, true);
  return (
    <>
      <header>
        <div className="wrap bar">
          <Brand />
          <nav>
            {[
              t("Översikt", "Overview"),
              t("Kalender", "Calendar"),
              t("Statistik", "Statistics"),
              ...(!demo ? [t("Hitta jobb", "Find jobs")] : []),
            ].map((s, i) => (
              <button
                key={i}
                className={view === i || (view === 4 && i === 3) ? "tabOn" : ""}
                onClick={() => changeView(i)}
              >
                {s}
              </button>
            ))}
          </nav>
          <div className="actions">
            {demo && (
              <Button
                label={t("Prova tillägget", "Try extension")}
                click={() => void tryPopup()}
              >
                <Puzzle />
              </Button>
            )}
            <Button
              label={t("Inställningar", "Settings")}
              click={() => settings(true)}
            >
              <Settings2 />
            </Button>
            <Button
              label={t("Byt tema", "Toggle theme")}
              click={() =>
                pick({
                  ...p,
                  theme: p.theme === "night" ? prevLight.current : "night",
                })
              }
            >
              {p.theme === "night" ? <Sun /> : <Moon />}
            </Button>
            <button
              className="primary"
              aria-label={t("Ny ansökan", "New application")}
              onClick={() => editing(blank())}
            >
              <Plus size={18} />
              <span className="newlabel">
                {t("Ny ansökan", "New application")}
              </span>
            </button>
          </div>
        </div>
      </header>
      {!demo && (
        <div className="wrap" hidden={view !== 3}>
          <Finder
            active={view === 3}
            t={t}
            jobs={state.jobs}
            save={async (job) => {
              const r = await send({ kind: "save", job });
              return !!(r?.saved || r?.duplicate);
            }}
          />
        </div>
      )}
      <main
        hidden={view === 3}
        className={"wrap " + (flash ? "arrive" : "")}
        key={view}
        onAnimationEnd={() => setFlash(false)}
      >
        {view === 4 ? (
          <Match t={t} />
        ) : view === 0 ? (
          <>
            <section className="hero">
              <div className="day">
                <div className="date">
                  {p.theme === "night" ? <Moon size={18} /> : <Sun size={18} />}
                  {dateLabel[0].toUpperCase() + dateLabel.slice(1)}
                </div>
                <h1>
                  {todayLabel}
                  <span className="ink">.</span>
                </h1>
                <div className="toDo">
                  {now.length ? (
                    now.map(task)
                  ) : (
                    <>
                      <p className="quiet">
                        {!jobs.length
                          ? t(
                              "Spara ett jobb med ikonen i verktygsfältet.",
                              "Save a job with the toolbar icon.",
                            )
                          : t(
                              "Du är klar för idag.",
                              "You’re all set for today.",
                            )}
                      </p>
                      <button
                        className="link"
                        onClick={() =>
                          jobs.length ? changeView(1) : editing(blank())
                        }
                      >
                        {jobs.length
                          ? t("Visa kommande steg", "Upcoming tasks")
                          : t("Lägg till manuellt", "Add manually")}
                      </button>
                    </>
                  )}
                </div>
              </div>
              <Terrain left={now.length} />
            </section>
            <div className="viewTitle">
              <h2>
                {archive
                  ? t("Arkiv", "Archive")
                  : t("Ansökningar", "Applications")}
              </h2>
              <span className="number">{current.length}</span>
              <div className="toggles push">
                <Button
                  label={t("Sök", "Search")}
                  click={() => {
                    if (search) reset();
                    else searching(true);
                  }}
                >
                  <Search />
                </Button>
                <Button
                  label={t("Filtrera", "Filter")}
                  click={() => {
                    searching(true);
                    requestAnimationFrame(() =>
                      document
                        .querySelector<HTMLSelectElement>("#filter")
                        ?.focus(),
                    );
                  }}
                >
                  <SlidersHorizontal />
                </Button>
                <div className="switch">
                  <Button
                    label={t("Listvy", "List")}
                    on={!board}
                    click={() => setBoard(false)}
                  >
                    <List />
                  </Button>
                  <Button
                    label={t("Tavelvy", "Board")}
                    on={board}
                    click={() => setBoard(true)}
                  >
                    <Columns3 />
                  </Button>
                </div>
              </div>
            </div>
            {search && (
              <div className="searchline">
                <input
                  id="search"
                  autoFocus
                  placeholder={t("Sök företag eller roll", "Company or role")}
                  value={q}
                  onChange={(e) => query(e.target.value)}
                />
                <select
                  id="filter"
                  aria-label="Status"
                  value={filter}
                  onChange={(e) => filterBy(+e.target.value)}
                >
                  <option value={-1}>{t("Alla statusar", "All stages")}</option>
                  {ss.map((s, i) => (
                    <option key={s} value={i}>
                      {s}
                    </option>
                  ))}
                </select>
                <Button label={t("Rensa", "Clear")} click={reset}>
                  <X />
                </Button>
              </div>
            )}
            {!current.length ? (
              <div className="blank">
                {search
                  ? t("Inga träffar", "No results")
                  : archive
                    ? t("Arkivet är tomt", "Your archive is empty")
                    : t(
                        "Här visas dina sparade jobb.",
                        "Saved jobs will appear here.",
                      )}
              </div>
            ) : board ? (
              <div className="board object">
                {ss.map((s, i) => (
                  <div
                    key={s}
                    className="lane"
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.currentTarget.classList.add("over");
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node))
                        e.currentTarget.classList.remove("over");
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.currentTarget.classList.remove("over");
                      const job = current.find(
                        (x) => x.id === e.dataTransfer.getData("text/plain"),
                      );
                      if (job) move(job, i);
                    }}
                  >
                    <div className="laneTitle cluster">
                      <Ring s={i} />
                      {s}
                      <span className="mono push">
                        {current.filter((j) => j.s === i).length}
                      </span>
                    </div>
                    {current
                      .filter((j) => j.s === i)
                      .map((j) => (
                        <div
                          className="tile"
                          key={j.id}
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData("text/plain", j.id)
                          }
                          onDragEnd={() =>
                            document
                              .querySelectorAll(".over")
                              .forEach((e) => e.classList.remove("over"))
                          }
                          {...open(j)}
                        >
                          <Company job={j} />
                          <p className="small">{role(j)}</p>
                          {next(j)}
                        </div>
                      ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="object">
                <div className="grid head">
                  {[
                    t("Företag", "Company"),
                    t("Roll", "Role"),
                    "Status",
                    t("Nästa steg", "Next step"),
                  ].map((s, i) => (
                    <button
                      key={s}
                      onClick={() => sorting(sort === i + 1 ? -sort : i + 1)}
                    >
                      {s}
                      {Math.abs(sort) === i + 1 && (sort > 0 ? " ↑" : " ↓")}
                    </button>
                  ))}
                </div>
                {current.map((j) => (
                  <div className="entry grid" key={j.id} {...open(j)}>
                    <Company job={j} />
                    <span className="role">{role(j)}</span>
                    {status(j)}
                    {next(j)}
                    <button
                      className="ic"
                      aria-label={t("Öppna ", "Open ") + j.name}
                    >
                      <Ellipsis />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : view === 1 ? (
          <section className="subpage object">
            <h1>
              {t("Kalender", "Calendar")}
              <span className="ink">.</span>
            </h1>
            {!due.length && !deadlines.length && (
              <p>
                {t(
                  "Lägg till en uppgift med datum i en ansökan.",
                  "Add a dated task to an application.",
                )}
              </p>
            )}
            {[
              ...new Set([
                ...due.map((j) => j.date),
                ...deadlines.map((j) => j.deadline),
              ]),
            ]
              .sort()
              .map((d) => (
                <section className="agenda" key={d}>
                  <h3>{d === today ? todayLabel : format(d, true)}</h3>
                  {due.filter((j) => j.date === d).map(task)}
                  {deadlines
                    .filter((j) => j.deadline === d)
                    .map((j) => (
                      <button
                        key={j.id}
                        className="deadline"
                        onClick={() => editing(j)}
                      >
                        <Ring s={0} />
                        {j.name} · {t("Sista ansökningsdag", "Deadline")}
                      </button>
                    ))}
                </section>
              ))}
          </section>
        ) : (
          <Stats jobs={state.jobs} t={t} />
        )}
      </main>
      <footer className="wrap">
        <button
          onClick={() => {
            setView(0);
            searching(false);
            query("");
            filterBy(-1);
            archiving(!archive);
          }}
        >
          <Archive size={16} />
          {archive ? t("Alla aktiva", "Active jobs") : t("Arkiv", "Archive")}
        </button>
        <span>
          {demo
            ? t("Demo · Exempeldata", "Demo · Sample data")
            : t("Sparas lokalt", "Stored locally")}
        </span>
        <button
          onClick={() => {
            window.scrollTo(0, 0);
            welcome(true);
          }}
        >
          {t("Introduktion", "Introduction")}
        </button>
      </footer>
      {edit && (
        <Modal close={clearModal} cl="panel">
          {form}
        </Modal>
      )}
      {(j || confirmation) && (
        <Modal close={clearModal} cl="capture">
          {confirmation || result}
          {demo && (
            <label className="demoScenarios">
              {t("Prova ett scenario", "Try a scenario")}
              <select value="" onChange={(e) => demoAction(e.target.value)}>
                <option value="" disabled>
                  {t("Välj exempel", "Choose example")}
                </option>
                <option value="listing">
                  {t(
                    "Samma annons via en ny länk",
                    "Same job via another link",
                  )}
                </option>
                <option value="review">
                  {t(
                    "Annons med ofullständiga uppgifter",
                    "Incomplete listing",
                  )}
                </option>
                {j?.s === 0 && (
                  <option value="sent">
                    {t("Bekräftelse efter ansökan", "Submission receipt")}
                  </option>
                )}
              </select>
            </label>
          )}
        </Modal>
      )}
      {prefs && (
        <Modal close={clearModal}>
          <div className="dialogtop">
            <h3>{t("Inställningar", "Settings")}</h3>
            <Button label={t("Stäng", "Close")} click={clearModal}>
              <X />
            </Button>
          </div>
          <Themes p={p} pick={pick} />
          <button
            className="lite"
            onClick={() => pick({ ...p, lang: p.lang === "sv" ? "en" : "sv" })}
          >
            <Globe2 size={16} />
            {t("Byt till engelska", "Switch to Swedish")}
          </button>
          {!demo && (
            <>
              <div className="divider" />
              <label className="cluster">
                <input
                  type="checkbox"
                  checked={p.notify}
                  onChange={async () => {
                    if (
                      p.notify ||
                      (await chrome.permissions.request({
                        permissions: ["notifications"],
                      }))
                    )
                      await pick({ ...p, notify: !p.notify });
                    else error(t("Tillstånd saknas.", "Permission denied."));
                  }}
                />
                {t(
                  "Avisera vid planerade uppgifter",
                  "Notify me about scheduled tasks",
                )}
              </label>
              <p className="small">
                {t(
                  "Utan klockslag används 09.00. Aviseringar kan fördröjas när datorn vilar.",
                  "Defaults to 09:00. Alerts may be delayed during sleep.",
                )}
              </p>
            </>
          )}
          <div className="divider" />
          <p className="small">
            {t(
              "Exporten innehåller privata anteckningar i klartext. Import kräver en tom översikt, inklusive arkivet.",
              "The backup includes private notes in plain text. Import requires an empty board and archive.",
            )}
          </p>
          <div className="foot">
            <button
              className="primary"
              onClick={() => {
                const a = document.createElement("a");
                a.download = "Jobfolio-" + today + ".json";
                a.href = URL.createObjectURL(
                  new Blob([JSON.stringify(state)], {
                    type: "application/json",
                  }),
                );
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 2000);
              }}
            >
              {t("Exportera", "Export")}
            </button>
            <button
              className="lite"
              onClick={() => document.getElementById("restore")?.click()}
            >
              {t("Importera", "Import")}
            </button>
          </div>
          <input
            id="restore"
            type="file"
            hidden
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                if (f.size > 8000000) throw Error();
                const data = JSON.parse(await f.text());
                if (
                  confirm(t("Läs in säkerhetskopian?", "Restore backup?")) &&
                  (await send({ kind: "import", data }))
                )
                  clearModal();
              } catch {
                error(
                  t(
                    "Ogiltig fil eller över 8 MB.",
                    "Invalid file or over 8 MB.",
                  ),
                );
              }
            }}
          />
          {err && <p role="alert">{err}</p>}
        </Modal>
      )}
      {err && !edit && !prefs && !j && (
        <div className="toast" role="alert">
          {err}
          <button onClick={() => error("")}>OK</button>
        </div>
      )}
      {toast && !err && (
        <div className="toast" role="status">
          {toast.msg}
          {toast.undo && (
            <button onClick={toast.undo}>{t("Ångra", "Undo")}</button>
          )}
        </div>
      )}
    </>
  );
}
function Stats({ jobs, t }: { jobs: Job[]; t: T }) {
  const count = (i: number) =>
    jobs.filter((j) => j.history.some((h) => h[0] === i)).length;
  const sent = jobs.filter((j) => j.history.some((h) => h[0] === 1)),
    interviews = sent.filter((j) => j.history.some((h) => h[0] === 2)).length;
  return (
    <section className="subpage object">
      <h1>
        {t("Statistik", "Statistics")}
        <span className="ink">.</span>
      </h1>
      <h3>{t("Hittills", "All time")}</h3>
      <p className="caption">
        {t(
          "Varje ansökan räknas en gång per uppnådd status. Arkiverade jobb ingår.",
          "Each application counts once per stage reached. Includes archived jobs.",
        )}
      </p>
      {stages(t).map((s, i) => (
        <div className="stat" key={s}>
          <span className="cluster">
            <Ring s={i} />
            {s}
          </span>
          <div className="track">
            <i
              style={{
                width: (100 * count(i)) / Math.max(1, jobs.length) + "%",
              }}
            />
          </div>
          <b>{count(i)}</b>
        </div>
      ))}
      <p className="caption">
        {sent.length
          ? t(
              "Andel skickade ansökningar som nått intervju",
              "Applied jobs reaching interview",
            ) +
            " · " +
            Math.round((100 * interviews) / sent.length) +
            " %"
          : t("Inga skickade ansökningar ännu.", "No applications sent yet.")}
      </p>
    </section>
  );
}
function Confirmation({
  close,
  t,
  jobs,
  suggestedId,
  mark,
  create,
  err,
}: {
  t: T;
  jobs: Job[];
  close: () => void;
  suggestedId?: string;
  mark: (job: Job) => Promise<void>;
  create: () => void;
  err: string;
}) {
  const [id, select] = useState(suggestedId || "");
  const selected = jobs.find((j) => j.id === id);
  return (
    <>
      <div className="dialogtop">
        <Brand />
        {demo && (
          <Button label={t("Stäng", "Close")} click={close}>
            <X />
          </Button>
        )}
      </div>
      <p className="confirm">
        {t("Ansökan verkar vara skickad", "Application appears submitted")}
      </p>
      {jobs.length > 0 && (
        <>
          <label className="field">
            {t("Vilket jobb gäller det?", "Which job did you apply for?")}
            <select value={id} onChange={(e) => select(e.target.value)}>
              <option value="">
                {t("Välj sparat jobb", "Choose a saved job")}
              </option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name} ·{" "}
                  {j.role || t("Spontanansökan", "Unsolicited application")}
                  {j.city && " · " + j.city}
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <p className="stepSummary">
              {nextStep(changeStage(selected, 1), t)}
            </p>
          )}
          <button
            className="primary"
            disabled={!selected}
            onClick={() => selected && mark(selected)}
          >
            {t("Markera som skickad", "Mark as applied")}
          </button>
        </>
      )}
      <button
        className={jobs.length ? "link boardlink" : "primary"}
        onClick={create}
      >
        {t("Lägg till ny ansökan", "Add new application")}
      </button>
      {err && <p role="alert">{err}</p>}
    </>
  );
}

function Editor({
  reason,
  job,
  t,
  save,
  remove,
  format,
  close,
  err,
  jobs,
}: {
  job: Job;
  reason?: Result["review"];
  t: T;
  save: (j: Job) => Promise<void>;
  remove: (j: Job) => void;
  format: (d: string) => string;
  close: () => void;
  err: string;
  jobs: Job[];
}) {
  const [j, set] = useState(job),
    [basic, show] = useState(!job.rev),
    [typingStep, focusStep] = useState(false),
    [pending, wait] = useState(false),
    [error, invalid] = useState("");
  const update = (patch: Partial<Job>) => {
    set({ ...j, ...patch });
    invalid("");
  };
  function field(
    key:
      | "workplace"
      | "employment"
      | "name"
      | "role"
      | "city"
      | "url"
      | "date"
      | "time"
      | "deadline",
    label: string,
    type = "text",
    ph = "",
  ) {
    return (
      <label className="field">
        {label}
        <input
          type={type}
          required={key === "name"}
          maxLength={
            key === "employment"
              ? 160
              : key === "workplace"
                ? 80
                : key === "url"
                  ? 2048
                  : 200
          }
          value={
            (key === "employment" || key === "workplace") && job[key] === j[key]
              ? labelFor(j[key], t)
              : (j[key] ?? "")
          }
          onFocus={(e) => {
            if (key === "employment" || key === "workplace") e.target.select();
          }}
          placeholder={ph}
          onChange={(e) => update({ [key]: e.target.value })}
        />
      </label>
    );
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!j.name.trim() || (j.url && !cleanURL(j.url))) {
      invalid(
        t("Kontrollera företag och annonslänk.", "Check company and URL."),
      );
      return;
    }
    const twin = jobs.some(
      (k) =>
        k.id !== j.id &&
        k.name.toLowerCase() === j.name.toLowerCase() &&
        k.role.toLowerCase() === j.role.toLowerCase() &&
        (!j.url || keyFor(cleanURL(j.url)) !== keyFor(k.url)),
    );
    if (
      twin &&
      !confirm(
        t(
          "En liknande ansökan finns redan. Spara separat?",
          "Similar job found. Save separately?",
        ),
      )
    )
      return;
    wait(true);
    await save({
      ...j,
      name: j.name.trim(),
      logo: j.name.trim() === job.name ? j.logo : undefined,
      role: j.role.trim(),
      task: j.task.trim(),
      date: j.date || (j.time ? today : ""),
    });
    wait(false);
  }
  return (
    <form onSubmit={submit}>
      <div className="dialogtop">
        {popup ? (
          <Brand />
        ) : job.rev ? (
          <Company job={job} />
        ) : (
          <h3>{t("Ny ansökan", "New application")}</h3>
        )}
        {popup ? (
          <button type="button" className="link" onClick={close}>
            {t("Översikt", "Overview")}
          </button>
        ) : (
          <Button label={t("Stäng", "Close")} click={close}>
            <X />
          </Button>
        )}
      </div>
      {(popup || reason) && (
        <p className="caption">{reviewMessage(reason, t)}</p>
      )}
      {!basic ? (
        <>
          <h2>{job.role || t("Spontanansökan", "Unsolicited application")}</h2>
          {jobDetails(j, t) && (
            <p className="listingDetails">{jobDetails(j, t)}</p>
          )}
          <button className="small" type="button" onClick={() => show(true)}>
            {t("Redigera uppgifter", "Edit details")}
          </button>
          {j.url && (
            <a href={j.url} target="_blank" rel="noreferrer" className="source">
              {t("Visa annons", "Open listing")} · {sourceName(j)}{" "}
              <ArrowUpRight size={14} />
            </a>
          )}
        </>
      ) : (
        <>
          {field("name", t("Företag", "Company"))}
          {field(
            "role",
            t("Roll", "Role"),
            "text",
            t("Spontanansökan", "Unsolicited application"),
          )}
          <details
            open={!popup || reason === "expired" || reason === "conflict"}
          >
            <summary>
              {t(
                "Ort, anställning, länk och datum",
                "Location, employment, link and date",
              )}
            </summary>
            {field("city", t("Ort", "Location"))}
            {field(
              "employment",
              t("Anställningsform", "Employment type"),
              "text",
              t("Exempelvis heltid", "For example, full-time"),
            )}
            {field(
              "workplace",
              t("Arbetsplats", "Work arrangement"),
              "text",
              t("På plats, hybrid eller distans", "On-site, hybrid or remote"),
            )}
            {j.logo && (
              <button
                className="link"
                type="button"
                onClick={() => update({ logo: undefined })}
              >
                {t("Ta bort logotyp", "Remove logo")}
              </button>
            )}
            {field("url", t("Annonslänk", "Listing URL"), "url")}
            {field("deadline", t("Sök senast", "Apply by"), "date")}
          </details>
        </>
      )}
      <label className="field">
        Status
        <select
          value={j.s}
          onChange={(e) => update(changeStage(j, +e.target.value))}
        >
          {stages(t).map((s, i) => (
            <option value={i} key={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      {popup ? (
        <p className="stepSummary" aria-live="polite">
          {nextStep(j, t)}
        </p>
      ) : (
        <>
          {!basic && j.s === 0 && j.deadline && (
            <p className="small">
              {t("Sök senast", "Apply by")} · {format(j.deadline)}
            </p>
          )}
          <div className="divider" />
          <div className="dialogtop stepHead">
            <h3>{t("Nästa steg", "Next step")}</h3>
            {j.s !== 4 &&
              (j.task.trim() ? (
                <button
                  type="button"
                  className="link"
                  onClick={() => update({ task: "" })}
                >
                  {t("Återställ förslag", "Reset suggestion")}
                </button>
              ) : (
                <span className="small">{t("Automatiskt", "Automatic")}</span>
              ))}
          </div>
          {j.s === 4 ? (
            <p className="small" role="status">
              {nextStep(j, t)}
            </p>
          ) : (
            <>
              <label className="field stepField">
                <input
                  aria-label={t("Uppgift", "Task")}
                  maxLength={200}
                  value={typingStep ? j.task : nextStep(j, t)}
                  placeholder={nextStep({ ...j, task: "" }, t)}
                  onFocus={() => focusStep(true)}
                  onBlur={() => focusStep(false)}
                  onChange={(e) => update({ task: e.target.value })}
                />
              </label>
              <div className="pair">
                {field("date", t("Datum", "Date"), "date")}
                {field("time", t("Tid", "Time"), "time")}
              </div>
            </>
          )}
          <label className="field">
            {t("Anteckningar", "Notes")}
            <textarea
              value={j.note}
              maxLength={20000}
              onChange={(e) => update({ note: e.target.value })}
            />
          </label>
        </>
      )}
      {(err || error) && <p role="alert">{error || err}</p>}
      <div className="foot">
        {job.rev > 0 && (
          <button
            type="button"
            className="link"
            onClick={() => save({ ...job, archived: !job.archived })}
          >
            {job.archived
              ? t("Återställ", "Restore")
              : t("Arkivera", "Archive")}
          </button>
        )}
        <button disabled={pending} className="primary push">
          {t("Spara", "Save")}
        </button>
      </div>
      {job.rev > 0 && (
        <>
          <div className="divider" />
          <h3>{t("Historik", "History")}</h3>
          {[...job.history].reverse().map(([s, d], i) => (
            <div className="timeline" key={i}>
              <Ring s={s} />
              {stages(t)[s]}
              <span className="mono">{format(d)}</span>
            </div>
          ))}
          <div className="foot">
            <button
              type="button"
              className="danger"
              onClick={() => {
                if (
                  confirm(
                    t(
                      "Ta bort ansökan och all historik?",
                      "Delete application and history?",
                    ),
                  )
                )
                  remove(job);
              }}
            >
              {t("Ta bort", "Delete")}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
