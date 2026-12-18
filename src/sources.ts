// Derive identity on demand, including for URLs saved by earlier versions.
export type Source =
  | "LinkedIn"
  | "Indeed"
  | "Platsbanken"
  | "Greenhouse"
  | "Lever"
  | "Teamtailor"
  | "Other";
export interface Listing {
  source: Source;
  key: string;
  detail: boolean;
  url: string;
}
export function identify(value: string): Listing {
  const unknown: Listing = { source: "Other", key: "", detail: false, url: "" };
  let u: URL;
  try {
    u = new URL(value);
  } catch {
    return unknown;
  }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return unknown;
  const host = u.hostname,
    path = u.pathname.replace(/\/+$/, ""),
    params = u.searchParams;
  const domain = (s: string) => host === s || host.endsWith("." + s);
  const known = (
    source: Source,
    id?: string,
    detail = false,
    url = "",
  ): Listing => ({
    source,
    key: id ? source + ":" + id : "",
    detail: !!id && detail,
    url: id && detail ? url : "",
  });
  const resultPage =
    [...params.keys()].some((k) =>
      /^(q|query|keywords|search|page|filter)$/i.test(k),
    ) || /^#\/?(?:search|results|apply\/|jobs[?])/i.test(u.hash);
  if (domain("linkedin.com")) {
    const id = path.match(/^\/jobs\/view\/(?:[^/]+-)?(\d+)$/i)?.[1];
    const current = params.getAll("currentJobId");
    if (!id || current.some((x) => x !== id)) return known("LinkedIn");
    return known(
      "LinkedIn",
      id,
      !resultPage,
      "https://www.linkedin.com/jobs/view/" + id + "/",
    );
  }
  if (
    /(^|\.)indeed\.(com|co\.uk|de|se|fr|nl|ca|com\.au|ie|es|it)$/.test(host)
  ) {
    const ids = params.getAll("jk"),
      id = ids[0];
    if (
      !/^\/(?:m\/)?viewjob$/i.test(path) ||
      ids.length !== 1 ||
      !/^[a-z0-9_-]+$/i.test(id) ||
      params.has("vjk")
    )
      return known("Indeed");
    return known("Indeed", id, !resultPage, u.origin + "/viewjob?jk=" + id);
  }
  if (domain("arbetsformedlingen.se") && path.startsWith("/platsbanken")) {
    const id = path.match(/^\/platsbanken\/annonser\/(\d+)$/i)?.[1];
    return known(
      "Platsbanken",
      id,
      !resultPage,
      "https://arbetsformedlingen.se" + path,
    );
  }
  if (/^(?:job-)?boards(?:\.eu)?\.greenhouse\.io$/.test(host)) {
    const ad = path.match(/^\/([\w-]+)\/jobs\/(\d+)$/i);
    if (!ad || params.getAll("gh_jid").some((x) => x !== ad[2]))
      return known("Greenhouse");
    const region = host.includes(".eu.") ? "eu" : "us";
    return known(
      "Greenhouse",
      region + ":" + ad[1].toLowerCase() + ":" + ad[2],
      !resultPage,
      u.origin + path,
    );
  }
  if (/^jobs(?:\.eu)?\.lever\.co$/.test(host)) {
    const ad = path.match(
      /^\/([\w.-]+)\/([a-z0-9-]+)(\/(?:apply|thanks|confirmation))?$/i,
    );
    if (!ad || /^(apply|thanks|confirmation|search|jobs)$/i.test(ad[2]))
      return known("Lever");
    return known(
      "Lever",
      host + ":" + ad[1] + ":" + ad[2],
      !ad[3] && !resultPage,
      u.origin + path,
    );
  }
  if (domain("teamtailor.com") || domain("teamtailor.se")) {
    const ad = path.match(
      /^(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/jobs\/(\d+)(?:-[^/]+)?(\/(?:applications|apply|thanks)(?:\/.*)?)?$/i,
    );
    if (!ad) return known("Teamtailor");
    return known(
      "Teamtailor",
      host + ":" + ad[1],
      !ad[2] && !resultPage,
      u.origin + path,
    );
  }
  // An employer may use its own domain and encode its job ID in a query.
  const hasId = ["id", "jobId", "jobid", "gh_jid", "job", "requisitionId"].some(
    (k) => params.getAll(k).length === 1 && !!params.get(k),
  );
  const generic =
    !path ||
    /\/(jobs?|careers?|vacancies|positions|openings|annonser|jobb|lediga-jobb)$/i.test(
      path,
    );
  const detail =
    !resultPage &&
    (!generic || hasId) &&
    !/(?:^|\/)(?:search|sok|sök|results|apply|application|applications|confirmation|thanks|thank-you|success)(?:\/|$)/i.test(
      path,
    ) &&
    !/^#\/?(?:search|results|apply|jobs[?])/i.test(u.hash);
  return { source: "Other", key: value, detail, url: detail ? value : "" };
}
export function keyFor(url: string) {
  return identify(url).key || url;
}
