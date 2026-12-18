import {
  blank,
  cleanURL,
  validDay,
  validLogo,
  day,
  type Job,
  type Result,
} from "./model";
import { identify, keyFor, type Source } from "./sources";

type Hints = Partial<
  Pick<
    Job,
    "name" | "role" | "city" | "employment" | "workplace" | "deadline" | "logo"
  >
>;
type Page = {
  url: string;
  heading: string;
  blocks: string[];
  confirmed?: boolean;
  closed?: boolean;
  hints?: Hints;
  pageTitle?: string;
  multiple?: boolean;
  truncated?: boolean;
};

// Chrome serializes this function. Do not close over code from the worker.
export function readPage(source: Source = "Other"): Page {
  const hints: Hints = {};
  const visible = (el: Element) =>
    !el.closest(
      'form,[hidden],[aria-hidden="true"],[contenteditable],input,textarea,select',
    ) &&
    !el.querySelector("input,textarea,select,[contenteditable]") &&
    el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const read = (el?: Element | null) =>
    el && visible(el)
      ? ((el as HTMLElement).innerText || "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 200)
      : "";
  const first = (selector: string) =>
    Array.from(document.querySelectorAll(selector))
      .slice(0, 8)
      .map(read)
      .find(Boolean) || "";
  const terms = (selector: string, pattern: RegExp) =>
    Array.from(document.querySelectorAll(selector))
      .slice(0, 40)
      .map(read)
      .find((v) => pattern.test(v));
  const messages = Array.from(
    document.querySelectorAll(
      'h1,h2,.topcard__closed-job,.jobsearch-JobInfoHeader-expiredJobText,[role="status"],[role="alert"],.application-confirmation,.confirmation-message,[data-testid="application-success"]',
    ),
  )
    .slice(0, 40)
    .map(read);
  const confirmed = messages.some((s) =>
    /^(?:tack för (?:din ansökan|att du (?:har )?ansökt)|vi har (?:tagit emot|mottagit) din ansökan|din ansökan (?:har skickats|är (?:skickad|mottagen))|(?:thank you|thanks) for (?:applying|your application)|(?:your )?application (?:submitted|received|has been (?:successfully )?(?:submitted|received)|was successfully submitted))(?:[.!]|$)/i.test(
      s,
    ),
  );
  const closed = messages.some((s) =>
    /^(?:this job (?:has expired|is no longer available)|no longer accepting applications|ansökningstiden har (?:gått ut|passerat)|tar inte längre emot ansökningar|annonsen har utgått|page not found|sidan kunde inte hittas)[.!]?$/i.test(
      s,
    ),
  );
  const heading = first("h1");
  // Source-specific text only pre-fills a draft. It cannot authorize a save.
  switch (source) {
    case "LinkedIn":
      hints.name = first(
        ".topcard__org-name-link,.job-details-jobs-unified-top-card__company-name a,.jobs-unified-top-card__company-name",
      );
      hints.role = first(
        ".top-card-layout__title,.job-details-jobs-unified-top-card__job-title",
      );
      hints.city = first(
        ".topcard__flavor--bullet,.job-details-jobs-unified-top-card__primary-description-container .tvm__text--low-emphasis:first-child",
      );
      hints.employment = terms(
        ".description__job-criteria-text",
        /^(?:full[ -]time|part[ -]time|heltid|deltid|internship|praktik|contract|temporary|tillfällig)$/i,
      );
      break;
    case "Indeed":
      hints.role = first(
        '[data-testid="jobsearch-JobInfoHeader-title"],[data-testid="vj-job-title"],.jobsearch-JobInfoHeader-title',
      );
      hints.name = first(
        '[data-testid="inlineHeader-companyName"],[data-testid="company-info-metadata"] a,[data-company-name="true"]',
      );
      hints.city = first(
        '[data-testid="inlineHeader-companyLocation"],[data-testid="job-location"]',
      );
      if (!hints.city) {
        const bits = first('[data-testid="company-info-metadata"]').split(
          /\s*·\s*/,
        );
        const tail = bits.at(-1)?.replace(/^\d[.,]\d\s*/, "");
        if (bits.length > 1 && tail && tail.length < 70 && tail !== hints.name)
          hints.city = tail;
      }
      hints.employment =
        first('[data-testid="job-type"]') ||
        terms(
          '[data-testid="structured-job-summary"] div',
          /^(?:full[ -]time|part[ -]time|heltid|deltid|praktik|tillsvidareanställning|sommarjobb|visstid)$/i,
        );
      break;
    case "Platsbanken": {
      const main = document.querySelector('main, [role="main"]') || document;
      const title = main.querySelector("h1");
      const heads = Array.from(main.querySelectorAll("h2,h3"))
        .filter((el) => title && title.compareDocumentPosition(el) & 4)
        .slice(0, 12);
      const employer = read(heads.find((el) => el.tagName === "H2"));
      if (
        !/^(om jobbet|kort arbetsbeskrivning|sök jobbet|om arbetsgivaren)/i.test(
          employer,
        )
      )
        hints.name = employer;
      hints.city = heads
        .map(read)
        .find((s) => /^kommun:\s*/i.test(s))
        ?.replace(/^kommun:\s*/i, "");
      const spec = (label: string) =>
        read(
          heads.find((el) => read(el).toLowerCase().replace(/:$/, "") === label)
            ?.nextElementSibling,
        ).slice(0, 70);
      hints.employment = [spec("omfattning"), spec("anställningsform")]
        .filter(Boolean)
        .join(" · ");
      const placement = Array.from(main.querySelectorAll("strong"))
        .slice(0, 24)
        .find((el) => /^Placering:/i.test(read(el)));
      const site = read(placement?.nextElementSibling);
      if (/hybridjobb/i.test(site)) hints.workplace = "HYBRID";
      else if (/distansjobb/i.test(site)) hints.workplace = "REMOTE";
      hints.deadline = first(".last-date").replace(
        /^sista ansökningsdag:\s*/i,
        "",
      );
      break;
    }
    case "Greenhouse":
      hints.role = first(".app-title,.job__title h1");
      hints.name = first(".company-name,.job__company").replace(/^at\s+/i, "");
      hints.city = first(".job__location,.location");
      break;
    case "Lever":
      hints.role = first(".posting-headline h2");
      hints.city = first(".posting-categories .location");
      hints.employment = first(".posting-categories .commitment").replace(
        /\s*\/$/,
        "",
      );
      hints.workplace = first(".posting-categories .workplaceTypes");
      break;
    case "Teamtailor": {
      const labels = Array.from(document.querySelectorAll("dt")).slice(0, 32);
      const entry = (pattern: RegExp) => {
        const value = labels.find((el) =>
          pattern.test(read(el)),
        )?.nextElementSibling;
        return value?.tagName === "DD" ? read(value) : "";
      };
      hints.city = entry(/^(locations?|orter|ort|platser|plats)$/i);
      hints.workplace = entry(/^(remote status|distansarbete|distansstatus)$/i);
      hints.employment = entry(
        /^(employment type|anställningsform|anställningstyp)$/i,
      );
      hints.deadline = entry(
        /^(apply before|sista ansökningsdag|ansök senast)$/i,
      );
      hints.name = first('[data-testid="company-name"]');
      hints.city ||= first(
        '[data-testid="job-location"],[data-test="job-location"]',
      );
      break;
    }
  }
  hints.role ||= first('[itemprop="title"]');
  hints.name ||= first('[itemprop="hiringOrganization"] [itemprop="name"]');
  hints.city ||= first('[itemprop="addressLocality"]');
  hints.employment ||= first('[itemprop="employmentType"]');
  const until = document.querySelector(
    'time[itemprop="validThrough"],time[data-testid="application-deadline"],time[aria-label*="ista ansökningsdag"]',
  );
  if (until && visible(until))
    hints.deadline = until.getAttribute("datetime")?.slice(0, 10);

  // Only rasterize a loaded, readable employer mark. A tainted canvas falls
  // back to a monogram. No fetch, external image URLs or raw SVG are retained.
  const markSelector: Partial<Record<Source, string>> = {
    Greenhouse: "main .image-container img.logo",
    Lever: ".main-header-logo img",
    LinkedIn: ".sub-nav-cta__image",
    Teamtailor: 'img[alt$=" career site"]',
  };
  const logo = document.querySelector<HTMLImageElement>(
    (markSelector[source] ? markSelector[source] + "," : "") +
      'img[itemprop="logo"],img[data-testid="company-logo"],.job__logo img,.posting-header-logo img,.top-card-layout__entity-image img,img.company-logo',
  );
  if (
    logo &&
    visible(logo) &&
    logo.complete &&
    logo.naturalWidth >= 12 &&
    logo.naturalHeight >= 12
  ) {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 48;
      const ratio = 48 / Math.max(logo.naturalWidth, logo.naturalHeight);
      const w = logo.naturalWidth * ratio,
        h = logo.naturalHeight * ratio;
      canvas
        .getContext("2d")
        ?.drawImage(logo, (48 - w) / 2, (48 - h) / 2, w, h);
      const png = canvas.toDataURL("image/png");
      if (png.length <= 12000) hints.logo = png;
    } catch {
      /* Cross-origin pixels remain private. */
    }
  }
  const scripts = document.querySelectorAll(
    'script[type="application/ld+json" i]',
  );
  let truncated = scripts.length > 24;
  const blocks = Array.from(scripts)
    .slice(0, 24)
    .map((el) => {
      const raw = el.textContent || "";
      if (raw.length > 80000) truncated = true;
      return raw.slice(0, 80000);
    });
  return {
    url: location.href,
    heading,
    confirmed,
    closed,
    hints,
    blocks,
    truncated,
    multiple: document.querySelectorAll('[itemtype$="/JobPosting"]').length > 1,
    pageTitle: source === "Other" ? "" : document.title.slice(0, 320),
  };
}

