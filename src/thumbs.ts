import { decodeImage, encodeCanvas } from "./photos";
import { getPhoto } from "./storage";

// 並べて見せるための小さい写真。元の写真からいつでも作り直せるので、
// 日記・写真とは別のデータベースに置き、バックアップにも入れない（本体のDB_VERSIONも上げない）。
const DB_NAME = "yuki-diary-app-thumbs";
const STORE = "thumbs";
const EDGE = 320;
const PARALLEL = 3;

let dbPromise: Promise<IDBDatabase> | null = null;
function openThumbDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error) => { dbPromise = null; throw error; });
  return dbPromise;
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openThumbDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = action(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// 大きい写真を一度に広げないよう、同時に作る数を絞る
let active = 0;
const waiting: Array<() => void> = [];
async function slot<T>(work: () => Promise<T>): Promise<T> {
  if (active >= PARALLEL) await new Promise<void>((resolve) => waiting.push(resolve));
  else active += 1;
  try { return await work(); } finally {
    const next = waiting.shift();
    if (next) next(); else active -= 1;
  }
}

/** 真ん中を正方形に切り取った小さい写真。元の写真は変えない */
async function makeThumb(blob: Blob): Promise<Blob> {
  const decoded = await decodeImage(blob);
  try {
    const side = Math.min(decoded.width, decoded.height);
    const edge = Math.min(EDGE, side);
    const canvas = document.createElement("canvas");
    canvas.width = edge;
    canvas.height = edge;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("画像を変換できませんでした。");
    context.imageSmoothingQuality = "high";
    context.drawImage(decoded.source, (decoded.width - side) / 2, (decoded.height - side) / 2, side, side, 0, 0, edge, edge);
    return await encodeCanvas(canvas);
  } finally {
    decoded.release();
  }
}

/** 画像が端末に無ければ null。順番が来る前に要らなくなったものは作らない */
export function loadThumb(id: string, isNeeded: () => boolean): Promise<Blob | null> {
  return slot(async () => {
    if (!isNeeded()) return null;
    const saved = await run<Blob | undefined>("readonly", (store) => store.get(id)).catch(() => undefined);
    if (saved) return saved;
    const photo = await getPhoto(id);
    if (!photo?.blob) return null;
    const thumb = await makeThumb(photo.blob);
    // 容量不足などで残せなくても、その場では見せる
    await run("readwrite", (store) => store.put(thumb, id)).catch(() => undefined);
    return thumb;
  });
}

export async function deleteThumbs(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  await Promise.all(ids.map((id) => run("readwrite", (store) => store.delete(id)))).catch(() => undefined);
}
export async function clearThumbs(): Promise<void> {
  await run("readwrite", (store) => store.clear()).catch(() => undefined);
}
/** 起動時の掃除。日記から外れた写真の小さい版を消す */
export async function deleteUnreferencedThumbs(referencedIds: ReadonlySet<string>): Promise<void> {
  const keys = await run<IDBValidKey[]>("readonly", (store) => store.getAllKeys()).catch((): IDBValidKey[] => []);
  await deleteThumbs(keys.filter((key): key is string => typeof key === "string" && !referencedIds.has(key)));
}
