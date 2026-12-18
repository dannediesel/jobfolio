import { apply, empty, type Command, type Result } from "./model";
let opening: Promise<IDBDatabase> | undefined;
function database() {
  return (opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const q = indexedDB.open("jobfolio", 1);
    q.onupgradeneeded = () => q.result.createObjectStore("board");
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => {
      opening = undefined;
      reject(q.error);
    };
  }));
}
// Serialize a complete read/modify/write in one transaction, even across worker restarts.
export async function transact(c: Command): Promise<Result> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
        "board",
        c.kind === "get" ? "readonly" : "readwrite",
      ),
      store = tx.objectStore("board"),
      read = store.get("v1");
    let result: Result;
    read.onsuccess = () => {
      const state = read.result ?? empty();
      result = apply(state, c);
      if (result.state !== state) store.put(result.state, "v1");
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error);
  });
}
