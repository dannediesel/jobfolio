import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  apply,
  blank,
  cleanURL,
  empty,
  validDay,
  due,
  nextStep,
  changeStage,
  completeStep,
} from "../src/model";
import { extract, matchConfirmation } from "../src/capture";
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
  extract(
    { heading: "Fallback", blocks: [JSON.stringify(x)], url: u },
    "2026-12-18",
  );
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

const sv = (s: string) => s;
const en = (_: string, e: string) => e;
test("Old records with empty tasks follow all stages in both languages", () => {
  const original = job();
  const labels = [
    ["Skicka din ansökan", "Send your application"],
    ["Väntar på svar", "Waiting for a response"],
    ["Förbered dig inför intervjun", "Prepare for your interview"],
    ["Ta ställning till erbjudandet", "Review the offer"],
    ["Inga fler steg", "No further steps"],
  ];
  labels.forEach(([swedish, english], s) => {
    const j = changeStage(original, s);
    assert.equal(nextStep(j, sv), swedish);
    assert.equal(nextStep(j, en), english);
    assert.equal(j.task, "");
    assert.equal(due(j), 0);
  });
});
test("A user override survives moves and is paused on close", () => {
  const j = { ...job(), task: "Ring Sam", date: "2027-01-03", time: "13:37" };
  const moved = changeStage(j, 1);
  assert.equal(nextStep(moved, en), j.task);
  assert.equal(due(moved), due(j));
  const closed = changeStage(moved, 4);
  assert.equal(due(closed), 0);
  assert.equal(nextStep(closed, sv), "Inga fler steg");
  assert.equal(nextStep(changeStage(closed, 3), sv), j.task);
  assert.equal(nextStep({ ...moved, task: " " }, sv), "Väntar på svar");
});
test("Only an explicit date schedules an automatic task, which expires on stage change", () => {
  const j = { ...job(), deadline: "2027-01-06" };
  assert.equal(due(j), 0);
  const dated = { ...j, date: "2027-01-03", time: "13:37" };
  assert.equal(due(dated), new Date("2027-01-03T13:37").getTime());
  assert.equal(changeStage(dated, 0).time, "13:37");
  const applied = changeStage(dated, 1);
  assert.equal(due(applied), 0);
  assert.equal(applied.time, "");
  assert.equal(applied.deadline, j.deadline);
  assert.equal(nextStep(applied, sv), "Väntar på svar");
});
test("Completing an automatic application advances once, without interpreting custom text", () => {
  assert.equal(completeStep(job()).s, 1);
  assert.equal(completeStep({ ...job(), s: 1 }).s, 1);
  for (const task of [
    "Skicka ansökan",
    "Send application",
    "Skicka din ansökan",
  ]) {
    const j = completeStep({ ...job(), task });
    assert.equal(j.s, 0);
    assert.equal(j.task, "");
  }
});
test("Confirmation always needs review, even with complete listing metadata", () => {
  const receipt = { heading: "Tack för din ansökan!", url, confirmed: true };
  const r = extract({ ...receipt, blocks: [JSON.stringify(ad)] });
  assert.equal(r.auto, false);
  assert.equal(r.job.s, 1);
  assert.equal(r.job.url, "");
  assert.equal(r.job.role, ad.title);
  assert.equal(extract({ ...receipt, blocks: [] }).job.role, "");
});
test("Match a receipt only on a stable link or unique company and role", () => {
  const a = { ...job(), role: "Developer" };
  const b = { ...job(), role: a.role, url: url + "1" };
  assert.equal(matchConfirmation([a, b], url + "&utm_source=j", blank()), a);
  assert.equal(
    matchConfirmation([a, b], "https://jobs.example/sent", a),
    undefined,
  );
  assert.equal(
    matchConfirmation([a], "https://jobs.example/sent", blank()),
    undefined,
  );
  assert.equal(matchConfirmation([a], "https://jobs.example/sent", b), a);
});