const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
const text = (v: unknown) =>
  typeof v === "string"
    ? v
        .replace(/<[^>]*>/g, "")
        .replace(/&amp;/gi, "&")
        .replace(/&quot;/gi, '"')
        .replace(/&#(?:39|x27);/gi, "'")
        .replace(/&nbsp;/gi, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 200)
    : "";
const list = (v: unknown) => (Array.isArray(v) ? v : [v]);
const combine = (parts: string[]) =>
  [...new Set(parts.filter(Boolean))].slice(0, 4).join(" · ").slice(0, 160);
function titleCompany(source: Source, title: string, role: string) {
  if (!role) return "";
  if (source === "Greenhouse" && title.includes(role + " at "))
    return title.split(role + " at ").at(-1) || "";
  if (source === "Lever" && title.endsWith(" - " + role))
    return title.slice(0, -role.length - 3);
  if (source === "Teamtailor" && title.startsWith(role + " - "))
    return title.slice(role.length + 3);
  if (
    source === "Platsbanken" &&
    title.startsWith(role + " - ") &&
    title.endsWith(" - Platsbanken")
  )
    return title.slice(role.length + 3, -" - Platsbanken".length);
  return "";
}

// No browser-dependent Date.parse guesses. For a missing year, require an
// explicit relative day count and check it against the displayed month/day.
export function deadlineFrom(raw: string, today: string) {
  const iso = raw.match(
    /^(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/i,
  );
  if (iso) return validDay(iso[1]) ? iso[1] : "";
  const parts = raw
    .toLowerCase()
    .match(
      /^(\d{1,2})\s+([a-zåäö]+)\.?,?(?:\s+(\d{4}))?(?:\s+\((?:om (\d{1,3}) dag(?:ar)?|idag|imorgon)\))?$/,
    );
  if (!parts) return "";
  const month =
    [
      "jan",
      "feb",
      "mar",
      "apr",
      "may",
      "jun",
      "jul",
      "aug",
      "sep",
      "oct",
      "nov",
      "dec",
    ].indexOf(
      parts[2].slice(0, 3).replace("maj", "may").replace("okt", "oct"),
    ) + 1;
  if (!month) return "";
  const end =
    "-" + String(month).padStart(2, "0") + "-" + parts[1].padStart(2, "0");
  if (parts[3]) return validDay(parts[3] + end) ? parts[3] + end : "";
  if (!parts[4] && !/\((idag|imorgon)\)$/i.test(raw)) return "";
  const date = new Date(today + "T12:00");
  date.setDate(
    date.getDate() + Number(parts[4] || (/imorgon/i.test(raw) ? 1 : 0)),
  );
  const result = day(date);
  return result.endsWith(end) ? result : "";
}

export function extract(
  page: Page,
  today = day(),
): { job: Job; auto: boolean; review?: Result["review"] } {
  const found: Record<string, unknown>[] = [];
  let uncertain = page.truncated,
    collection = page.multiple;
  function visit(item: unknown, level = 0) {
    if (!item || typeof item !== "object") return;
    if (level > 8) {
      uncertain = true;
      return;
    }
    if (Array.isArray(item)) {
      for (const v of item) visit(v, level + 1);
      return;
    }
    const obj = record(item);
    const types = list(obj["@type"]).map((v) =>
      text(v).replace(/^https?:\/\/schema\.org\//i, ""),
    );
    if (types.includes("JobPosting")) found.push(obj);
    if (
      types.some((v) =>
        ["ItemList", "SearchResultsPage", "CollectionPage"].includes(v),
      )
    )
      collection = true;
    visit(obj["@graph"], level + 1);
    visit(obj.mainEntity, level + 1);
    visit(obj.itemListElement, level + 1);
    visit(obj.item, level + 1);
  }
  for (const block of page.blocks) {
    try {
      visit(JSON.parse(block));
    } catch {
      uncertain = true;
    }
  }
  const url = cleanURL(page.url),
    listing = identify(url),
    job = blank();
  const review = (reason: Result["review"]) => ({
    job,
    auto: false,
    review: reason,
  });
  if (collection || found.length > 1 || (!listing.detail && !page.confirmed)) {
    if (page.confirmed) job.s = 1;
    return review(url ? "list" : "incomplete");
  }
  const ad = found[0] || {},
    hint = page.hints || {};
  const employers = list(ad.hiringOrganization);
  const name = employers.length === 1 ? text(record(employers[0]).name) : "";
  const role = text(ad.title);
  job.role =
    role ||
    (page.confirmed || page.closed
      ? ""
      : text(hint.role) || text(page.heading));
  job.name =
    name ||
    text(hint.name) ||
    text(titleCompany(listing.source, text(page.pageTitle), job.role));
  job.city =
    combine(
      list(ad.jobLocation).map((place) => {
        const addr = record(record(place).address);
        return (
          text(addr.addressLocality) ||
          text(addr.addressRegion) ||
          text(record(place).name)
        );
      }),
    ) || text(hint.city);
  const employment =
    combine(list(ad.employmentType).map(text)) ||
    text(hint.employment).slice(0, 160);
  const workplace = (
    list(ad.jobLocationType).some((x) => x === "TELECOMMUTE")
      ? "REMOTE"
      : text(hint.workplace)
  ).slice(0, 80);
  if (employment) job.employment = employment;
  if (workplace) job.workplace = workplace;
  if (validLogo(hint.logo)) job.logo = hint.logo;
  const structuredDate = deadlineFrom(text(ad.validThrough), today);
  const visibleDate = deadlineFrom(text(hint.deadline), today);
  job.deadline = structuredDate || visibleDate;
  if (
    (structuredDate && visibleDate && structuredDate !== visibleDate) ||
    (ad.validThrough && !structuredDate)
  )
    uncertain = true;
  if (page.confirmed) {
    job.s = 1;
    return { job, auto: false };
  }
  job.url = listing.url;
  if (ad.url !== undefined) {
    const raw = typeof ad.url === "string" ? ad.url.trim() : "";
    let canonical = "";
    try {
      if (raw) canonical = cleanURL(new URL(raw, url).href);
    } catch {
      /* Review malformed links */
    }
    if (
      !canonical ||
      !identify(canonical).detail ||
      keyFor(canonical) !== keyFor(url)
    ) {
      job.url = "";
      return review("conflict");
    }
  }
  if (page.closed) return review("closed");
  if (job.deadline && job.deadline < today) return review("expired");
  if (
    uncertain ||
    !name ||
    !role ||
    employers.length !== 1 ||
    (ad.validThrough && !job.deadline)
  )
    return review("incomplete");
  return { job, auto: true };
}

export function matchConfirmation(jobs: Job[], url: string, draft: Job) {
  const link = cleanURL(url),
    key = link && keyFor(link);
  const exact = key ? jobs.filter((j) => keyFor(j.url) === key) : [];
  if (exact.length > 1) return;
  if (exact.length === 1) {
    if (
      (draft.name &&
        draft.name.toLowerCase() !== exact[0].name.toLowerCase()) ||
      (draft.role && draft.role.toLowerCase() !== exact[0].role.toLowerCase())
    )
      return;
    return exact[0];
  }
  if (!draft.name || !draft.role) return;
  const matches = jobs.filter(
    (j) =>
      j.name.toLowerCase() === draft.name.toLowerCase() &&
      j.role.toLowerCase() === draft.role.toLowerCase(),
  );
  return matches.length === 1 ? matches[0] : undefined;
}
