import { supabase } from './supabase';

/**
 * Ajustes compartidos entre dispositivos.
 * ───────────────────────────────────────
 * Presupuestos, objetivos, deudas, etc. vivían solo en localStorage: lo que
 * se creaba en la computadora no aparecía en el teléfono. Cada clave se
 * guarda ahora también en finanzas_personales_ajustes (RLS: solo el dueño) y
 * localStorage queda como copia local para pintar rápido y trabajar sin red.
 */
const TABLE = 'finanzas_personales_ajustes';
const PENDING_KEY = 'finance-sync-pending';
const JOINED_KEY = 'finance-sync-joined';

export const SYNCED_KEYS = [
  'finance-budgets',
  'finance-goals',
  'finance-debts',
  'finance-accounts',
  'finance-subscriptions',
  'finance-subscriptions-ignored',
  'finance-category-rules',
  'finance-tx-meta',
  'finance-month-limit',
];

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

function isEmpty(v) {
  if (v === null || v === undefined) return true;
  if (Array.isArray(v)) return v.length === 0;
  return typeof v === 'object' && Object.keys(v).length === 0;
}

/** Une lo que ya había en este dispositivo con lo guardado en la nube, sin perder nada. */
export function mergeValues(local, remote) {
  if (isEmpty(local)) return remote;
  if (isEmpty(remote)) return local;
  if (Array.isArray(local) && Array.isArray(remote)) {
    const id = (x) => (x && typeof x === 'object' ? String(x.id) : String(x));
    const seen = new Set(remote.map(id));
    return [...remote, ...local.filter(x => !seen.has(id(x)))];
  }
  if (typeof local === 'object' && typeof remote === 'object') return { ...local, ...remote };
  return remote;
}

function setPending(key, on) {
  const s = new Set(read(PENDING_KEY) || []);
  if (on) s.add(key); else s.delete(key);
  write(PENDING_KEY, [...s]);
}

const timers = {};

async function push(key) {
  if (!supabase) return;
  const sent = localStorage.getItem(key);
  const { error } = await supabase
    .from(TABLE)
    .upsert({ clave: key, valor: read(key) }, { onConflict: 'clave' });
  // Si falla queda pendiente y se reintenta en la siguiente carga
  if (!error && localStorage.getItem(key) === sent) setPending(key, false);
}

/** Reemplaza a localStorage.setItem en las claves compartidas. */
export function saveSynced(key, value) {
  write(key, value);
  setPending(key, true);
  clearTimeout(timers[key]);
  timers[key] = setTimeout(() => { push(key).catch(() => {}); }, 600);
}

/** Trae los ajustes de la nube antes de montar la app. Sin red, sigue con la copia local. */
export async function pullSynced() {
  if (!supabase) return;
  const { data, error } = await supabase.from(TABLE).select('clave, valor').in('clave', SYNCED_KEYS);
  if (error) return;

  const remote = Object.fromEntries((data || []).map(r => [r.clave, r.valor]));
  const pending = new Set(read(PENDING_KEY) || []);
  const firstTime = !read(JOINED_KEY);

  for (const key of SYNCED_KEYS) {
    const local = read(key);
    const cloud = remote[key];
    if (firstTime) {
      const merged = mergeValues(local, cloud);
      if (isEmpty(merged)) continue;
      write(key, merged);
      if (JSON.stringify(merged) !== JSON.stringify(cloud)) { setPending(key, true); push(key).catch(() => {}); }
    } else if (pending.has(key)) {
      push(key).catch(() => {});
    } else if (cloud !== undefined && cloud !== null) {
      write(key, cloud);
    }
  }
  write(JOINED_KEY, true);
}
