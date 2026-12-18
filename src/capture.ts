import { blank, cleanURL, validDay, type Job } from "./model";
// This function is serialized by chrome.scripting. Keep it self-contained.
export function readPage() {
  // Check visible confirmation headings on this one toolbar action only.
  const confirmed = Array.from(
    document.querySelectorAll<HTMLElement>(
      'h1, h2, [role="status"], [role="alert"]',
    ),
  )
    .slice(0, 40)
    .some((el) => {
      if (
        el.closest('form, [hidden], [aria-hidden="true"], [contenteditable]') ||
        el.querySelector("input, textarea, select, [contenteditable]") ||
        !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
      )
        return false;
      const message = el.innerText.replace(/\s+/g, " ").trim();
      return /^(?:tack för din ansökan|vi har (?:tagit emot|mottagit) din ansökan|din ansökan (?:har skickats|är (?:skickad|mottagen))|thank you for (?:applying|your application)|(?:your )?application (?:submitted|received|has been (?:submitted|received)))(?:[.!]|$)/i.test(
        message,
      );
    });
  return {
    confirmed,
    url: location.href,
    heading: (document.querySelector("h1")?.textContent || "")
      .trim()
      .slice(0, 200),
    blocks: Array.from(
      document.querySelectorAll('script[type="application/ld+json"]'),
    )
      .slice(0, 24)
      .map((el) => (el.textContent || "").slice(0, 80000)),
  };
}
type Page = Omit<ReturnType<typeof readPage>, "confirmed"> & {
  confirmed?: boolean;
};
export function extract(page: Page) {
  const found: Record<string, unknown>[] = [];
  function visit(item: unknown, level = 0) {
    if (!item || typeof item !== "object" || level > 8) return;
    if (Array.isArray(item)) {
      item.forEach((v) => visit(v, level + 1));
      return;
    }
    const obj = item as Record<string, unknown>;
    if ([obj["@type"]].flat().includes("JobPosting")) found.push(obj);
    visit(obj["@graph"], level + 1);
    visit(obj.mainEntity, level + 1);
  }
  for (const b of page.blocks)
    try {
      visit(JSON.parse(b));
    } catch {
      /* Unusable metadata goes to manual review. */
    }
  const text = (x: unknown) =>
    typeof x === "string"
      ? x
          .replace(/<[^>]*>/g, "")
          .trim()
          .slice(0, 250)
      : "";
  const one = found.length === 1,
    ad = one ? found[0] : {},
    job = blank();
  const org = ad.hiringOrganization as { name?: string } | undefined;
  const loc = [ad.jobLocation].flat()[0] as
    { address?: { addressLocality?: string } } | undefined;
  job.name = text(org?.name);
  job.role = text(ad.title) || text(page.heading);
  job.city = text(loc?.address?.addressLocality);
  job.url = found.length > 1 ? "" : cleanURL(page.url);
  const date = text(ad.validThrough).slice(0, 10);
  if (validDay(date)) job.deadline = date;
  if (page.confirmed) {
    // A thank-you page can share the original listing metadata. Avoid saving
    // a receipt URL, or treating the thank-you heading as a job title.
    job.s = 1;
    job.role = text(ad.title);
    job.url = "";
    return { job, auto: false };
  }
  const specific =
    job.url &&
    !/^\/?(jobs?|search|careers?|jobb|lediga-jobb)?\/?$/i.test(
      new URL(job.url).pathname +
        new URL(job.url).search +
        new URL(job.url).hash,
    );
  const same = !ad.url || cleanURL(text(ad.url)) === job.url;
  return {
    job,
    auto: Boolean(
      one &&
      job.name &&
      text(ad.title) &&
      specific &&
      same &&
      !/\/(search|jobs\/search)(\/|\?|$)/i.test(job.url),
    ),
  };
}

// A domain alone is ambiguous for employers and recruitment platforms.
export function matchConfirmation(jobs: Job[], url: string, draft: Job) {
  const link = cleanURL(url);
  const exact = link && jobs.find((j) => j.url === link);
  if (exact) return exact;
  if (!draft.name || !draft.role) return;
  const matches = jobs.filter(
    (j) =>
      j.name.toLowerCase() === draft.name.toLowerCase() &&
      j.role.toLowerCase() === draft.role.toLowerCase(),
  );
  return matches.length === 1 ? matches[0] : undefined;
}
