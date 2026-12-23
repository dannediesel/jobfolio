import "./prepare-model.mjs";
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
const styles = ["fonts", "style", "motion", "match"]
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

import { cpSync } from "node:fs";
await build({
  ...opts,
  entryPoints: ["src/matcher.js"],
  format: "esm",
  outfile: "dist/matcher.js",
});
for (const file of ["legal", "PRIVACY.md"])
  cpSync(file, "dist/" + file, { recursive: true });
for (const f of ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"])
  copyFileSync("node_modules/onnxruntime-web/dist/" + f, "dist/" + f);
for (const f of ["pdf.min.mjs", "pdf.worker.min.mjs"])
  copyFileSync("node_modules/pdfjs-dist/build/" + f, "dist/" + f);
cpSync("node_modules/pdfjs-dist/standard_fonts", "dist/standard_fonts", {
  recursive: true,
});
mkdirSync("dist/local-model");
for (const name of ["config.json", "tokenizer.json", "tokenizer_config.json"])
  copyFileSync("local-model/" + name, "dist/local-model/" + name);
const model = read("local-model/model_quantized.onnx");
const chunk = 4 * 1024 * 1024;
for (let i = 0; i < model.length; i += chunk)
  write(
    "dist/local-model/e5-" + i / chunk + ".bin",
    model.subarray(i, i + chunk),
  );
write(
  "dist/local-model/size.json",
  JSON.stringify({ length: model.length, chunk }),
);
