import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Check, ChevronDown, MousePointer2, Globe2 } from "lucide-react";
import { advance, ease, reveal, weights, type Cue } from "./introMotion";
import { terrain } from "./terrain";
import { logos } from "./marks";
import { validLogo, type Job, type Prefs } from "./model";
export type T = (sv: string, en: string) => string;
export const languages =
  (p: Prefs): T =>
  (sv, en) =>
    p.lang === "sv" ? sv : en;
export function Brand() {
  return (
    <div className="brand">
      <svg
        aria-hidden="true"
        width="32"
        height="32"
        viewBox="0 0 64 64"
        fill="none"
        stroke="currentColor"
        strokeWidth="5.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M26 20 28 16 Q29 13 33 13 H50 Q54 13 52 17 L47 33" />
        <path d="M11 45 18 29 Q19 26 23 26 H39 Q43 26 42 30 L37 45" />
      </svg>
      Tabphase
    </div>
  );
}
export function Button({
  label,
  click,
  children,
  on = false,
}: {
  label: string;
  click: () => void;
  children: ReactNode;
  on?: boolean;
}) {
  return (
    <button
      type="button"
      className={"ic " + (on ? "on" : "")}
      aria-label={label}
      title={label}
      onClick={click}
    >
      {children}
    </button>
  );
}
const art = terrain();
export function Terrain({ left }: { left: number }) {
  return (
    <div
      className="scene"
      style={
        { "--rise": Math.max(0, 2 - left) * -14 + "px" } as React.CSSProperties
      }
      dangerouslySetInnerHTML={{ __html: art }}
    />
  );
}
export function Company({ job }: { job: Job }) {
  const idx = [
    "Nordform",
    "Luma",
    "Forma",
    "Fjord",
    "Orbit",
    "Klint",
    "Vektor",
    "Ateljé",
    "Linje",
  ].indexOf(job.name);
  return (
    <div className="co">
      {validLogo(job.logo) ? (
        <img src={job.logo} alt="" className="employerMark" />
      ) : idx !== -1 && document.body.dataset.page === "demo" ? (
        <svg
          viewBox="0 0 36 36"
          aria-hidden
          dangerouslySetInnerHTML={{ __html: logos[idx] }}
        />
      ) : (
        <b className="monogram">{job.name[0]?.toUpperCase()}</b>
      )}
      <span>{job.name}</span>
    </div>
  );
}
export function Ring({ s }: { s: number }) {
  return (
    <span className={"ring r" + s} aria-hidden>
      {s === 3 ? <Check size={10} /> : null}
    </span>
  );
}
export function Modal({
  close,
  children,
  cl = "",
}: {
  close: () => void;
  children: ReactNode;
  cl?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={cl}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      {children}
    </dialog>
  );
}
type ThemeProps = { p: Prefs; pick: (p: Prefs) => void };
export function Themes({ p, pick }: ThemeProps) {
  const t = languages(p);
  return (
    <div className="palettes">
      {(["night", "sea", "iris"] as const).map((theme, i) => (
        <button
          type="button"
          key={theme}
          aria-pressed={p.theme === theme}
          onClick={() => pick({ ...p, theme })}
        >
          <i className={theme} />
          {[t("Midnatt", "Midnight"), t("Skärgård", "Archipelago"), "Iris"][i]}
        </button>
      ))}
    </div>
  );
}
// Three independent contour families move at different depths. The illustration is local SVG.
function Ridge({ layer }: { layer: number }) {
  return (
    <svg
      viewBox="0 0 1440 400"
      preserveAspectRatio="none"
      className={"ridge layer" + layer}
      aria-hidden
    >
      {Array.from({ length: 44 }, (_, k) => {
        let d = "",
          a = k / 44;
        for (let x = -20; x <= 1460; x += 8) {
          const t = x / 1440,
            peak = (u: number, w: number) =>
              Math.exp(-Math.pow((t - u) / w, 2));
          const y =
            [
              202 -
                163 * peak(0.25 - 0.11 * a, 0.19) -
                128 * peak(0.79 + 0.14 * a, 0.16) +
                a * 172,
              259 -
                170 * peak(0.94 - 0.15 * a, 0.28) -
                130 * peak(0.04 + 0.15 * a, 0.22) +
                a * 160,
              334 -
                145 * peak(0.34 + 0.22 * a, 0.27) -
                86 * peak(1.05 - 0.08 * a, 0.2) +
                a * 120,
            ][layer] +
            6 * Math.sin(x / 54 + a * 3 + layer);
          d += (x < -19 ? "M" : "L") + x + " " + y.toFixed(1);
        }
        return (
          <path
            key={k}
            d={d}
            fill="none"
            stroke="currentColor"
            opacity={(1 - a ** 2) * [0.43, 0.57, 0.72][layer]}
            strokeWidth=".94"
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
    </svg>
  );
}
const waves = (
  <div className="waves">
    <div className="rising" />
    {[0, 1, 2].map((n) => (
      <Ridge key={n} layer={n} />
    ))}
  </div>
);
export function Intro({
  p,
  pick,
  enter,
  demo,
}: ThemeProps & { enter: () => void; demo: boolean }) {
  const t = languages(p),
    [active, set] = useState(0),
    [tried, tryIt] = useState(false),
    stage = useRef<HTMLDivElement>(null);
  function jump(i: number) {
    // The sticky stage animates the change, independent of browser scroll speed.
    window.scrollTo({
      top: Math.max(0, Math.min(2, i)) * stage.current!.offsetHeight,
      behavior: "instant",
    });
  }
  useLayoutEffect(() => {
    const el = stage.current!,
      reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const chapters = Array.from(
      el.querySelectorAll<HTMLElement>(".chapter"),
      (node) => ({
        node,
        parts: Array.from(node.querySelectorAll<HTMLElement>("[data-cue]")),
      }),
    );
    const position = () =>
      Math.min(2, Math.max(0, scrollY / Math.max(1, el.offsetHeight)));
    let current = weights(Math.round(position()));
    let frame = 0,
      previousTime = 0,
      selected = -1;
    function paint() {
      const activeIndex = current.indexOf(Math.max(...current));
      if (activeIndex !== selected) {
        selected = activeIndex;
        set(selected);
      }
      const [first, middle, last] = current.map(ease);
      const landscape = (middle + 2 * last) / (first + middle + last);
      el.style.setProperty("--pos", String(landscape));
      el.style.setProperty("--sun", String(ease(1 - current[0])));
      const hint = reveal("action", current[selected]);
      el.style.setProperty("--hint", String(hint));
      el.style.setProperty(
        "--hint-visibility",
        hint > 0.02 ? "visible" : "hidden",
      );
      chapters.forEach(({ node, parts }, i) => {
        const weight = current[i];
        node.inert = weight < 0.74;
        const visible = reveal("title", weight) > 0;
        node.style.visibility = visible ? "visible" : "hidden";
        if (!visible) return;
        const direction = Math.sign(i - landscape);
        for (const part of parts) {
          const value = reveal(part.dataset.cue as Cue, weight);
          part.style.setProperty("--reveal", String(value));
          part.style.setProperty("--lift", String(direction * (1 - value)));
        }
      });
    }
    function tick(now: number) {
      frame = 0;
      const x = position();
      const target = weights(reduced.matches ? Math.round(x) : x);
      current = reduced.matches
        ? target
        : advance(current, target, Math.max(0, now - previousTime));
      previousTime = now;
      paint();
      if (current !== target) frame = requestAnimationFrame(tick);
    }
    function draw() {
      if (frame) return;
      previousTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
    function key(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (["ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        if (!e.repeat)
          jump(Math.round(position()) + (e.key === "ArrowDown" ? 1 : -1));
      }
    }
    paint();
    reduced.addEventListener("change", draw);
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", draw, { passive: true });
    window.addEventListener("resize", draw);
    return () => {
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", draw);
      window.removeEventListener("scroll", draw);
      window.removeEventListener("resize", draw);
      window.removeEventListener("keydown", key);
    };
  }, []);
  return (
    <div className="story">
      <div className="snap" aria-hidden />
      <div className="snap" aria-hidden />
      <div className="snap" aria-hidden />
      <div className="stage" ref={stage}>
        <div className="introbar">
          <Brand />
          <button
            className="locale"
            onClick={() => pick({ ...p, lang: p.lang === "sv" ? "en" : "sv" })}
          >
            <Globe2 size={16} />
            {t("English", "Svenska")}
          </button>
          <button className="lite" onClick={enter}>
            {t("Hoppa över", "Skip")}
          </button>
        </div>
        {waves}
        <section className="chapter first">
          <h1 data-cue="title">
            {t("Ett jobb", "One job")}
            <br />
            <em>{t("i taget.", "at a time.")}</em>
          </h1>
          <p data-cue="copy">
            {t(
              "Hela ditt jobbsökande, på ett ställe.",
              "Your entire job search, in one place.",
            )}
          </p>
        </section>
        <section className="chapter second">
          <div>
            <h2 data-cue="title">
              {t("En annons.", "One listing.")}
              <br />
              <em>{t("Ett klick.", "One click.")}</em>
            </h2>
            <p data-cue="copy">
              {t(
                "Fäst Tabphase i verktygsfältet. Klicka på ikonen när du hittar ett jobb du gillar. Om något saknas får du fylla i det själv.",
                "Pin Tabphase to your toolbar. Click its icon on a job you like. You can fill in any missing details.",
              )}
            </p>
          </div>
          <div className="sample" data-cue="detail">
            <div className="browserline">
              <i />
              <i />
              <i />
              <span className="push mono">jobb.example</span>
              <button
                aria-label={t("Prova ikonen", "Try the icon")}
                onClick={() => tryIt(!tried)}
              >
                <Brand />
              </button>
            </div>
            {tried ? (
              <div className="paper" key="saved">
                <span className="confirm">
                  <Check size={19} />
                  {t("Annons sparad", "Job saved")}
                </span>
                <h3>Frontend Engineer</h3>
                <span className="small">Linje · Linköping</span>
                <div className="foot">
                  <button className="link" onClick={() => tryIt(false)}>
                    {t("Ångra", "Undo")}
                  </button>
                  <button className="primary" onClick={() => jump(2)}>
                    {t("Fortsätt", "Continue")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="paper" key="listing">
                <span className="small">Linje · Linköping</span>
                <h3>Frontend Engineer</h3>
                <div className="skeleton" />
                <button className="link" onClick={() => tryIt(true)}>
                  <MousePointer2 size={16} />
                  {t("Prova att spara", "Try saving")}
                </button>
              </div>
            )}
          </div>
        </section>
        <section className="chapter last">
          <h2 data-cue="title">
            {t("Din egen", "Make it")} <em>{t("rytm.", "yours.")}</em>
          </h2>
          <p data-cue="copy">
            {demo
              ? t(
                  "Utforska med exempeldata. Allt återställs när du laddar om sidan.",
                  "Explore sample jobs. Reload to reset the demo.",
                )
              : t(
                  "Dina ansökningar stannar i den här webbläsaren. Du kan byta tema när du vill.",
                  "Your jobs stay in this browser. You can change themes anytime.",
                )}
          </p>
          <div data-cue="detail">
            <Themes p={p} pick={pick} />
          </div>
          <button data-cue="action" className="primary start" onClick={enter}>
            {demo
              ? t("Öppna demon", "Open demo")
              : t("Öppna Tabphase", "Open Tabphase")}
          </button>
        </section>
        <div className="steps">
          {[0, 1, 2].map((n) => (
            <button
              key={n}
              aria-label={
                [
                  t("Introduktion", "Introduction"),
                  t("Spara jobb", "Save jobs"),
                  t("Välj tema", "Choose theme"),
                ][n]
              }
              aria-current={active === n ? "step" : undefined}
              className={active === n ? "current" : ""}
              onClick={() => jump(n)}
            >
              <i />
            </button>
          ))}
        </div>
        {active < 2 && (
          <button className="follow" onClick={() => jump(active + 1)}>
            {active
              ? t("Välj tema", "Choose theme")
              : t("Se hur det fungerar", "See how it works")}
            <ChevronDown size={18} />
          </button>
        )}
      </div>
    </div>
  );
}
