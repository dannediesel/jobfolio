import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { apply, blank, cleanURL, empty, validDay, due } from "../src/model";
import { extract } from "../src/capture";
import { transact } from "../src/storage";
const url = "https://jobs.example/jobs?id=42";
const ad = {
  "@type": "JobPosting",
  title: "Developer",
  hiringOrganization: { name: "Company" },
  jobLocation: { address: { addressLocality: "Lund" } },
  validThrough: "2027-01-03",
};
const page = (x: unknown, u = url) =>
  extract({ heading: "Fallback", blocks: [JSON.stringify(x)], url: u });
const job = () => ({ ...blank(), url, name: "Company" });
for (const [i, x] of [
  ad,
  [ad],
  { "@graph": [ad] },
  { mainEntity: ad },
  { ...ad, "@type": ["JobPosting"] },
  { ...ad, title: "Utvecklare" },
  { ...ad, url: url + "&utm_source=abc" },
].entries())
  test("Single job " + i, () => {
    const r = page(x);
    assert(r.auto);
    assert.equal(r.job.city, "Lund");
    assert.equal(r.job.name, "Company");
    assert.equal(r.job.role, i === 5 ? "Utvecklare" : "Developer");
    assert.equal(r.job.deadline, "2027-01-03");
  });
for (const [i, x] of [
  [ad, ad],
  {},
  null,
  [],
  { "@type": "WebSite" },
  { ...ad, title: null },
  { ...ad, title: "" },
  { ...ad, hiringOrganization: {} },
  { ...ad, hiringOrganization: null },
  { ...ad, url: "https://example.org/" },
  { ...ad, title: [] },
  { "@graph": [ad, ad] },
  { ...ad, "@type": "Other" },
].entries())
  test("Ambiguous page " + i, () => assert(!page(x).auto));
test("Malformed JSON", () =>
  assert(!extract({ heading: "", blocks: ["{"], url }).auto));
test("Search results and generic routes need review", () => {
  for (const u of [
    "https://example.com/",
    "https://jobs.example/jobs",
    "https://example.org/search?q=test",
  ])
    assert(!page(ad, u).auto);
});
test("Validate dates", () => {
  assert(validDay("2028-02-29"));
  assert(!validDay("2027-02-29"));
});
test("Drop tracking but preserve identifiers", () => {
  assert.equal(cleanURL(url + "&utm_source=x"), url);
  assert.notEqual(cleanURL(url), cleanURL(url + "3"));
  assert.notEqual(cleanURL(url + "#a"), cleanURL(url + "#b"));
});
test("Do not store unsafe links", () => {
  for (const u of [
    "javascript:alert(1)",
    "https://user:pass@jobs.example",
    "https://example.org/?token=a",
  ])
    assert.equal(cleanURL(u), "");
});
test("Dedupe under concurrent transactions", async () => {
  const results = await Promise.all([
    transact({ kind: "save", job: job() }),
    transact({ kind: "save", job: { ...job(), url: url + "&utm_source=x" } }),
  ]);
  assert.equal(results.filter((r) => r.duplicate).length, 1);
  assert.equal((await transact({ kind: "get" })).state.jobs.length, 1);
});
test("Reject stale edits, ignore same-stage events", () => {
  const r = apply(empty(), { kind: "save", job: job() });
  const updated = apply(r.state, { kind: "save", job: r.saved! });
  assert.equal(updated.saved?.history.length, 1);
  assert.equal(
    apply(updated.state, { kind: "save", job: r.saved! }).error,
    "conflict",
  );
  assert.equal(
    apply(updated.state, { kind: "save", job: { ...updated.saved!, s: 2 } })
      .saved?.history.length,
    2,
  );
});
test("Archive silences reminders", () => {
  const j = { ...job(), task: "Test", date: "2027-01-01" };
  assert(due(j));
  assert.equal(due({ ...j, archived: true }), 0);
});
test("Unsolicited applications may share company", () => {
  let state = empty();
  for (let i = 0; i < 2; i++)
    state = apply(state, { kind: "save", job: { ...job(), url: "" } }).state;
  assert.equal(state.jobs.length, 2);
});
test("Restore into empty board, never overwrite or merge", () => {
  const { state } = apply(empty(), { kind: "save", job: job() });
  assert.deepEqual(
    apply(empty(), { kind: "import", data: JSON.parse(JSON.stringify(state)) })
      .state,
    state,
  );
  assert.equal(apply(state, { kind: "import", data: state }).error, "occupied");
  assert.equal(
    apply(empty(), {
      kind: "import",
      data: { ...state, jobs: [...state.jobs, ...state.jobs] },
    }).error,
    "invalid",
  );
});
