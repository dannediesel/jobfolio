import { Tokenizer } from "@huggingface/tokenizers";
import { env, InferenceSession, Tensor } from "onnxruntime-web/wasm";
const base = new URL("./", self.location.href).href;
env.wasm.numThreads = 1;
env.wasm.proxy = false;
env.wasm.wasmPaths = base;
const resource = async (path) => {
  const r = await fetch(base + "local-model/" + path);
  if (!r.ok) throw Error("resource");
  return r;
};
let enc, session;
async function weights() {
  const { length, chunk } = await (await resource("size.json")).json();
  const data = new Uint8Array(length);
  for (let i = 0; i < length; i += chunk)
    data.set(
      new Uint8Array(
        await (await resource("e5-" + i / chunk + ".bin")).arrayBuffer(),
      ),
      i,
    );
  return data;
}
async function load() {
  const [tok, cfg, bin] = await Promise.all([
    resource("tokenizer.json").then((r) => r.json()),
    resource("tokenizer_config.json").then((r) => r.json()),
    weights(),
  ]);
  enc = new Tokenizer(tok, cfg);
  session = await InferenceSession.create(bin, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
  });
}
async function encode(s) {
  const ids = enc.encode(s).ids;
  if (ids.length > 192) ids.splice(191, ids.length - 192);
  const n = ids.length,
    feeds = {};
  for (const k of session.inputNames) {
    const v = new BigInt64Array(n);
    if (k === "input_ids") ids.forEach((id, i) => (v[i] = BigInt(id)));
    else if (k === "attention_mask") v.fill(1n);
    else if (k !== "token_type_ids") throw Error("inputs");
    feeds[k] = new Tensor("int64", v, [1, n]);
  }
  const out = await session.run(feeds);
  const t = out.last_hidden_state ?? out[session.outputNames[0]];
  const d = t.dims.at(-1),
    v = new Float32Array(d);
  if (d !== 384 || t.data.length !== n * d) throw Error("shape");
  for (let i = 0; i < t.data.length; i++) v[i % d] += t.data[i];
  const norm = Math.hypot(...v);
  if (!Number.isFinite(norm) || !norm) throw Error("vectors");
  return v.map((x) => x / norm);
}
self.onmessage = async (e) => {
  try {
    await load();
    const { cv, ad } = e.data,
      total = cv.length + ad.length;
    let done = 0;
    const embed = async (s) => {
      const v = await encode(s);
      postMessage({ done: ++done, total });
      return v;
    };
    const items = [];
    for (const text of cv) items.push(await embed("passage: " + text));
    const rankings = [],
      similarities = [];
    for (const text of ad) {
      const v = await embed("query: " + text);
      const pairs = items
        .map((w, index) => ({
          index,
          value: w.reduce((r, x, i) => r + x * v[i], 0),
        }))
        .sort((a, b) => b.value - a.value);
      similarities.push(pairs[0].value);
      rankings.push(pairs.map((p) => p.index));
    }
    postMessage({ rankings, similarities });
  } catch (e) {
    postMessage({ error: String(e?.message || "inference") });
  }
};
