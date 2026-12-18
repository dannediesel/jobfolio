import { identify, keyFor } from "./sources";
import { transact } from "./storage";
import { readPage, extract, matchConfirmation } from "./capture";
import { blank, due, type Command, type Result } from "./model";
const dashboard = () =>
  chrome.tabs.create({ url: chrome.runtime.getURL("index.html") });
async function run(c: Command): Promise<Result> {
  if (c.kind !== "capture") return transact(c);
  const state = (await transact({ kind: "get" })).state;
  if (!/^https?:/.test(c.url)) return { state, draft: blank() };
  let page;
  try {
    page = (
      await chrome.scripting.executeScript({
        target: { tabId: c.tab },
        func: readPage,
        args: [identify(c.url).source],
      })
    )[0]?.result;
  } catch {
    return { state, draft: blank() };
  }
  const tab = await chrome.tabs.get(c.tab).catch(() => undefined);
  if (
    !page ||
    page.url !== c.url ||
    tab?.url !== c.url ||
    (tab.pendingUrl && tab.pendingUrl !== c.url)
  )
    return { state, draft: blank(), review: "changed" };
  const { job, auto, review } = extract(page);
  if (page.confirmed) {
    const match = matchConfirmation(state.jobs, page.url, job);
    if (match && (match.archived || match.s !== 0))
      return { state, duplicate: match.id };
    return { state, draft: job, confirmation: { suggestedId: match?.id } };
  }
  if (!auto) {
    const duplicate =
      job.url && state.jobs.find((j) => keyFor(j.url) === keyFor(job.url));
    if (duplicate) return { state, duplicate: duplicate.id };
    return { state, draft: job, review };
  }
  return transact({ kind: "save", job });
}
chrome.runtime.onMessage.addListener((c: Command, sender, respond) => {
  if (
    sender.id !== chrome.runtime.id ||
    !sender.url?.startsWith(chrome.runtime.getURL(""))
  )
    return false;
  run(c)
    .then((r) => {
      respond(r);
      if (c.kind !== "get" && !r.error)
        void chrome.runtime.sendMessage({ changed: true }).catch(() => {});
    })
    .catch(() => respond({ error: "storage" }));
  return true;
});
async function tick() {
  const { state } = await transact({ kind: "get" });
  if (
    !state.prefs.notify ||
    !(await chrome.permissions.contains({ permissions: ["notifications"] }))
  )
    return;
  for (const j of state.jobs) {
    const when = due(j);
    if (!when || when > Date.now() || j.done === String(when)) continue;
    await chrome.notifications.create("job-" + j.id, {
      type: "basic",
      iconUrl: "128.png",
      title: "Jobfolio",
      message:
        state.prefs.lang === "sv"
          ? "Du har en uppgift att följa upp."
          : "You have a task to follow up.",
    });
    await transact({ kind: "save", job: { ...j, done: String(when) } });
  }
}
function setup() {
  void chrome.alarms.create("tasks", { periodInMinutes: 1 });
  void tick();
}
chrome.runtime.onInstalled.addListener(({ reason }) => {
  setup();
  if (reason === "install")
    void chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
});
chrome.runtime.onStartup.addListener(setup);
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === "tasks") void tick();
});
chrome.commands.onCommand.addListener((name) => {
  if (name === "open-board") void dashboard();
});
chrome.notifications?.onClicked.addListener(() => void dashboard());
