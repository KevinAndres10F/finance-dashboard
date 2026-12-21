import { useMemo, useState } from 'react';
import { Pencil, Check } from 'lucide-react';
import { Card } from './ui/Card';
import { cn, fechaLocal, fmtMoney } from '../lib/utils';
import { saveSynced } from '../lib/sync';
import { computePulse, DEFAULT_MONTH_LIMIT } from '../lib/pulse';

const KEY = 'finance-month-limit';

function loadLimit() {
  try {
    const n = Number(JSON.parse(localStorage.getItem(KEY)));
    return n > 0 ? n : DEFAULT_MONTH_LIMIT;
  } catch { return DEFAULT_MONTH_LIMIT; }
}

/** Cuánto queda este mes y cuánto se puede gastar al día. Siempre es el mes en curso. */
export function MonthPulse({ transactions, cardNames, currency, onDrill }) {
  const [limit, setLimit] = useState(loadLimit);
  const [draft, setDraft] = useState(null);
  const today = fechaLocal(new Date());
  const p = useMemo(() => computePulse(transactions, cardNames, limit, today), [transactions, cardNames, limit, today]);
  const fmt = (n, decimals = 0) => fmtMoney(n, currency, { decimals });

  const saveLimit = (e) => {
    e.preventDefault();
    const n = Number(draft);
    if (n > 0) { setLimit(n); saveSynced(KEY, n); }
    setDraft(null);
  };

  const ahead = p.spent - p.prevSameDay;

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {p.over ? 'Este mes te pasaste' : 'Este mes te queda'}
          </p>
          <p className={cn('text-3xl sm:text-4xl font-bold tracking-tight tabular-nums',
            p.over ? 'text-rose-700 dark:text-rose-400' : 'text-slate-900 dark:text-white')}>
            {fmt(Math.abs(p.left))}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {p.over
              ? `Sobre tu límite de ${fmt(limit)}`
              : `Puedes gastar ${fmt(p.perDay)} al día hasta el ${p.days}`}
          </p>
        </div>

        {draft === null ? (
          <button type="button" onClick={() => setDraft(String(limit))}
            className="flex items-center gap-1.5 text-sm font-medium min-h-11 px-3 -ml-3 sm:ml-0 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-700/50 transition-colors">
            Límite {fmt(limit)} <Pencil className="w-3.5 h-3.5" />
          </button>
        ) : (
          <form onSubmit={saveLimit} className="flex items-center gap-2">
            <input type="number" inputMode="decimal" min="1" step="1" autoFocus value={draft}
              onChange={e => setDraft(e.target.value)} aria-label="Límite de gasto del mes"
              className="w-28 h-11 rounded-xl px-3 text-base bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600" />
            <button type="submit" aria-label="Guardar límite"
              className="h-11 w-11 rounded-xl flex items-center justify-center bg-slate-900 text-white dark:bg-white dark:text-slate-900">
              <Check className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>

      {/* Barra: lo gastado. La marca es el día del mes: si la barra la pasa, vas rápido */}
      <div className="relative h-3 mt-4 rounded-full bg-slate-200/80 dark:bg-slate-700"
        role="img" aria-label={`Gastado ${Math.round(p.share * 100)}% del límite, transcurrido ${Math.round(p.pace * 100)}% del mes`}>
        <div className={cn('h-full rounded-full transition-[width] duration-500',
          p.over ? 'bg-rose-500' : p.share > p.pace ? 'bg-amber-500' : 'bg-emerald-600')}
          style={{ width: `${p.share * 100}%` }} />
        <span className="absolute -top-1 h-5 w-0.5 rounded bg-slate-900 dark:bg-white" style={{ left: `${p.pace * 100}%` }} />
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
        La marca es el día de hoy. {p.over || p.share > p.pace ? 'Vas gastando más rápido que el mes.' : 'Vas por debajo del ritmo del mes.'}
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 mt-4">
        <button type="button" className="text-left" onClick={() => onDrill?.('Gasto del mes', p.txs, 'Sin terreno, traspasos ni pagos de tarjeta')}>
          <Fact label="Gastado" value={fmt(p.spent)} link />
        </button>
        <Fact label="Con tarjeta" value={fmt(p.byCard)} />
        <Fact label="Terreno" value={p.land > 0 ? `Pagado ${fmt(p.land)}` : 'Pendiente'} warn={p.land === 0} />
        <Fact label="Vs. mes pasado a hoy" value={`${ahead > 0 ? '+' : ahead < 0 ? '−' : ''}${fmt(Math.abs(ahead))}`} warn={ahead > 0} />
      </div>
    </Card>
  );
}

function Fact({ label, value, warn, link }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
      <p className={cn('text-sm font-semibold tabular-nums',
        warn ? 'text-amber-700 dark:text-amber-400' : 'text-slate-800 dark:text-slate-100',
        link && 'underline decoration-slate-300 dark:decoration-slate-600 underline-offset-4')}>{value}</p>
    </div>
  );
}
