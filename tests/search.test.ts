import { test } from "node:test";
import assert from "node:assert/strict";
import { listing, prelim, words, asJob, feeds, collect } from "../src/search";
import { empty, apply } from "../src/model";
const raw = {
  id: "31234567",
  headline: "Junior systemutvecklare på deltid",
  employer: { name: "Exempel AB" },
  occupation_field: { label: "Data/IT" },
  working_hours_type: { label: "Deltid" },
  description: { text: "Programmering med React och JavaScript." },
  application_deadline: "2099-12-24T23:59:59",
  webpage_url: "https://example.org/",
};
const ad = listing(raw)!;
test("Only public fixed filters reach JobSearch", () => {
  for (const place of ["link", "se", "remote"] as const) {
    const queries = feeds(place);
    assert.equal(queries.length, 4);
    for (const q of queries) {
      const u = new URL(q);
      assert.equal(u.origin, "https://jobsearch.api.jobtechdev.se");
      assert.equal(u.pathname, "/search");
      assert.ok([null, "student"].includes(u.searchParams.get("q")));
      assert.ok(!q.includes("React"));
    }
  }
});
test("Exclude expired, removed, future and malformed ads", () => {
  for (const edit of [
    { removed: true },
    { publication_date: "2099-02-01" },
    { application_deadline: "2020-12-01" },
    { last_publication_date: "2021-08-03" },
    { id: "../xyz" },
  ])
    assert.equal(listing({ ...raw, ...edit }, "2026-12-23"), null);
  assert.ok(
    listing({ ...raw, application_deadline: "2026-12-23" }, "2026-12-23"),
  );
});
test("Canonical Platsbanken links and board duplicate handling", () => {
  const j = asJob(ad);
  assert.equal(
    j.url,
    "https://arbetsformedlingen.se/platsbanken/annonser/31234567",
  );
  const r = apply(empty(), { kind: "save", job: j });
  assert.ok(r.saved);
  assert.equal(
    apply(r.state, { kind: "save", job: asJob(ad) }).duplicate,
    r.saved?.id,
  );
});
test("Prioritize junior developer opening for a student over senior role", () => {
  const text = "Software engineering student, React and SQL";
  const rate = (title: string, time: string) =>
    prelim({ ...ad, title, time }, text, ["React"], words(text), () => [
      "React",
    ]);
  const first = rate(ad.title, ad.time);
  const later = rate("Senior software engineer", "Heltid");
  assert.ok(first.score > later.score);
  assert.ok(later.high);
  assert.ok(first.entry);
});
test("Deduplicate feeds and survive a single outage without user information in requests", async (t) => {
  let calls = 0;
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, options: RequestInit) => {
      calls++;
      assert.equal(options.credentials, "omit");
      assert.equal(options.body, undefined);
      assert.equal(options.referrerPolicy, "no-referrer");
      return calls === 1
        ? new Response(null, { status: 503 })
        : Response.json({ hits: [raw, raw] });
    },
  );
  const pool = await collect("link", new AbortController().signal);
  assert.equal(pool.ads.length, 1);
  assert.equal(pool.failures, 1);
  assert.equal(calls, 7);
});
test("A student CV prioritizes a part-time student role over generic full-time jobs", () => {
  const cv = "Software engineering student, JavaScript and React";
  const score = (x: typeof ad) =>
    prelim(x, cv, ["React"], words(cv), () => ["React"]).score;
  assert.ok(
    score({ ...ad, title: "Amanuens i Datateknik" }) >
      score({ ...ad, title: "Software Developer", time: "Heltid" }),
  );
});

import { accept } from "../src/search";
import { tags } from "../src/match";
import { remoteEvidence, remoteModel } from "../src/eligibility";
const student =
  "Software engineering student, Linköping University. English, Swedish. React, TypeScript, PostgreSQL, Excel, Python, customer service and communication.";
