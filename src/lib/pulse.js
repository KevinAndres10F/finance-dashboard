import { isTransferTx } from './utils';
import { isCardPaymentTx } from './cards';

export const DEFAULT_MONTH_LIMIT = 2700;
const LAND_CATEGORY = 'Hipoteca';

const pad = (n) => String(n).padStart(2, '0');
const cents = (n) => Math.round(n * 100) / 100;

const isInternal = (tx, cardNames) => isTransferTx(tx) || isCardPaymentTx(tx, cardNames);

/** Lo que salió: gasto real, terreno incluido. Las anulaciones de tarjeta restan. */
export function moneyOut(tx, cardNames = []) {
  if (isInternal(tx, cardNames)) return 0;
  const monto = Number(tx.Monto) || 0;
  return monto < 0 || cardNames.includes(tx.Cuenta) ? -monto : 0;
}

/** Lo que entró a tus cuentas. Un abono en la tarjeta no es un ingreso. */
export function moneyIn(tx, cardNames = []) {
  if (isInternal(tx, cardNames) || cardNames.includes(tx.Cuenta)) return 0;
  return Math.max(0, Number(tx.Monto) || 0);
}

/**
 * Gasto del día a día: sin traspasos, sin pagos de tarjeta y sin la cuota del
 * terreno. Las anulaciones de la tarjeta restan. Es la misma regla que usa el
 * widget del iPhone, para que los dos muestren el mismo número.
 */
export function dailySpend(tx, cardNames = []) {
  return tx.Categoría === LAND_CATEGORY ? 0 : moneyOut(tx, cardNames);
}

/** Estado del mes en curso. `today` es 'YYYY-MM-DD' en hora de Ecuador. */
export function computePulse(transactions = [], cardNames = [], limit = DEFAULT_MONTH_LIMIT, today) {
  const [y, m, d] = today.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const month = today.slice(0, 7);
  const prevMonth = m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;

  let spent = 0, byCard = 0, prevSameDay = 0, land = 0;
  const txs = [];
  const byDay = Array.from({ length: days }, (_, i) => ({ day: i + 1, amount: 0, txs: [] }));
  for (const t of transactions) {
    const ym = t.Fecha?.slice(0, 7);
    if (ym === month) {
      const s = dailySpend(t, cardNames);
      if (s !== 0) {
        spent += s;
        if (cardNames.includes(t.Cuenta)) byCard += s;
        txs.push(t);
        const slot = byDay[Number(t.Fecha.slice(8, 10)) - 1];
        slot.amount += s;
        slot.txs.push(t);
      } else if (t.Categoría === LAND_CATEGORY && !isTransferTx(t) && Number(t.Monto) < 0) {
        land += -Number(t.Monto);
      }
    } else if (ym === prevMonth && Number(t.Fecha.slice(8, 10)) <= d) {
      prevSameDay += dailySpend(t, cardNames);
    }
  }

  const left = cents(limit - spent);
  return {
    limit, days, today: d, month, daysLeft: days - d + 1, txs, byDay, left,
    spent: cents(spent), byCard: cents(byCard), prevSameDay: cents(prevSameDay), land: cents(land),
    over: left < 0,
    perDay: Math.max(0, left) / (days - d + 1),
    share: limit > 0 ? Math.min(1, Math.max(0, spent / limit)) : 1,
    pace: d / days,
  };
}
