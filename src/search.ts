import { remoteModel, remoteEvidence, relevance } from "./eligibility";
import { blank, validDay, day, type Job } from "./model";
export const base = "https://jobsearch.api.jobtechdev.se/search";
export type Place = "link" | "remote" | "se" | "both";
export function feeds(place: Place): string[] {
  if (place === "both")
    return [...feeds("link"), ...feeds("remote")] as string[];
  const region =
    place === "link"
      ? "&municipality=bm2x_1mr_Qhx"
      : place === "remote"
        ? "&country=i46j_HmG_v64&workplace-model=" + remoteModel
        : "&country=i46j_HmG_v64";
  return [
    "&sort=pubdate-desc",
    "&occupation-field=apaJ_2ja_LuF",
    "&worktime-extent=947z_JGS_Uk2",
    "&q=student",
  ].map((s) => base + "?limit=100" + region + s);
}
export type Listing = {
  id: string;
  title: string;
  org: string;
  city: string;
  link: string;
  deadline: string;
  desc: string;
  time: string;
  field: string;
  occupation: string;
  remoteProof: string;
};
const str = (v: unknown, n = 180) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "";
export function listing(x: any, today = day()): Listing | null {
  const id = str(x?.id),
    title = str(x?.headline),
    org = str(x?.employer?.name) || str(x?.employer?.workplace);
  if (!/^\d{4,15}$/.test(id) || !org || !title || x.removed || x.removed_date)
    return null;
  const deadline = str(x.application_deadline, 10);
  if (
    (deadline && (!validDay(deadline) || deadline < today)) ||
    (str(x.last_publication_date, 10) || "9999") < today ||
    str(x.publication_date, 10) > today
  )
    return null;
  return {
    id,
    title,
    org,
    link: "https://arbetsformedlingen.se/platsbanken/annonser/" + id,
    deadline,
    city:
      str(x.workplace_address?.municipality) || str(x.workplace_address?.city),
    desc: str(x.description?.text, 12000),
    time: str(x.working_hours_type?.label, 80),
    field: str(x.occupation_field?.label),
    occupation: str(x.occupation?.label),
    remoteProof: remoteEvidence(x),
  };
}
export function asJob(x: Listing): Job {
  return {
    ...blank(),
    name: x.org,
    role: x.title,
    city: x.city,
    employment: x.time,
    url: x.link,
    deadline: x.deadline,
  };
}
// Keep location attached to each request. National ads never bypass the
// remote gate just because the user also accepts jobs in Linköping.
type Batch = { url: string; remote: boolean };
export function batches(place: Place): Batch[] {
  const areas: Place[] = place === "both" ? ["link", "remote"] : [place];
  return areas.flatMap((area) => {
    const urls = feeds(area);
    if (area === "link")
      for (const term of ["amanuens", "sommarjobb", "junior"])
        urls.push(urls[3].replace("q=student", "q=" + term));
    return urls.map((url) => ({ url, remote: area === "remote" }));
  });
}
export async function collect(place: Place, signal: AbortSignal) {
  const queue = batches(place);
  const pool = new Map<string, Listing>();
  let failures = 0,
    success = 0;
  async function worker() {
    while (queue.length && !signal.aborted) {
      const { url, remote } = queue.shift()!;
      try {
        const res = await fetch(url, {
          signal,
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "error",
          cache: "no-store",
        });
        if (!res.ok) throw Error();
        const data = await res.json();
        if (!Array.isArray(data?.hits)) throw Error();
        success++;
        const params = new URL(url).searchParams;
        if (
          params.has("occupation-field") &&
          params.has("municipality") &&
          !params.has("offset")
        ) {
          const limit = Math.min(300, Number(data.total?.value) || 0);
          for (let skip = 100; skip < limit; skip += 100)
            queue.push({ url: url + "&offset=" + skip, remote });
        }
        for (const ad of data.hits.slice(0, 100)) {
          const x = listing(ad);
          if (!x || (remote && !x.remoteProof)) continue;
          if (
            params.has("municipality") &&
            ad.workplace_address?.municipality_concept_id &&
            ad.workplace_address.municipality_concept_id !==
              params.get("municipality")
          )
            continue;
          pool.set(x.id, x);
        }
      } catch {
        failures++;
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  if (!success) throw Error();
  return {
    ads: [...pool.values()].sort((a, b) => b.id.localeCompare(a.id)),
    failures: failures + queue.length,
  };
}
export const junior =
  /student|studera[rt]|utbildar mig|studies|undergraduate|universit(y|et).{0,30}(present|pågående)|pågående.{0,30}utbildning/i;
const early =
  /junior|student|amanuens|trainee|praktik|internship|examensarbete|part[- ]time|extrajobb|extraarbete|deltid|nyexaminerad|graduate/i;
const senior =
  /\b(senior|chef|lead|principal|erfaren|manager|experienced|specialist|arkitekt|professor|postdoc|postdoktor|lecturer)\b|ledare\b|lektor\b|professor\b/i;
const stop = new Set(
  "about arbete arbetar arbetat arbetsuppgifter ansvar andra anställd built också deltid efter eller förmåga genom gärna inom jobb kunna kunskap kompetens linköping mycket person personal rollen samt söker svenska sverige tjänsten team utveckling vill with working work experience years skills education".split(
    " ",
  ),
);
export const words = (s: string) =>
  new Set(
    (s.toLowerCase().match(/[\p{L}]{4,}/gu) || []).filter((w) => !stop.has(w)),
  );
export function prelim(
  x: Listing,
  cv: string,
  skills: string[],
  terms: Set<string>,
  tag: (s: string) => string[],
) {
  const head = x.title + " " + x.occupation,
    body = head + " " + x.desc;
  const shared = tag(body).filter((k) => skills.includes(k));
  const tokens = words(body),
    top = words(head);
  const matching = [...terms]
    .filter((w) => tokens.has(w) && !skills.some((k) => k.toLowerCase() === w))
    .sort((a, b) => Number(top.has(b)) - Number(top.has(a)));
  const {
    tech,
    eligible,
    incompatible,
    software,
    overlap: same,
  } = relevance(head, body, x.field, cv, skills, shared, matching, top);
  const studentRole =
    /amanuens|studentmedarbetare|studentjobb|teknikstudent|examensarbete|internship/i.test(
      x.title,
    ) ||
    /som studerar|pågående .{0,32}studi|studerar vid|du är student|currently studying|university student|enrolled in|studerande inom|seeking (?:a )?student|för dig som läser/i.test(
      x.desc,
    );
  const entry = early.test(x.title + " " + x.time) || studentRole;
  const high =
    senior.test(head) ||
    /(?:krävs|ska ha|krav på|requires?|must have)[^.!?]{0,40}(?:doktorsexamen|Ph\.?D\b)/i.test(
      x.desc,
    ) ||
    /(?:(?:minst|minimum(?: of)?|at least)\s+)?(?:[3-9]|[1-9]\d)\+?\s*(?:års?\s+(?:arbetslivs)?erfarenhet|years?['’]?\s+(?:of\s+)?(?:professional\s+)?experience)/i.test(
      x.desc,
    );
  const baseScore =
    Math.min(shared.length, 4) * 2 +
    Math.min(same.length, 5) * 0.44 +
    Math.min(same.filter((w) => top.has(w)).length, 2) * 1.6 +
    (tech ? 4 : 0);
  const score =
    baseScore +
    (junior.test(cv)
      ? (entry ? 4 : 0) +
        (studentRole ? 5 : 0) +
        (x.time === "Deltid" && tech ? 3 : 0) -
        (high ? 8 : 0)
      : 0);
  return {
    x,
    eligible,
    incompatible,
    software,
    score,
    baseScore,
    entry,
    studentRole,
    high,
    shared,
    tech,
    same,
  };
}
export type Candidate = ReturnType<typeof prelim>;

export function accept(
  c: Candidate,
  place: Place,
  mode: string,
  student: boolean,
) {
  if (!c.eligible || (place === "remote" && !c.x.remoteProof)) return false;
  if (c.high && (mode === "entry" || student)) return false;
  if (mode === "entry") return c.entry;
  if (mode === "part") return c.x.time === "Deltid";
  if (mode === "it") return c.x.field === "Data/IT";
  return mode === "all";
}
