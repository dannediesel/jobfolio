import { useEffect, useRef, useState } from "react";
import {
  LockKeyhole,
  Upload,
  ArrowUpRight,
  Bookmark,
  Check,
  Search,
  FileText,
  RefreshCw,
} from "lucide-react";
import {
  accept,
  asJob,
  collect,
  prelim,
  words,
  junior,
  type Candidate,
  type Place,
} from "./search";
import { pdfText, tags } from "./match";
import type { Job } from "./model";
import type { T } from "./design";
import { keyFor } from "./sources";
const profile = "profileTextV1";
type Hit = Candidate & { quote?: string };
function snippets(text: string) {
  return text
    .split(/\n+|[•▪]|(?<=[.!?])\s+/)
    .map((x) => x.trim())
    .filter((x) => x.length > 12 && !/@|https?:|\+46\s?\d/.test(x))
    .map((x) => x.slice(0, 255))
    .sort((a, b) => tags(b).length - tags(a).length)
    .slice(0, 8);
}
export function Finder({
  t,
  active,
  jobs,
  save,
}: {
  t: T;
  active: boolean;
  jobs: Job[];
  save: (job: Job) => Promise<boolean>;
}) {
  const [place, region] = useState<Place>("link"),
    [scope, filter] = useState("all"),
    [cv, setCV] = useState(""),
    [stored, store] = useState(""),
    [name, label] = useState(""),
    [progress, busy] = useState(""),
    [issue, warn] = useState(""),
    [hits, show] = useState<Hit[]>([]),
    [count, total] = useState(-1),
    [saving, mark] = useState(""),
    [expanded, expand] = useState(false),
    [storageError, storageWarn] = useState(false);
  const file = useRef<HTMLInputElement>(null),
    serial = useRef(0),
    agent = useRef<Worker | null>(null),
    request = useRef<AbortController | null>(null),
    timer = useRef(0),
    opened = useRef(false);
  function cancel() {
    serial.current++;
    agent.current?.terminate();
    agent.current = null;
    request.current?.abort();
    clearTimeout(timer.current);
    busy("");
  }
  function clear() {
    cancel();
    warn("");
    show([]);
    total(-1);
  }
  useEffect(
    () => () => {
      cancel();
    },
    [],
  );
  useEffect(() => {
    if (!active || opened.current) return;
    opened.current = true;
    const id = serial.current;
    void chrome.storage.local
      .get(profile)
      .then((r) => {
        const val = r[profile];
        if (typeof val === "string" && val.trim()) {
          store(val);
          if (serial.current === id && !cv) {
            setCV(val);
            label(t("Sparat CV", "Saved CV"));
            void run(val);
          }
        }
      })
      .catch(() => storageWarn(true));
  }, [active]);
  async function pick(f: File) {
    clear();
    setCV("");
    label("");
    expand(false);
    const n = serial.current;
    busy(t("Läser ditt CV lokalt…", "Reading your CV locally…"));
    try {
      const text = (await pdfText(f)).trim();
      if (n !== serial.current) return;
      if (text.length < 20 || text.length > 30000) throw Error();
      setCV(text);
      label(f.name);
      void run(text);
    } catch {
      if (n === serial.current) {
        busy("");
        warn(
          t(
            "Kunde inte läsa CV:t. Välj en textbaserad PDF eller TXT på högst 8 MB och 30 000 tecken. PDF får ha högst 10 sidor.",
            "Choose a text-based PDF or TXT up to 8 MB and 30,000 characters, max 10 PDF pages.",
          ),
        );
      }
    }
  }
  async function remember(remove = false) {
    storageWarn(false);
    try {
      if (remove) {
        await chrome.storage.local.remove(profile);
        store("");
        clear();
        setCV("");
        label("");
        expand(false);
      } else {
        await chrome.storage.local.set({ [profile]: cv });
        store(cv);
      }
    } catch {
      storageWarn(true);
    }
  }
  async function run(text: string, p = place, mode = scope) {
    clear();
    const n = serial.current;
    if (text.trim().length < 20) return;
    const ctrl = new AbortController();
    request.current = ctrl;
    busy(
      t(
        "Hämtar annonser från Platsbanken…",
        "Fetching listings from Platsbanken…",
      ),
    );
    timer.current = window.setTimeout(() => ctrl.abort(), 30000);
    let pool: Awaited<ReturnType<typeof collect>>;
    try {
      pool = await collect(p, ctrl.signal);
      if (n !== serial.current) return;
    } catch {
      if (n === serial.current) {
        busy("");
        warn(
          t(
            "Kunde inte nå Platsbanken. Kontrollera internet och tilläggets åtkomst till JobSearch och försök igen.",
            "Could not reach Platsbanken. Check the connection and extension permissions, then try again.",
          ),
        );
      }
      return;
    }
    clearTimeout(timer.current);
    const partial =
      pool.failures > 0
        ? t(
            "Några sökningar misslyckades. Urvalet är mindre än vanligt.",
            "Some requests failed. Showing a smaller sample.",
          )
        : "";
    warn(partial);
    const skills = tags(text),
      terms = words(text),
      chunks = snippets(text);
    const known = new Set(jobs.map((j) => keyFor(j.url)));
    const all = pool.ads
      .filter((x) => !known.has(keyFor(x.link)))
      .map((x) => prelim(x, text, skills, terms, tags))
      .filter((c) => accept(c, p, mode, junior.test(text)))
      .sort((a, b) => b.score - a.score);
    const shortlist = all.slice(0, 16);
    total(all.length);
    if (!shortlist.length) {
      busy("");
      return;
    }
    const fallback = () => {
      if (serial.current !== n) return;
      cancel();
      show(shortlist.slice(0, 8));
      warn(
        [
          partial,
          t(
            "AI-analysen kunde inte slutföras. Visar bara träffar från lokala sökord och yrkesområden.",
            "AI analysis unavailable. Showing local keyword and occupation matches only.",
          ),
        ].join(" "),
      );
    };
    try {
      if (!chunks.length) {
        fallback();
        return;
      }
      busy(
        t(
          "Jämför annonser med ditt CV på datorn…",
          "Comparing listings on your device…",
        ),
      );
      const w = new Worker(chrome.runtime.getURL("matcher.js"), {
        type: "module",
      });
      agent.current = w;
      timer.current = window.setTimeout(fallback, 120000);
      w.onerror = fallback;
      w.onmessage = ({ data }) => {
        if (n !== serial.current) return;
        if (data.error) {
          fallback();
          return;
        }
        if (data.done) {
          busy(
            t("Analyserar lokalt", "Analyzing locally") +
              " · " +
              data.done +
              " / " +
              data.total,
          );
          return;
        }
        const ranked = shortlist
          .map((c, i) => ({
            ...c,
            quote: chunks[data.rankings[i][0]],
            sim: data.similarities[i] as number,
            final: c.score + (data.similarities[i] - 0.75) * 65,
          }))
          .sort((a, b) => b.final - a.final);
        cancel();
        show(ranked.slice(0, 8));
      };
      w.postMessage({
        cv: chunks,
        ad: shortlist.map((c) =>
          [
            c.x.title,
            c.x.occupation,
            c.shared.join(" "),
            c.x.desc.slice(0, 300),
          ].join(". "),
        ),
      });
    } catch {
      fallback();
    }
  }
  const keys = new Set(jobs.map((j) => keyFor(j.url)));
  const upload = () => file.current?.click();
  return (
    <section className="match finder">
      <div className="m-eyebrow">
        <LockKeyhole size={15} />
        {t("CV:t stannar i webbläsaren", "Your CV stays in your browser")}
      </div>
      <h1>{t("Hitta jobb med ditt CV", "Find jobs with your CV")}</h1>
      <p className="f-sub">
        {t(
          "Ladda upp ditt CV så hämtar Jobfolio annonser från Platsbanken och väljer ut jobb som passar din profil.",
          "Upload your CV. Jobfolio fetches listings from Platsbanken and picks roles that fit your profile.",
        )}
      </p>
      <div className="f-start">
        <div className="f-filters">
          <label>
            {t("Var vill du jobba?", "Location")}
            <select
              id="where"
              value={place}
              disabled={!!progress && !cv}
              onChange={(e) => {
                const v = e.target.value as Place;
                region(v);
                if (cv) void run(cv, v);
              }}
            >
              <option value="link">Linköping</option>
              <option value="remote">
                {t("Distans · Sverige", "Remote · Sweden")}
              </option>
              <option value="se">{t("Hela Sverige", "All of Sweden")}</option>
            </select>
          </label>
          <label>
            {t("Visa", "Show")}
            <select
              id="scope"
              value={scope}
              disabled={!!progress && !cv}
              onChange={(e) => {
                filter(e.target.value);
                if (cv) void run(cv, place, e.target.value);
              }}
            >
              <option value="all">
                {t("Alla förslag", "All suggestions")}
              </option>
              <option value="entry">
                {t("Student, deltid & junior", "Student, part-time & junior")}
              </option>
              <option value="part">{t("Deltid", "Part-time")}</option>
              <option value="it">Data / IT</option>
            </select>
          </label>
        </div>
        {place === "remote" && (
          <p className="f-remote">
            {t(
              "Endast jobb som är märkta som distansarbete och där annonsen bekräftar det. Hybridjobb och otydliga annonser filtreras bort.",
              "Only jobs tagged as remote with supporting wording in the listing. Hybrid and unclear listings are excluded.",
            )}
          </p>
        )}
        <input
          id="find-upload"
          ref={file}
          type="file"
          accept=".pdf,.txt"
          hidden
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            if (f) void pick(f);
            e.currentTarget.value = "";
          }}
        />
        {!cv ? (
          <button
            className="f-drop"
            disabled={!!progress}
            onClick={upload}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files[0];
              if (f) void pick(f);
            }}
          >
            <Upload size={23} />
            <b>{t("Välj CV och hitta jobb", "Choose CV and find jobs")}</b>
            <span>
              {t(
                "Dra hit en PDF eller TXT · max 8 MB",
                "Drop a PDF or TXT here · up to 8 MB",
              )}
            </span>
          </button>
        ) : (
          <div className="f-row">
            <button
              className="f-name"
              onClick={() => expand(!expanded)}
              aria-expanded={expanded}
            >
              <FileText size={17} />
              <span>{name}</span>
            </button>
            <button className="link" onClick={upload}>
              {t("Byt CV", "Change CV")}
            </button>
            <button
              className="link"
              onClick={() => {
                clear();
                label("");
                setCV("");
                expand(false);
              }}
            >
              {t("Rensa", "Clear")}
            </button>
            {!progress && (
              <button className="primary" onClick={() => void run(cv)}>
                <RefreshCw size={15} />
                {t("Sök igen", "Refresh")}
              </button>
            )}
          </div>
        )}
        {expanded && cv && (
          <textarea readOnly aria-label="CV" spellCheck={false} value={cv} />
        )}
        <div className="f-row f-privacy">
          <span>
            {t(
              "Sökningen startar direkt. JobSearch får valt område och fasta sökfilter. CV:t analyseras lokalt.",
              "Search starts immediately. JobSearch receives the location and preset filters. CV analysis runs locally.",
            )}
          </span>
          {cv && stored !== cv && (
            <button className="link" onClick={() => void remember()}>
              {t("Spara CV lokalt", "Save CV locally")}
            </button>
          )}
          {stored && (
            <button className="link" onClick={() => void remember(true)}>
              <Check size={14} />
              {t("Radera sparat CV", "Delete saved CV")}
            </button>
          )}
        </div>
        {storageError && (
          <p role="alert">
            {t(
              "Kunde inte läsa eller ändra det sparade CV:t.",
              "Could not read or change the saved CV.",
            )}
          </p>
        )}
      </div>
      <div aria-live="polite">
        {progress && (
          <div className="f-row f-progress">
            <Search size={18} />
            {progress}
            <button className="link" onClick={clear}>
              {t("Avbryt", "Cancel")}
            </button>
          </div>
        )}
        {issue && <p role="alert">{issue}</p>}
        {!progress && count >= 0 && (
          <div className="f-summary">
            <h2>
              {hits.length
                ? t("Jobb för dig", "Jobs for you")
                : t("Inga tydliga träffar", "No clear matches")}
            </h2>
            <p>
              {hits.length
                ? t(
                    "Urval från Platsbanken · " +
                      count +
                      " annonser efter filtrering. Upp till 16 jämförs närmare.",
                    "Platsbanken sample · " +
                      count +
                      " listings after filtering. Up to 16 compared in detail.",
                  )
                : t(
                    "Prova ett bredare område eller välj Alla förslag. Redan sparade jobb har räknats bort.",
                    "Try a wider area or All suggestions. Saved roles are excluded.",
                  )}
            </p>
          </div>
        )}
      </div>
      {hits.map(({ x, shared, studentRole, quote, tech, same }) => {
        const saved = keys.has(keyFor(x.link));
        return (
          <article className="f-card" key={x.id}>
            <div className="f-details">
              <p className="f-meta">
                {[
                  x.org,
                  place === "remote" ? t("Distans", "Remote") : x.city,
                  x.time,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <h3>
                <a href={x.link} target="_blank" rel="noopener noreferrer">
                  {x.title}
                </a>
              </h3>
              <p className="f-why">
                {[
                  tech ? t("IT-profil", "IT profile") : "",
                  studentRole
                    ? t("Möjligt studentjobb", "Potential student job")
                    : /junior/i.test(x.title)
                      ? t("Juniorroll", "Junior role")
                      : "",
                  shared.length
                    ? t("I båda texterna", "In both texts") +
                      " · " +
                      shared.slice(0, 5).join(", ")
                    : !tech && same.length
                      ? t("Gemensamma ord", "Shared words") +
                        " · " +
                        same.slice(0, 4).join(", ")
                      : "",
                ]
                  .filter(Boolean)
                  .join("  ·  ")}
              </p>
              <details>
                <summary>{t("Granska matchningen", "Review match")}</summary>
                {place === "remote" && x.remoteProof && (
                  <>
                    <b>
                      {t(
                        "Distans enligt annonsen",
                        "Remote work in the listing",
                      )}
                    </b>
                    <p>{x.remoteProof}</p>
                  </>
                )}
                {quote && (
                  <>
                    <b>
                      {t(
                        "Närmaste utdrag ur ditt CV",
                        "Closest excerpt from your CV",
                      )}
                    </b>
                    <p>{quote}</p>
                  </>
                )}
                <b>{t("Ur annonsen", "From the listing")}</b>
                <p>
                  {x.desc.slice(0, 640)}
                  {x.desc.length > 640 ? "…" : ""}
                </p>
              </details>
            </div>
            <div className="f-actions">
              <a
                className="primary"
                href={x.link}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("Visa annons", "View listing")} <ArrowUpRight size={16} />
              </a>
              <button
                className="link"
                disabled={saved || !!saving}
                onClick={async () => {
                  mark(x.id);
                  try {
                    if (!(await save(asJob(x))))
                      warn(
                        t(
                          "Kunde inte spara jobbet.",
                          "Could not save this job.",
                        ),
                      );
                  } finally {
                    mark("");
                  }
                }}
              >
                {saved ? <Check size={16} /> : <Bookmark size={16} />}
                {saved ? t("Sparat", "Saved") : t("Spara jobb", "Save job")}
              </button>
              {x.deadline && (
                <small>
                  {t("Ansök senast ", "Apply by ")}
                  {x.deadline}
                </small>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
