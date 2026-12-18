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
  await p.getByText("Se hur det fungerar").click();
  await p.getByRole("button", { name: "Prova att spara" }).click();
  await shot(p, "save");
  await p.getByText("Fortsätt").click();
  await p.getByText("Öppna Jobfolio").waitFor();
  await shot(p, "themes");
  await p.getByRole("button", { name: "Öppna Jobfolio" }).click();
  await p.waitForURL(base + "index.html");
  const button = (name) => p.getByRole("button", { name, exact: true });
  await button("Ny ansökan").click();
  await p.getByLabel("Företag").fill("Testbolag");
  await button("Spara").click();
  await p.getByText("Testbolag", { exact: true }).waitFor();
  await p.reload();
  await p.getByText("Testbolag", { exact: true }).waitFor();
  await p
    .getByLabel("Byt status för Testbolag")
    .selectOption({ label: "Intervju" });

  await p.getByText("Testbolag · Intervju").waitFor();
  await button("Tavelvy").click();
  await p.locator(".tile").dragTo(p.locator(".lane").nth(1));
  await p.locator(".lane").nth(1).getByText("Testbolag").waitFor();
  await button("Inställningar").click();
  await p.getByText("Iris", { exact: true }).click();
  await p.getByText("Byt till engelska").click();
  await p.getByLabel("Close", { exact: true }).click();
  await p.reload();
  await button("New application").waitFor();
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
  console.log("Popup fallback, cross-tab refresh passed");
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
