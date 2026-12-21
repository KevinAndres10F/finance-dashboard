import { isTransferTx } from './utils';
import { isCardPaymentTx } from './cards';

export const DEFAULT_MONTH_LIMIT = 2700;
const LAND_CATEGORY = 'Hipoteca';

const pad = (n) => String(n).padStart(2, '0');
const cents = (n) => Math.round(n * 100) / 100;

/**
 * Gasto del día a día: sin traspasos, sin pagos de tarjeta y sin la cuota del
 * terreno. Las anulaciones de la tarjeta restan. Es la misma regla que usa el
 * widget del iPhone, para que los dos muestren el mismo número.
 */
export function dailySpend(tx, cardNames = []) {
  if (isTransferTx(tx) || isCardPaymentTx(tx, cardNames) || tx.Categoría === LAND_CATEGORY) return 0;
  const monto = Number(tx.Monto) || 0;
  return monto < 0 || cardNames.includes(tx.Cuenta) ? -monto : 0;
}

/** Estado del mes en curso. `today` es 'YYYY-MM-DD' en hora de Ecuador. */
export function computePulse(transactions = [], cardNames = [], limit = DEFAULT_MONTH_LIMIT, today) {
  const [y, m, d] = today.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const month = today.slice(0, 7);
  const prevMonth = m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;

  let spent = 0, byCard = 0, prevSameDay = 0, land = 0;
  const txs = [];
  for (const t of transactions) {
    const ym = t.Fecha?.slice(0, 7);
    if (ym === month) {
      const s = dailySpend(t, cardNames);
      if (s !== 0) {
        spent += s;
        if (cardNames.includes(t.Cuenta)) byCard += s;
        txs.push(t);
      } else if (t.Categoría === LAND_CATEGORY && !isTransferTx(t) && Number(t.Monto) < 0) {
        land += -Number(t.Monto);
      }
    } else if (ym === prevMonth && Number(t.Fecha.slice(8, 10)) <= d) {
      prevSameDay += dailySpend(t, cardNames);
    }
  }

  const left = cents(limit - spent);
  return {
    limit, days, daysLeft: days - d + 1, txs, left,
    spent: cents(spent), byCard: cents(byCard), prevSameDay: cents(prevSameDay), land: cents(land),
    over: left < 0,
    perDay: Math.max(0, left) / (days - d + 1),
    share: limit > 0 ? Math.min(1, Math.max(0, spent / limit)) : 1,
    pace: d / days,
  };
}
