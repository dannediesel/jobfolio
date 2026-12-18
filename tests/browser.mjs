import { chromium } from "playwright";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const dir = resolve("dist"),
  diag = process.env.QA_DIR;
const ctx = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
  viewport: { width: 1440, height: 900 },
});
const errors = [];
ctx.setDefaultTimeout(10000);
const watch = (p) =>
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
ctx.on("page", watch);
const shot = async (p, name) => {
  if (diag) {
    await p.waitForTimeout(850);
    await p.screenshot({ path: diag + "/" + name + ".png" });
  }
};
try {
  const worker =
    ctx.serviceWorkers()[0] ||
    (await ctx.waitForEvent("serviceworker", { timeout: 10000 }));
  const base = "chrome-extension://" + new URL(worker.url()).host + "/";
  console.log("MV3 worker registered");
  const p = await ctx.newPage();
  await p.goto(base + "welcome.html");
  await p.getByRole("heading", { name: "Ett jobb i taget." }).waitFor();
  await shot(p, "intro");
  const settled = async (chapter) => {
    await p.waitForFunction((name) => {
      const current = document.querySelector(".chapter." + name);
      return (
        current &&
        !current.inert &&
        [...current.querySelectorAll("[data-cue]")].every(
          (part) => getComputedStyle(part).opacity === "1",
        )
      );
    }, chapter);
  };
  await settled("first");
  await p.mouse.wheel(0, 900);
  await settled("second");
  await p.keyboard.press("ArrowUp");
  await settled("first");
  await p.getByRole("button", { name: "Välj tema", exact: true }).click();
  await settled("last");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.keyboard.press("ArrowUp");
  await settled("second");
  assert.equal(
    await p
      .locator(".stage")
      .evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  );
  await p.keyboard.press("ArrowUp");
  await settled("first");
  await p.emulateMedia({ reducedMotion: "no-preference" });
  console.log("Wheel, keyboard, direct navigation and reduced motion passed");
  await p.getByText("Se hur det fungerar").click();
  await settled("second");
  await p.getByRole("button", { name: "Prova att spara" }).click();
  await shot(p, "save");
  await p.getByText("Fortsätt").click();
  await settled("last");
  await p.getByText("Öppna Jobfolio").waitFor();
  await shot(p, "themes");
  await p.getByRole("button", { name: "Öppna Jobfolio" }).click();
  await p.waitForURL(base + "index.html");
  const button = (name) => p.getByRole("button", { name, exact: true });
  await button("Ny ansökan").click();
  await p.getByLabel("Företag").fill("Testbolag");
  const step = p.getByRole("textbox", { name: "Uppgift", exact: true });
  const stage = p.getByRole("combobox", { name: "Status", exact: true });
  assert.equal(await step.inputValue(), "Skicka din ansökan");
  await stage.selectOption("3");
  assert.equal(await step.inputValue(), "Ta ställning till erbjudandet");
  await step.fill("Mitt eget steg");
  await stage.selectOption("4");
  await p.getByText("Inga fler steg", { exact: true }).waitFor();
  await stage.selectOption("0");
  assert.equal(await step.inputValue(), "Mitt eget steg");
  await button("Återställ förslag").click();
  await button("Spara").click();
  await p.getByText("Testbolag", { exact: true }).waitFor();
  await p.reload();
  await p.getByText("Testbolag", { exact: true }).waitFor();
  await p.locator(".entry .next").getByText("Skicka din ansökan").waitFor();
  await p
    .getByLabel("Byt status för Testbolag")
    .selectOption({ label: "Intervju" });

  await p.getByText("Testbolag · Intervju").waitFor();
  await p.locator(".next").getByText("Förbered dig inför intervjun").waitFor();
  await button("Tavelvy").click();
  await p.locator(".tile").dragTo(p.locator(".lane").nth(1));
  await p.locator(".lane").nth(1).getByText("Testbolag").waitFor();
  await p.locator(".tile .next").getByText("Väntar på svar").waitFor();
  await button("Inställningar").click();
  await p.getByText("Iris", { exact: true }).click();
  await p.getByText("Byt till engelska").click();
  await p.getByLabel("Close", { exact: true }).click();
  await p.reload();
  await button("New application").waitFor();
  await p.locator(".next").getByText("Waiting for a response").waitFor();
  assert.equal(await p.locator("body").getAttribute("data-tone"), "2");
  console.log(
    "Onboarding, create, reload, stage menu, drag, language and theme passed",
  );
  // The browser grants activeTab on a toolbar gesture. Exercise the review path here.
  const pop = await ctx.newPage();
  await pop.goto(base + "popup.html");
  await pop.getByText("Review these details before saving.").waitFor();
  await pop.getByLabel("Company").fill("Second job");
  await pop.getByRole("button", { name: "Save", exact: true }).click();
  await pop.getByText("Job saved").waitFor();
  await p.getByText("Second job", { exact: true }).waitFor();
  await pop.getByText("Send your application").waitFor();
  await pop
    .getByRole("button", { name: "Mark as applied", exact: true })
    .click();
  await pop.getByText("Waiting for a response").waitFor();
  await pop.getByRole("button", { name: "Undo", exact: true }).click();
  await pop.getByText("Send your application").waitFor();
  await p.getByText("Second job", { exact: true }).waitFor();
  console.log(
    "Popup fallback, status change, undo and cross-tab refresh passed",
  );
  const demo = await ctx.newPage();
  await demo.goto(pathToFileURL(resolve("preview/Jobfolio.html")).href);
  await demo.getByText("Hoppa över").click();
  await demo.getByText("Nordform", { exact: true }).first().waitFor();
  await shot(demo, "dashboard");
  await demo.getByRole("button", { name: "Prova tillägget" }).click();
  await demo.getByText("Annons sparad").waitFor();
  await demo.keyboard.press("Escape");
  await demo.getByRole("button", { name: "Prova tillägget" }).click();
  await demo.getByText("Redan sparad").waitFor();
  await demo.keyboard.press("Escape");
  await demo.setViewportSize({ width: 390, height: 844 });
  await shot(demo, "phone");
  await demo.reload();
  await shot(demo, "mobileintro");
  assert.deepEqual(errors, []);
  console.log("Standalone demo, duplicate capture and mobile layout rendered");
} finally {
  await ctx.close();
}

