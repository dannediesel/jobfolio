import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  FileText,
  LockKeyhole,
  Upload,
  ScanText,
  ShieldCheck,
  Check,
  Trash2,
} from "lucide-react";
import type { T } from "./design";
const fileURL = (name: string) => chrome.runtime.getURL(name);
const key = "profileTextV1";
export async function fromTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !/^https?:/.test(tab.url || "")) throw Error();
  const [item] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
      const selection = window.getSelection()?.toString().trim();
      const article = document.querySelector<HTMLElement>(
        '[itemprop="description"],.jobs-description__content,#jobDescriptionText,.job-description,article,main,[role="main"]',
      );
      return (selection || article?.innerText || "").trim().slice(0, 20000);
    },
  });
  if (!item?.result) throw Error();
  const id = crypto.randomUUID();
  await chrome.storage.session.set({
    [id]: { ad: item.result, ts: Date.now() },
  });
  await chrome.tabs.create({ url: fileURL("index.html") + "?match=" + id });
}
export async function pdfText(file: File) {
  if (file.size > 8e6) throw Error();
  if (/\.txt$/i.test(file.name)) return file.text();
  const pdf = await import(fileURL("pdf.min.mjs"));
  pdf.GlobalWorkerOptions.workerSrc = fileURL("pdf.worker.min.mjs");
  const task = pdf.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false,
    useWasm: false,
    standardFontDataUrl: fileURL("standard_fonts/"),
    useSystemFonts: true,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 10) throw Error();
    let s = "";
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      for (const x of content.items)
        if (typeof x.str === "string") s += x.str + (x.hasEOL ? "\n" : " ");
      s += "\n";
      page.cleanup();
    }
    return s.trim();
  } finally {
    await task.destroy();
  }
}
function parts(s: string) {
  return s
    .replace(/\r/g, "")
    .split(/\n+|(?<=[.!?])\s+|[•▪]/)
    .flatMap((x) => x.match(/.{1,350}(?:\s|$)|.{350}/g) || [])
    .map((x) => x.trim())
    .filter((x) => x.length > 10 && !/^https?:|^[^ ]+@/i.test(x));
}
const dict = [
  "JavaScript",
  "TypeScript",
  "React",
  "Next.js",
  "Vue",
  "Angular",
  "Node.js",
  "Express",
  "HTML",
  "CSS",
  "C++",
  "C#",
  "Java",
  "Python",
  "SQL",
  "PostgreSQL",
  "MySQL",
  "GraphQL",
  "Git",
  "GitHub Actions",
  "AWS",
  "Azure",
  "Docker",
  "Kubernetes",
  "Linux",
  "Figma",
  "Excel",
  "Power BI",
  "Rust",
  "Kotlin",
  "Swift",
  ".NET",
  "PyTorch",
  "MATLAB",
  "Jenkins",
  "Scrum",
  "Playwright",
  "Spring",
  "FastAPI",
  "PHP",
  "MongoDB",
  "Vite",
  "Godot",
  "Redis",
  "Go",
  "Jira",
  "CI/CD",
  "TensorFlow",
  "Svelte",
];
export function tags(s: string) {
  const src = s
    .toLowerCase()
    .replace(/nodejs/g, "node.js")
    .replace(/react\.js/g, "react")
    .replace(/postgres\b/g, "postgresql");
  return dict.filter((k) =>
    new RegExp(
      "(^|[^a-zåäö0-9])" +
        k.toLowerCase().replace(/[.+]/g, "\\$&") +
        "(?=$|[^a-zåäö0-9])",
    ).test(src),
  );
}
const nice =
  /meriterande|plus\b|nice to have|preferred|bonus|advantage|not required|ej krav|inget krav/i;
const must =
  /\b(must|required|requires?|mandatory|krav|kräver|behöver|ska kunna)\b/i;
const weight = (x: string) =>
  (must.test(x) && !nice.test(x) ? 4 : nice.test(x) ? 2 : 0) +
  (tags(x).length ? 3 : 0) +
  (/erfarenhet|utveckl|experience|develop|kunskap|build|design/i.test(x)
    ? 1
    : 0);
