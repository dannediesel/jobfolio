import { blank, cleanURL, validDay } from "./model";
// This function is serialized by chrome.scripting. Keep it self-contained.
export function readPage() {
  return {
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
export function extract(page: ReturnType<typeof readPage>) {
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
