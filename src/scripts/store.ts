/** The yard's data, kept in this browser: records in localStorage, photos in IndexedDB. */
import type { NCR, Store, Vessel, Equipment } from '../lib/types';
import { sampleStore } from '../lib/sample';
import { nextId, todayIso } from '../lib/qa';

const KEY = 'shiptrace-v2';
let cache: Store | null = null;

export function load(): Store {
  if (cache) return cache;
  try { const s = localStorage.getItem(KEY); if (s) { const j = JSON.parse(s) as Store; if (j.v === 2 && Array.isArray(j.ncrs)) return (cache = j); } } catch { /* storage unavailable */ }
  cache = sampleStore();
  return cache;
}
export function save(s: Store = load()) {
  cache = s;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { console.warn('ShipTrace: could not save', e); }
  dispatchEvent(new CustomEvent('st:data'));
}
export const isDemo = () => !!load().seeded;
export function resetDemo() { cache = sampleStore(); save(cache); }
export function clearAll() { const s = load(); cache = { v: 2, ncrs: [], vessels: s.vessels, equipment: [], settings: s.settings }; save(cache); }

export const vesselOf = (id: string) => load().vessels.find((v) => v.id === id);
export const ncrOf = (id: string) => load().ncrs.find((n) => n.id === id);
export function upsertNcr(n: NCR, note?: string) {
  const s = load(), i = s.ncrs.findIndex((x) => x.id === n.id);
  if (note) n.history = [...(n.history ?? []), { t: todayIso(), text: note }];
  if (i >= 0) s.ncrs[i] = n; else s.ncrs.unshift(n);
  save(s); return n;
}
export function deleteNcr(id: string) { const s = load(); s.ncrs = s.ncrs.filter((n) => n.id !== id); save(s); }
export const newId = (date?: string) => nextId(load(), date);
export function upsertVessel(v: Vessel) { const s = load(), i = s.vessels.findIndex((x) => x.id === v.id); if (i >= 0) s.vessels[i] = v; else s.vessels.push(v); save(s); }
export function deleteVessel(id: string) { const s = load(); s.vessels = s.vessels.filter((v) => v.id !== id); save(s); }
export function upsertEquipment(e: Equipment) { const s = load(), i = s.equipment.findIndex((x) => x.id === e.id); if (i >= 0) s.equipment[i] = e; else s.equipment.push(e); save(s); }
export function deleteEquipment(id: string) { const s = load(); s.equipment = s.equipment.filter((e) => e.id !== id); save(s); }

/** import a ShipTrace JSON export, replacing everything */
export function importJson(text: string) {
  const j = JSON.parse(text) as Store;
  if (j.v !== 2 || !Array.isArray(j.ncrs) || !Array.isArray(j.vessels)) throw new Error('This is not a ShipTrace v2 export.');
  delete j.seeded; save(j);
}

/* ───────── photos (IndexedDB) ───────── */
const DB = 'shiptrace-photos';
function db(): Promise<IDBDatabase> {
  return new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
}
export async function putPhoto(key: string, blob: Blob) { const d = await db(); await new Promise((ok, no) => { const tx = d.transaction('p', 'readwrite'); tx.objectStore('p').put(blob, key); tx.oncomplete = ok; tx.onerror = () => no(tx.error); }); }
export async function getPhoto(key: string): Promise<Blob | undefined> { const d = await db(); return new Promise((ok, no) => { const r = d.transaction('p').objectStore('p').get(key); r.onsuccess = () => ok(r.result as Blob | undefined); r.onerror = () => no(r.error); }); }
export async function delPhoto(key: string) { const d = await db(); await new Promise((ok) => { const tx = d.transaction('p', 'readwrite'); tx.objectStore('p').delete(key); tx.oncomplete = ok; tx.onerror = ok; }); }
/** shrink a photo to at most 1600 px on the long side, JPEG */
export async function shrink(file: File, maxPx = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file), k = Math.min(1, maxPx / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob((b) => ok(b!), 'image/jpeg', 0.82));
}
