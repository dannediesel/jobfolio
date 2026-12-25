import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { empty, blank } from "../src/model";
import { transact } from "../src/storage";

test("Tabphase branding is consistent across the manifest and package", () => {
  const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
  assert.match(manifest.name, /^Tabphase(?: · Local AI)?$/);
  assert.equal(pkg.name, "tabphase");
  assert.equal(lock.name, pkg.name);
  assert.equal(lock.packages[""].name, pkg.name);
  assert.match(readFileSync("tabphase.svg", "utf8"), /#8684F7/);
  const styles = readFileSync("src/style.css", "utf8");
  const motion = readFileSync("src/motion.css", "utf8");
  assert.match(styles, /--paper: #111217/);
  assert.match(styles, /--accent: #8684f7/);
  assert.match(motion, /#111217 48%, #8684f7 49%/);
  assert.doesNotMatch(motion, /#ffbc95|#ff9569/);
});
test("Tabphase can read the existing Jobfolio database without migration", async () => {
  const old = {
    ...empty(),
    jobs: [{ ...blank(), name: "Example", role: "Developer", note: "Keep me" }],
  };
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.open("jobfolio", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("board");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction("board", "readwrite");
      tx.objectStore("board").put(old, "v1");
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
  assert.deepEqual((await transact({ kind: "get" })).state, old);
});
