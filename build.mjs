import { build } from "esbuild";
import { Resvg } from "@resvg/resvg-js";
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  rmSync,
  copyFileSync,
} from "node:fs";
for (const dir of ["dist", "preview"]) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir);
}
const opts = {
  bundle: true,
  target: "chrome120",
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
};
await build({
  ...opts,
  entryPoints: ["src/app.tsx", "src/worker.ts"],
  outdir: "dist",
});
for (const file of ["manifest.json", "NOTICES.txt", "jobfolio.svg", "LICENSE"])
  copyFileSync(file, "dist/" + file);
const icon = read("jobfolio.svg", "utf8");
for (const width of [16, 32, 48, 128, 512])
  write(
    "dist/" + width + ".png",
    new Resvg(icon, { fitTo: { mode: "width", value: width } })
      .render()
      .asPng(),
  );
const styles = ["fonts", "style", "motion"]
  .map((f) => read("src/" + f + ".css", "utf8"))
  .join("\n");
write("dist/app.css", styles);
const shell = (demo, page) =>
  '<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Jobfolio</title><link rel="icon" href="' +
  (demo ? "data:image/svg+xml," + encodeURIComponent(icon) : "jobfolio.svg") +
  '">' +
  (demo
    ? "<style>" + styles + "</style>"
    : '<link rel="stylesheet" href="app.css">') +
  '</head><body class="dark" data-page="' +
  page +
  '"><div id="root"></div>' +
  (demo
    ? "<script>" +
      read("dist/app.js", "utf8").replaceAll(/<\/script/gi, "<\\/script") +
      "</script><!--" +
      read("NOTICES.txt", "utf8").replaceAll("--", "—") +
      "-->"
    : '<script src="app.js"></script>') +
  "</body></html>";
for (const page of ["index", "welcome", "popup"])
  write("dist/" + page + ".html", shell(false, page));
write("preview/Jobfolio.html", shell(true, "demo"));