// A disposable test copy can read a synthetic listing served on localhost.
// Production builds keep activeTab and never receive persistent host access.
async function exerciseCapture() {
  const { createServer } = await import("node:http");
  const { mkdtemp, cp, rm, readFile, writeFile } =
    await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const fixture = await mkdtemp(resolve(tmpdir(), "jobfolio-fixture-"));
  const listing = {
    "@type": "JobPosting",
    title: "Systems Engineer",
    hiringOrganization: { name: "Example AB" },
    validThrough: "2027-07-14",
  };
  const server = createServer((req, res) => {
    res.setHeader("content-type", "text/html; charset=utf-8");
    if (req.url?.includes("/receipt-only"))
      return res.end("<h1>Tack för din ansökan!</h1>");
    if (req.url?.includes("/not-sent"))
      return res.end(
        "<h1>Apply now</h1><h2 hidden>Application submitted</h2><form><h2>Application submitted</h2></form><button>Submit application</button>",
      );
    res.end(
      '<script type="application/ld+json">' +
        JSON.stringify(
          req.url?.includes("multi") ? [listing, listing] : listing,
        ) +
        "</script><h1>Test</h1>" +
        (req.url?.includes("/sent")
          ? '<div role="status">Your application has been received.</div>'
          : ""),
    );
  });
  let browser;
  try {
    await new Promise((ok, fail) => {
      server.once("error", fail);
      server.listen(0, "127.0.0.1", ok);
    });
    await cp(dir, fixture, { recursive: true });
    const path = resolve(fixture, "manifest.json");
    const manifest = JSON.parse(await readFile(path, "utf8"));
    assert.equal(manifest.host_permissions, undefined);
    manifest.host_permissions = ["http://127.0.0.1/*"];
    await writeFile(path, JSON.stringify(manifest));
    browser = await chromium.launchPersistentContext("", {
      channel: "chromium",
      headless: true,
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: [
        "--disable-extensions-except=" + fixture,
        "--load-extension=" + fixture,
      ],
    });
    const worker =
      browser.serviceWorkers()[0] ||
      (await browser.waitForEvent("serviceworker", { timeout: 10000 }));
    const board = await browser.newPage();
    await board.goto(
      "chrome-extension://" + new URL(worker.url()).host + "/index.html",
    );
    const source = await browser.newPage();
    const base = "http://127.0.0.1:" + server.address().port + "/listings/";
    async function capture(suffix) {
      const url = base + suffix;
      await source.goto(url);
      return board.evaluate(async (url) => {
        const tabs = await chrome.tabs.query({});
        const tab = tabs.find((t) => t.url === url);
        if (!tab) throw Error("Missing fixture tab");
        return chrome.runtime.sendMessage({
          kind: "capture",
          tab: tab.id,
          url,
        });
      }, url);
    }
    const a = await capture("42?utm_source=news");
    assert.equal(a.saved?.name, "Example AB");
    assert.equal(a.saved?.deadline, "2027-07-14");
    assert.equal(a.saved?.url, base + "42");
    const b = await capture("42?utm_source=direct");
    assert.equal(b.duplicate, a.saved.id);
    const ambiguous = await capture("multi");
    assert.ok(ambiguous.draft);
    assert.equal(ambiguous.state.jobs.length, 1);
    const unmatched = await capture("receipt-only");
    assert.ok(unmatched.confirmation);
    assert.equal(unmatched.confirmation.suggestedId, undefined);
    assert.equal(unmatched.draft.s, 1);
    assert.equal(unmatched.draft.role, "");
    const negative = await capture("not-sent");
    assert.equal(negative.confirmation, undefined);
    assert.equal(negative.draft.s, 0);
    const sent = await capture("sent");
    assert.equal(sent.confirmation?.suggestedId, a.saved.id);
    assert.equal(sent.state.jobs.length, 1);
    assert.equal(sent.state.jobs[0].s, 0);
    assert.equal(sent.draft.url, "");
    console.log(
      "Isolated listing capture, URL deduplication and ambiguous page review passed",
    );
  } finally {
    await browser?.close();
    server.close();
    await rm(fixture, { recursive: true, force: true });
  }
}
await exerciseCapture();
