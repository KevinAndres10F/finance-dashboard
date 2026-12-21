import { useCallback, useState } from 'react';
import { saveSynced } from '../lib/sync';
import { DEFAULT_MONTH_LIMIT } from '../lib/pulse';

const KEY = 'finance-month-limit';

function load() {
  try {
    const n = Number(JSON.parse(localStorage.getItem(KEY)));
    return n > 0 ? n : DEFAULT_MONTH_LIMIT;
  } catch { return DEFAULT_MONTH_LIMIT; }
}

/** Límite de gasto del mes, compartido entre dispositivos. */
export function useMonthLimit() {
  const [limit, setLimit] = useState(load);
  const update = useCallback((n) => { setLimit(n); saveSynced(KEY, n); }, []);
  return [limit, update];
}
