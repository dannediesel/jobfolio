// Build-time only. The installed extension loads all model files locally.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const revision = "761b726dd34fb83930e26aab4e9ac3899aa1fa78";
const root =
  "https://huggingface.co/Xenova/multilingual-e5-small/resolve/" +
  revision +
  "/";
const hashes = await readFile("legal/model-source.txt", "utf8");
const assets = [
  "config.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "model_quantized.onnx",
];
await mkdir("local-model", { recursive: true });
for (const name of assets) {
  const path = "local-model/" + name;
  const digest = hashes
    .split(/\r?\n/)
    .find((line) => line.endsWith("  " + path))
    ?.slice(0, 64);
  if (!digest?.match(/^[0-9a-f]{64}$/))
    throw Error("Missing digest for " + name);
  let bytes;
  try {
    bytes = await readFile(path);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const cached = !!bytes;
  if (!cached) {
    const url = root + (name.endsWith(".onnx") ? "onnx/" : "") + name;
    const response = await fetch(url, { signal: AbortSignal.timeout(240000) });
    if (!response.ok)
      throw Error(
        "Model download failed for " + name + " (HTTP " + response.status + ")",
      );
    bytes = new Uint8Array(await response.arrayBuffer());
  }
  if (createHash("sha256").update(bytes).digest("hex") !== digest) {
    throw Error(
      "Unexpected content for " +
        path +
        ". Check the file and remove it to retry.",
    );
  }
  if (!cached) await writeFile(path, bytes, { flag: "wx" });
}