type Pair = { line: string; proof?: string };
export function Match({ t }: { t: T }) {
  const [cv, setCV] = useState(""),
    [ad, setAd] = useState(""),
    [stored, setStore] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(""),
    [pairs, result] = useState<Pair[]>([]),
    [limited, limit] = useState(false),
    [example, setExample] = useState(false);
  const runner = useRef<Worker | null>(null),
    timeout = useRef(0);
  function stop() {
    runner.current?.terminate();
    runner.current = null;
    clearTimeout(timeout.current);
    setBusy("");
  }
  function reset() {
    stop();
    result([]);
    setErr("");
    setExample(false);
  }
  useEffect(() => {
    let alive = true;
    chrome.storage.local
      .get(key)
      .then((r) => {
        if (alive && typeof r[key] === "string") {
          setStore(r[key]);
          const text = r[key];
          setCV((prev) => prev || text);
        }
      })
      .catch(() =>
        setErr(
          t("Kunde inte läsa lokal profil.", "Local profile unavailable."),
        ),
      );
    const id = new URLSearchParams(location.search).get("match");
    if (id)
      void chrome.storage.session.get(id).then((r) => {
        const row = r[id] as { ts: number; ad: string } | undefined;
        if (
          alive &&
          row &&
          typeof row.ad === "string" &&
          Date.now() - row.ts < 120000
        )
          setAd(row.ad);
        void chrome.storage.session.remove(id);
        history.replaceState(null, "", location.pathname);
      });
    return () => {
      alive = false;
      stop();
    };
  }, []);
  async function upload(f: File) {
    reset();
    setBusy(t("Läser dokumentet…", "Reading document…"));
    try {
      const x = (await pdfText(f)).trim();
      if (x.length < 15 || x.length > 30000) throw Error();
      setCV(x);
    } catch {
      setErr(
        t(
          "Kunde inte läsa filen. Använd en textbaserad PDF (högst 10 sidor och 8 MB) eller klistra in texten.",
          "Use a text PDF (up to 10 pages, 8 MB) or paste the text.",
        ),
      );
    } finally {
      setBusy("");
    }
  }
  async function save(remove = false) {
    try {
      if (remove) {
        await chrome.storage.local.remove(key);
        reset();
        setCV("");
        setStore("");
      } else {
        await chrome.storage.local.set({ [key]: cv });
        setStore(cv);
      }
    } catch {
      setErr(
        t(
          "Kunde inte ändra den lokala profilen.",
          "Could not update local profile.",
        ),
      );
    }
  }
  function run() {
    result([]);
    setErr("");
    const lines = parts(ad).sort((a, b) => weight(b) - weight(a)),
      points = parts(cv);
    const req = lines.slice(0, 6),
      list = points.slice(0, 36);
    limit(lines.length > 6 || points.length > 36);
    if (!req.length || !list.length) {
      setErr(
        t(
          "Ange minst en hel mening i varje fält.",
          "Enter at least one full sentence per field.",
        ),
      );
      return;
    }
    setBusy(t("Startar den lokala modellen…", "Starting local model…"));
    const fail = () => {
      stop();
      setErr(
        t(
          "Analysen avbröts. Kontrollera att tillägget är komplett och försök igen i en uppdaterad webbläsare.",
          "Analysis failed. Check the installed files and use a current browser.",
        ),
      );
    };
    try {
      const w = new Worker(fileURL("matcher.js"), { type: "module" });
      runner.current = w;
      timeout.current = window.setTimeout(fail, 120000);
      w.onerror = fail;
      w.onmessage = ({ data }) => {
        if (w !== runner.current) return;
        if (data.error) {
          fail();
          return;
        }
        if (data.done) {
          setBusy(
            t("Jämför texter", "Comparing text") +
              " · " +
              data.done +
              " / " +
              data.total,
          );
          return;
        }
        const known = list.map(tags);
        const items = req.map((line, i) => {
          const terms = tags(line);
          const index = (data.rankings[i] as number[]).find(
            (j) =>
              !terms.length || terms.some((term) => known[j].includes(term)),
          );
          return { line, proof: index === undefined ? undefined : list[index] };
        });
        stop();
        result(items);
        requestAnimationFrame(() =>
          document.querySelector(".match-output")?.scrollIntoView({
            block: "start",
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
          }),
        );
      };
      w.postMessage({ cv: list, ad: req });
    } catch {
      fail();
    }
  }
  const hit = tags(ad).filter((x) => tags(cv).includes(x)),
    gap = tags(ad).filter((x) => !hit.includes(x));
  return (
    <div className="match">
      <div className="m-top">
        <div>
          <div className="m-eyebrow">
            <LockKeyhole size={14} />{" "}
            {t("Lokalt i din webbläsare", "On this browser")}
          </div>
          <h1>{t("Matcha ditt CV", "Match your CV")}</h1>
          <p>
            {t(
              "Se vilka delar av ditt CV som passar annonsen och vad du kan förtydliga.",
              "Find relevant examples from your CV and see what to clarify.",
            )}
          </p>
        </div>
        <button
          className="m-light"
          disabled={!!busy}
          onClick={() => {
            if (
              (ad || cv) &&
              !confirm(
                t(
                  "Byt texterna i vyn mot ett exempel? Ditt sparade CV påverkas inte.",
                  "Replace the current text with an example? Your saved CV is unchanged.",
                ),
              )
            )
              return;
            reset();
            setExample(true);
            setCV(
              "Software engineering student, Linköping University.\nBuilt a word game with React and TypeScript.\nDesigned an Express API backed by PostgreSQL.\nContributed regression tests to an open-source project on GitHub.",
            );
            setAd(
              "Vi söker en student till vårt utvecklingsteam i Linköping.\nDu ska kunna bygga användargränssnitt med React.\nDu kommer att utveckla API:er och arbeta med relationsdatabaser.\nErfarenhet av Docker är meriterande.",
            );
          }}
        >
          {t("Prova ett exempel", "Try an example")}
        </button>
      </div>
      <div className="m-cols">
        <div className="m-pane">
          <div className="m-head">
            <FileText size={20} />
            <label htmlFor="m-cv">{t("Ditt CV", "Your CV")}</label>
            <button
              className="m-file"
              disabled={!!busy}
              onClick={() => document.getElementById("m-upload")?.click()}
            >
              <Upload size={15} />
              {t("Läs PDF / TXT", "Open PDF / TXT")}
            </button>
            <input
              id="m-upload"
              type="file"
              hidden
              accept=".txt,.pdf"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void upload(f);
                e.target.value = "";
              }}
            />
          </div>
          <textarea
            disabled={!!busy}
            spellCheck={false}
            id="m-cv"
            maxLength={30000}
            value={cv}
            placeholder={t(
              "Läs in ditt CV eller klistra in några rader om dina projekt och erfarenheter.",
              "Load your CV or paste details of your projects and experience.",
            )}
            onChange={(e) => {
              reset();
              setCV(e.target.value);
            }}
          />
          <div className="m-under">
            <button
              className="link"
              disabled={!cv.trim() || !!busy || stored === cv || example}
              onClick={() => save()}
            >
              {stored && stored === cv ? (
                <>
                  <Check size={14} />
                  {t("Sparat lokalt", "Saved locally")}
                </>
              ) : stored ? (
                t("Uppdatera sparat CV", "Update saved CV")
              ) : (
                t("Spara CV lokalt", "Save CV locally")
              )}
            </button>
            {stored && (
              <button
                disabled={!!busy}
                className="danger"
                onClick={() => {
                  if (
                    confirm(
                      t(
                        "Ta bort sparad CV-text och töm fältet?",
                        "Delete saved CV text and clear the field?",
                      ),
                    )
                  )
                    void save(true);
                }}
              >
                <Trash2 size={14} />
                {t("Radera", "Delete")}
              </button>
            )}
          </div>
        </div>
        <div className="m-pane">
          <div className="m-head">
            <ScanText size={20} />
            <label htmlFor="m-ad">{t("Jobbannons", "Job listing")}</label>
            <button
              disabled={!!busy || !ad}
              className="m-file"
              onClick={() => {
                reset();
                setAd("");
              }}
            >
              {t("Rensa", "Clear")}
            </button>
          </div>
          <textarea
            id="m-ad"
            disabled={!!busy}
            spellCheck={false}
            value={ad}
            maxLength={20000}
            placeholder={t(
              "Klistra in arbetsuppgifter och krav, eller välj Matcha mot CV i tillägget när du läser en annons.",
              "Paste responsibilities and requirements, or select Match CV from the extension on a listing.",
            )}
            onChange={(e) => {
              reset();
              setAd(e.target.value);
            }}
          />
          <div className="m-under">
            {example
              ? t("Fiktivt exempel", "Fictional example")
              : t(
                  "Kontrollera texten innan du jämför.",
                  "Review the text before comparing.",
                )}
          </div>
        </div>
      </div>
      <div className="m-foot">
        <div className="m-lock">
          <ShieldCheck size={22} />
          <small>
            {t(
              "Analysen körs på datorn. Bara CV-text som du själv sparar finns kvar när du stänger fliken.",
              "Runs on your device. Only CV text you save remains after closing this tab.",
            )}
          </small>
        </div>
        {busy ? (
          <div className="cluster">
            <span role="status">{busy}</span>
            {runner.current && (
              <button className="link" onClick={stop}>
                {t("Avbryt", "Cancel")}
              </button>
            )}
          </div>
        ) : (
          <button
            className="primary"
            id="compare"
            disabled={!cv.trim() || !ad.trim()}
            onClick={run}
          >
            {t("Analysera matchning", "Compare with CV")}{" "}
            <ArrowRight size={17} />
          </button>
        )}
      </div>
      {err && <p role="alert">{err}</p>}
      {!!pairs.length && (
        <section className="match-output" aria-live="polite">
          <div className="m-eyebrow">
            Multilingual E5 · {t("Lokal analys", "Local analysis")}
          </div>
          <h2>{t("Det här kan du lyfta", "What to highlight")}</h2>
          <p>
            {t(
              "Modellen jämför texternas betydelse. För rader med kända teknikord visas bara utdrag som nämner minst ett av dem. Kontrollera själv att utdraget styrker kravet.",
              "The model compares meaning. For lines with recognized technology terms, only excerpts mentioning at least one such term are shown. Check each suggestion.",
            )}
          </p>
          {limited && (
            <small>
              {t(
                "Urval av högst sex annonsavsnitt och de första 36 CV-avsnitten.",
                "Selection of up to six ad excerpts and the first 36 CV excerpts.",
              )}
            </small>
          )}
          <div className="m-cols tags">
            {[
              [t("Finns i båda texterna", "In both texts"), hit],
              [t("Endast i annonsen", "Only in the listing"), gap],
            ].map(([label, data]) => (
              <div key={String(label)}>
                <strong>{label}</strong>
                <div>
                  {(data as string[]).map((x) => (
                    <span key={x}>{x}</span>
                  ))}
                  {!data.length && (
                    <small>
                      {t(
                        "Inga igenkända teknikord",
                        "No recognized technology terms",
                      )}
                    </small>
                  )}
                </div>
              </div>
            ))}
          </div>
          <p className="small">
            {t(
              "Teknikorden hittas med en ordlista. Ett saknat ord betyder inte att ett krav är ouppfyllt.",
              "Technology terms come from a dictionary. Missing words do not imply missing skills.",
            )}
          </p>
          {pairs.map(({ line, proof }, i) => (
            <div className="m-cols evidence" key={i}>
              <div>
                <small>
                  {nice.test(line)
                    ? t("Möjlig merit", "Potential preference")
                    : must.test(line)
                      ? t("Möjligt krav", "Possible requirement")
                      : t("Från annonsen", "From listing")}
                </small>
                <p>{line}</p>
              </div>
              <div>
                <small>
                  {proof
                    ? t("Närmaste CV-utdrag", "Closest CV excerpt")
                    : t("Kontrollera själv", "Review manually")}
                </small>
                <p>
                  {proof ??
                    t(
                      "Hittade inget av dessa teknikord i de analyserade CV-utdragen",
                      "None of these terms appeared in the analyzed CV excerpts",
                    ) +
                      " · " +
                      tags(line).join(", ")}
                </p>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