function candidate(o: Record<string, unknown>, cv = student) {
  const job = listing({
    ...raw,
    workplace_address: { country_code: "199" },
    workplace_model: { concept_id: remoteModel, label: "Distansarbete" },
    ...o,
  })!;
  return prelim(job, cv, tags(cv), words(cv), tags);
}
const yes = {
  text: "This is a fully remote opportunity for students. Build web applications with React.",
};
test("Remote queries request the precise workplace classification", () => {
  for (const url of feeds("remote")) {
    const p = new URL(url).searchParams;
    assert.equal(p.get("workplace-model"), "L4T8_Z9y_DkN");
    assert.equal(p.get("country"), "i46j_HmG_v64");
    assert.ok(!p.has("remote"));
  }
});
test("Regression 31891275: onsite mixed summer ad cannot pass either gate", () => {
  const c = candidate({
    headline: "Sommarjobb i Göteborg",
    occupation: { label: "Logistiker" },
    occupation_field: { label: "Yrken med teknisk inriktning" },
    working_hours_type: { label: "Heltid" },
    workplace_model: { concept_id: "ZxwM_gtz_n61", label: "Arbete på plats" },
    description: {
      text: "Currently studying chemical engineering or chemistry. Customer service, Swedish, English and Excel. Daily attendance at the office. Remote work is not an option.",
    },
  });
  assert.equal(c.x.remoteProof, "");
  assert.ok(!c.eligible);
  assert.ok(!accept(c, "remote", "entry", true));
  assert.ok(!accept(c, "se", "all", true));
});
test("Missing, onsite, conflicting and hybrid classifications cannot pass even with perfect wording", () => {
  for (const model of [
    null,
    {},
    { concept_id: "ZxwM_gtz_n61" },
    { concept_id: "Vbpe_rGe_vCW" },
    { concept_id: remoteModel, label: "Arbete på plats" },
  ]) {
    const c = candidate({ workplace_model: model, description: yes });
    assert.ok(c.eligible);
    assert.ok(!accept(c, "remote", "entry", true));
    assert.ok(accept(c, "link", "entry", true));
  }
  assert.ok(
    !accept(
      candidate({ workplace_address: { country: "Norge" }, description: yes }),
      "remote",
      "all",
      true,
    ),
  );
});
test("Conflicting English or Swedish text overrides structured remote claims", () => {
  for (const neg of [
    "Remote work is not an option.",
    "No remote work.",
    "Work on-site.",
    "Mandatory office attendance.",
    "Hybridarbete.",
    "Du måste vara på plats varje dag.",
    "Vi erbjuder inte distansarbete.",
    "Distansarbete är ej möjligt.",
    "Arbete på distans två dagar i veckan.",
    "Upp till 50 % distans.",
    "Ej möjlighet att arbeta hemifrån.",
    "Hybrid working.",
    "The role is office-based.",
    "Remote: No",
    "Krav på närvaro en gång per vecka.",
  ]) {
    const c = candidate({ description: { text: yes.text + " " + neg } });
    assert.ok(!accept(c, "remote", "entry", true), neg);
  }
  assert.ok(
    !accept(
      candidate({ description: { text: "React. Support for remote users." } }),
      "remote",
      "entry",
      true,
    ),
  );
});
test("Genuine junior software openings survive strict remote filters", () => {
  for (const line of [
    "Tjänsten utförs helt på distans.",
    "100% remote",
    "Fully remote position.",
    "Arbetsform: Distans",
    "Rollen kan utföras på distans.",
  ]) {
    const c = candidate({ description: { text: line } });
    assert.ok(accept(c, "remote", "entry", true), line);
    assert.ok(c.x.remoteProof);
  }
});
test("Specific study requirements beat generic technology overlap, including for remote work", () => {
  for (const text of [
    "Currently studying chemical engineering or chemistry.",
    "Du studerar kemiteknik.",
    "Degree in mechanical engineering required.",
    "You must be a law student.",
  ]) {
    const c = candidate({
      description: { text: "Fully remote. React and Python. " + text },
    });
    assert.ok(c.x.remoteProof);
    assert.ok(!accept(c, "remote", "entry", true), text);
  }
  assert.ok(
    accept(
      candidate({
        description: {
          text: "Fully remote. Currently studying chemical engineering or computer science.",
        },
      }),
      "remote",
      "entry",
      true,
    ),
  );
});
test("Generic terms and a seasonal title cannot substitute for occupational relevance", () => {
  const c = candidate({
    headline: "Sommarjobb inom kundservice",
    occupation_field: { label: "Försäljning" },
    description: {
      text: "Fully remote. Student at university. Engineering, English, Swedish, Excel, customer service and communication.",
    },
  });
  assert.ok(c.entry);
  assert.ok(!accept(c, "remote", "entry", true));
  const summer = candidate({
    headline: "Sommarjobb som systemutvecklare",
    working_hours_type: { label: "Heltid" },
    description: { text: "Fully remote. React." },
  });
  assert.ok(!accept(summer, "remote", "entry", true));
});
test("Part time must not override explicit seniority, age isn't work experience", () => {
  for (const title of [
    "Senior software engineer",
    "Universitetslektor i datavetenskap",
    "Professor i datateknik",
  ]) {
    assert.ok(
      !accept(
        candidate({ headline: title, description: yes }),
        "remote",
        "entry",
        true,
      ),
    );
  }
  assert.ok(
    accept(
      candidate({
        description: { text: yes.text + " Must be at least 18 years old." },
      }),
      "remote",
      "entry",
      true,
    ),
  );
});
test("Fetch remaining local IT pages once, bound concurrency and reject national onsite ads", async (t) => {
  const seen = new Set<string>();
  let parallel = 0,
    peak = 0;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    parallel++;
    peak = Math.max(peak, parallel);
    await Promise.resolve();
    parallel--;
    seen.add(url);
    const q = new URL(url).searchParams;
    const ad = {
      ...raw,
      id: q.has("workplace-model")
        ? "99001"
        : q.get("offset") === "200"
          ? "99002"
          : "99003",
      workplace_model: { concept_id: "ZxwM_gtz_n61", label: "Arbete på plats" },
    };
    return Response.json({ hits: [ad], total: { value: 234 } });
  });
  const { ads } = await collect("both", new AbortController().signal);
  assert.deepEqual(
    ads.map((x) => x.id),
    ["99003", "99002"],
  );
  assert.equal(seen.size, 13);
  assert.ok(peak <= 3);
});
