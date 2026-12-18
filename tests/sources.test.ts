import { test } from "node:test";
import assert from "node:assert/strict";
import { identify, keyFor } from "../src/sources";
import { deadlineFrom, extract, matchConfirmation } from "../src/capture";
import { blank, apply, empty, cleanURL } from "../src/model";

const today = "2026-12-18";
const ad = {
  "@type": "https://schema.org/JobPosting",
  title: "Designer &amp; Engineer",
  hiringOrganization: { name: "Sund" },
  employmentType: ["FULL_TIME", "INTERN"],
  jobLocationType: "TELECOMMUTE",
  jobLocation: ["Lund", "Umeå", "Lund"].map((addressLocality) => ({
    address: { addressLocality },
  })),
  validThrough: "2027-01-03T00:15:00+02:00",
};
function read(url: string, data: unknown = ad) {
  return extract(
    { url, blocks: [JSON.stringify(data)], heading: "Override" },
    today,
  );
}
const examples = [
  [
    "LinkedIn",
    "https://se.linkedin.com/jobs/view/developer-at-sund-123?trk=test",
    "https://www.linkedin.com/jobs/view/123/",
    "https://www.linkedin.com/jobs/search/?currentJobId=123",
  ],
  [
    "Indeed",
    "https://se.indeed.com/viewjob?jk=0102abcdef&from=share",
    "https://www.indeed.com/viewjob?jk=0102abcdef",
    "https://se.indeed.com/jobs?vjk=0102abcdef",
  ],
  [
    "Platsbanken",
    "https://arbetsformedlingen.se/platsbanken/annonser/331?ref=ad",
    "https://www.arbetsformedlingen.se/platsbanken/annonser/331/",
    "https://arbetsformedlingen.se/platsbanken/annonser?p=123",
  ],
  [
    "Teamtailor",
    "https://sund.teamtailor.com/jobs/123-developer",
    "https://sund.teamtailor.com/sv/jobs/123-utvecklare",
    "https://sund.teamtailor.com/jobs?country=Sweden",
  ],
  [
    "Greenhouse",
    "https://job-boards.greenhouse.io/sund/jobs/123?gh_src=x",
    "https://boards.greenhouse.io/sund/jobs/123",
    "https://job-boards.greenhouse.io/sund",
  ],
  [
    "Lever",
    "https://jobs.lever.co/sund/abcd-123?lever-source=board",
    "https://jobs.lever.co/sund/abcd-123/",
    "https://jobs.lever.co/sund?department=Design",
  ],
  [
    "Other",
    "https://careers.example/roles/24?utm_medium=news",
    "https://careers.example/roles/24",
    "https://careers.example/jobs?lang=sv",
  ],
] as const;
for (const [source, link, alias, index] of examples) {
  test(
    source + " extracts one structured ad with multiple locations and types",
    () => {
      const r = read(link, { ...ad, url: alias });
      assert.equal(identify(link).source, source);
      assert.equal(r.auto, true);
      assert.equal(r.job.role, "Designer & Engineer");
      assert.equal(r.job.name, "Sund");
      assert.equal(r.job.city, "Lund · Umeå");
      assert.equal(r.job.workplace, "REMOTE");
      assert.equal(r.job.employment, "FULL_TIME · INTERN");
      assert.equal(r.job.deadline, "2027-01-03");
      assert.equal(keyFor(r.job.url), keyFor(cleanURL(alias)));
    },
  );
  test(
    source + " never saves a results page or a second posting automatically",
    () => {
      for (const r of [read(index), read(link, [ad, ad])]) {
        assert.equal(r.auto, false);
        assert.equal(r.review, "list");
        assert.equal(r.job.url, "");
        assert.equal(r.job.name, "");
      }
    },
  );
  test(
    source + " deduplicates legacy links without overwriting user edits",
    () => {
      const j = {
        ...blank(),
        name: "Edited",
        role: "Custom role",
        url: link,
        note: "Saved notes",
        archived: true,
      };
      const previous = apply(empty(), { kind: "save", job: j });
      const duplicate = apply(previous.state, {
        kind: "save",
        job: read(alias).job,
      });
      assert.equal(duplicate.duplicate, j.id);
      assert.deepEqual(duplicate.state, previous.state);
    },
  );
}
test("Employer and region scope IDs. A suffix spoof is not a LinkedIn domain", () => {
  const keys = [
    "https://a.teamtailor.com/jobs/44",
    "https://b.teamtailor.com/jobs/44",
    "https://jobs.lever.co/sund/44",
    "https://jobs.eu.lever.co/sund/44",
    "https://boards.greenhouse.io/sund/jobs/44",
    "https://boards.greenhouse.io/sund/jobs/45",
    "https://boards.greenhouse.io/else/jobs/44",
  ].map(keyFor);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(
    identify("https://linkedin.com.example.org/jobs/view/44").source,
    "Other",
  );
});
test("Conflicting IDs, ambiguous data and private URLs always require review", () => {
  for (const url of [
    "https://se.indeed.com/viewjob?jk=a&jk=b",
    "https://www.linkedin.com/jobs/view/22?currentJobId=23",
    "https://jobs.lever.co/sund/44/apply",
    "https://boards.greenhouse.io/sund/jobs/2?gh_jid=4",
    "https://example.org/careers?region=SE",
    "https://example.org/roles/44?%74oken=private",
    "https://example.org/roles/44?email=test",
    "https://example.org/roles/44?Q=designer",
  ]) {
    assert.equal(read(url).auto, false, url);
  }
  const conflict = read(examples[0][1], {
    ...ad,
    url: "https://www.linkedin.com/jobs/view/124",
  });
  assert.equal(conflict.review, "conflict");
  assert.equal(conflict.job.url, "");
  const collection = read(examples[0][1], {
    "@type": "ItemList",
    itemListElement: [{ item: ad }],
  });
  assert.equal(collection.auto, false);
});
test("Visible fields are review suggestions only, even when complete", () => {
  const r = extract({
    blocks: [],
    url: examples[4][1],
    pageTitle: "Job Application for UX at Sund",
    heading: "UX",
    hints: {
      city: "Lund",
      employment: "Heltid",
      logo: "https://example.org/track",
    },
  });
  assert.equal(r.auto, false);
  assert.equal(r.job.name, "Sund");
  assert.equal(r.job.logo, undefined);
  assert.equal(r.job.city, "Lund");
});
test("Date-only expiry works across New Year and rejects guesses", () => {
  assert.equal(deadlineFrom("19 dec. (om 1 dag)", today), "2026-12-19");
  assert.equal(deadlineFrom("27 dec. (om 9 dagar)", today), "2026-12-27");
  assert.equal(deadlineFrom("1 jan. (om 14 dagar)", today), "2027-01-01");
  assert.equal(deadlineFrom("4 November, 2027", today), "2027-11-04");
  assert.equal(deadlineFrom("8 maj 2027", today), "2027-05-08");
  for (const d of [
    "31 feb 2027",
    "1 jan.",
    "27 dec. (om 3 dagar)",
    "2027-02-29",
    "2027-02-01junk",
  ])
    assert.equal(deadlineFrom(d, today), "");
});
test("Stale, closed, malformed or truncated listings need review", () => {
  const page = {
    url: examples[1][1],
    heading: "Job",
    blocks: [JSON.stringify(ad)],
  };
  for (const p of [
    { ...page, closed: true },
    { ...page, truncated: true },
    { ...page, blocks: [...page.blocks, "{"] },
    { ...page, hints: { deadline: "2027-01-04" } },
  ])
    assert.equal(extract(p, today).auto, false);
  assert.equal(
    read(page.url, { ...ad, validThrough: "2024-01-01" }).review,
    "expired",
  );
  assert.equal(read(page.url, { ...ad, validThrough: today }).auto, true);
});
test("Receipt URL matches the original posting without trusting an employer alone", () => {
  const j = read(examples[5][1]).job;
  const url = examples[5][2] + "thanks";
  const result = extract({
    url,
    heading: "Tack för din ansökan!",
    confirmed: true,
    blocks: [],
  });
  assert.equal(result.auto, false);
  assert.equal(result.job.url, "");
  assert.equal(result.job.s, 1);
  assert.equal(matchConfirmation([j], url, result.job)?.id, j.id);
  assert.equal(
    matchConfirmation([j], url, { ...result.job, name: "Other" }),
    undefined,
  );
  assert.equal(
    matchConfirmation([j], "https://jobs.lever.co/other/thanks", result.job),
    undefined,
  );
});
test("Old imports, optional fields and local-only logo validation", () => {
  const r = apply(empty(), { kind: "save", job: read(examples[3][1]).job });
  const old = { ...r.saved! };
  delete old.employment;
  delete old.workplace;
  for (const j of [old, r.saved!])
    assert.equal(
      apply(empty(), { kind: "import", data: { ...r.state, jobs: [j] } }).state
        .jobs.length,
      1,
    );
  for (const extra of [
    { employment: 2 },
    { workplace: [] },
    { logo: "https://example.org/badge.svg" },
    { logo: "data:image/svg+xml;base64,YQ==" },
  ]) {
    const j = { ...old, ...extra } as typeof old;
    assert.equal(
      apply(empty(), { kind: "import", data: { ...r.state, jobs: [j] } }).error,
      "invalid",
    );
  }
});
