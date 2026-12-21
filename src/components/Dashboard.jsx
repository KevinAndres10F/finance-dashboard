import { useMemo, useState } from 'react';
import { MonthPulse } from './MonthPulse';
import { TransactionDrilldown } from './TransactionDrilldown';
import { cn, fechaLocal, fmtMoney } from '../lib/utils';
import { computePulse, dailySpend } from '../lib/pulse';
import { computeCardMetrics, isInternalMovement } from '../lib/cards';
import { UNCATEGORIZED, categoryLabel, shortDay, txCounterparty, txTitle } from '../lib/labels';
import { useSettings } from '../hooks/useSettings';
import { useAccounts } from '../hooks/useAccounts';
import { useGoals } from '../hooks/useGoals';
import { useSubscriptions } from '../hooks/useSubscriptions';
import { useMonthLimit } from '../hooks/useMonthLimit';

/**
 * Resumen: siempre el mes en curso. Los períodos, las comparaciones y los
 * gráficos viven en Estadísticas.
 */
export function Dashboard({ transactions, budgetData, lastUpdated, loading, onNavigate }) {
  const { settings } = useSettings();
  const C = settings.currency;
  const { accounts } = useAccounts(transactions);
  const { goals } = useGoals();
  const [limit, setLimit] = useMonthLimit();
  const [drill, setDrill] = useState(null);

  const cardNames = useMemo(() => accounts.filter(a => a.type === 'credit_card').map(a => a.name), [accounts]);
  const subs = useSubscriptions(transactions, cardNames);

  const today = fechaLocal(new Date());
  const pulse = useMemo(() => computePulse(transactions, cardNames, limit, today), [transactions, cardNames, limit, today]);

  const month = useMemo(() => {
    const txs = transactions.filter(t => t.Fecha?.startsWith(pulse.month));
    const byCat = {};
    for (const t of pulse.txs) {
      const c = (byCat[t.Categoría || UNCATEGORIZED] ||= { total: 0, txs: [] });
      c.total += dailySpend(t, cardNames);
      c.txs.push(t);
    }
    const categories = Object.entries(byCat)
      .map(([name, v]) => ({ name, ...v }))
      .filter(c => c.total >= 0.5)
      .sort((a, b) => b.total - a.total);
    const incomeTxs = txs.filter(t => Number(t.Monto) > 0 && !isInternalMovement(t, cardNames));
    const income = incomeTxs.reduce((a, t) => a + Number(t.Monto), 0);
    return {
      categories, income, incomeTxs,
      out: pulse.spent + pulse.land,
      cards: computeCardMetrics(txs, cardNames).porTarjeta.filter(c => c.consumo > 0),
      recent: transactions.filter(t => !isInternalMovement(t, cardNames)).slice(0, 6),
    };
  }, [transactions, pulse, cardNames]);

  const pending = month.categories.find(c => c.name === UNCATEGORIZED);
  const pendingCount = pending?.txs.filter(t => t.Monto < 0).length;
  const fmt = (n, decimals = 0) => fmtMoney(n, C, { decimals });
  const openDrill = (title, txs, subtitle) => setDrill({ title, transactions: txs, subtitle });
  const bills = subs.upcomingBills.slice(0, 4);
  const openGoals = goals.filter(g => !g.completedAt).slice(0, 3);
  const diff = month.income - month.out;

  // Sin datos todavía no hay cifras que mostrar: un "te queda $2.700" sería falso
  if (!lastUpdated) return <Waiting loading={loading} />;

  return (
    <div className="space-y-7 md:space-y-8">
      <MonthPulse pulse={pulse} limit={limit} onLimit={setLimit} currency={C} lastUpdated={lastUpdated} onDrill={openDrill} />

      {pending && (
        <button type="button" onClick={() => onNavigate('transactions', { uncategorized: true })}
          className="w-[calc(100%+2rem)] -mx-4 -mt-7! sm:w-[calc(100%+3rem)] sm:-mx-6 md:w-full md:mx-0 md:mt-0! md:rounded-xl px-4 md:px-5 py-3.5 flex items-center justify-between gap-4 text-left bg-note text-note-ink">
          <span>{pendingCount} {pendingCount === 1 ? 'gasto sin clasificar suma' : 'gastos sin clasificar suman'} {fmt(pending.total)}</span>
          <span className="font-semibold underline underline-offset-4 shrink-0">Clasificar</span>
        </button>
      )}

      <div className="grid gap-x-10 gap-y-9 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-9 min-w-0">
          <Section title="En qué se fue">
            {month.categories.length ? (
              <ul className="-my-1">
                {month.categories.slice(0, 7).map(c => (
                  <li key={c.name}>
                    <button type="button" onClick={() => openDrill(categoryLabel(c.name), c.txs)}
                      className="w-full text-left py-2.5 grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[9rem_minmax(0,1fr)_5rem] gap-x-4 gap-y-2 items-center hover:bg-slate-100/70 dark:hover:bg-slate-800/60 rounded-lg">
                      <span className="truncate">{categoryLabel(c.name)}</span>
                      <span className="font-semibold text-right sm:order-3">{fmt(c.total)}</span>
                      <span className="col-span-2 sm:col-span-1 h-1.5 sm:h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden" aria-hidden="true">
                        <span className={cn('block h-full rounded-full', c.name === UNCATEGORIZED ? 'bg-gold' : 'bg-emerald-600 dark:bg-emerald-400')}
                          style={{ width: `${Math.max(1.5, (c.total / month.categories[0].total) * 100)}%` }} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <Empty>Todavía no hay gastos este mes.</Empty>}
          </Section>

          <Section title="Últimos movimientos" action="Ver todos" onAction={() => onNavigate('transactions')}>
            {month.recent.length ? (
              <ul className="divide-y divide-slate-200 dark:divide-slate-700/70">
                {month.recent.map(t => (
                  <li key={t.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{txTitle(t)}</p>
                      {txCounterparty(t) && <p className="text-sm text-slate-700 dark:text-slate-300 truncate">{txCounterparty(t)}</p>}
                      <p className="text-sm text-slate-500 truncate">{shortDay(t.Fecha, today)}, {categoryLabel(t.Categoría).toLowerCase()}, {t.Cuenta}</p>
                    </div>
                    <Amount tx={t} currency={C} />
                  </li>
                ))}
              </ul>
            ) : <Empty>Los movimientos aparecen aquí en cuanto llega el correo del banco.</Empty>}
          </Section>
        </div>

        <div className="grid gap-x-8 gap-y-9 md:grid-cols-2 xl:grid-cols-1 content-start min-w-0">
          <Section title="El mes completo">
            <Rows rows={[
              { label: 'Entró', value: fmt(month.income), onClick: () => openDrill('Lo que entró', month.incomeTxs) },
              { label: pulse.land > 0 ? 'Salió, con terreno' : 'Salió', value: fmt(month.out) },
              { label: 'Diferencia', value: `${diff < 0 ? '−' : '+'}${fmt(Math.abs(diff))}` },
            ]} />
          </Section>
          {month.cards.length > 0 && (
            <Section title="Tarjetas este mes">
              <Rows rows={month.cards.map(c => ({ label: c.name, value: fmt(c.consumo), onClick: () => openDrill(c.name, c.consumoTxs) }))} />
            </Section>
          )}
          {budgetData.length > 0 && (
            <Section title="Presupuestos" action="Ver" onAction={() => onNavigate('budgets')}>
              <Rows rows={budgetData.slice(0, 4).map(b => ({ label: categoryLabel(b.category), value: `${fmt(b.spent)} de ${fmt(b.limit)}`, alert: b.status === 'exceeded' }))} />
            </Section>
          )}
          {bills.length > 0 && (
            <Section title="Próximos cobros" action="Ver" onAction={() => onNavigate('subscriptions')}>
              <Rows rows={bills.map(b => ({ label: txTitle({ Descripción: b.name }), note: shortDate(b.nextDate), value: fmt(b.amount, 2) }))} />
            </Section>
          )}
          {openGoals.length > 0 && (
            <Section title="Objetivos" action="Ver" onAction={() => onNavigate('goals')}>
              <Rows rows={openGoals.map(g => ({ label: g.name, value: `${fmt(g.saved)} de ${fmt(g.target)}` }))} />
            </Section>
          )}
        </div>
      </div>

      <TransactionDrilldown open={!!drill} title={drill?.title || ''} subtitle={drill?.subtitle} transactions={drill?.transactions || []} currency={C} onClose={() => setDrill(null)} />
    </div>
  );
}

function Waiting({ loading }) {
  return (
    <section aria-busy={loading} className="bg-(--panel) text-white -mx-4 -mt-4 px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-6 sm:-mx-6 sm:px-6 md:mx-0 md:mt-0 md:p-7 md:rounded-2xl">
      <h1 className="text-base md:text-[17px] font-medium text-brand-soft">{loading ? 'Cargando tus movimientos' : 'No hay datos para mostrar'}</h1>
      {loading ? (
        <div className="animate-pulse" aria-hidden="true">
          <div className="h-14 w-40 mt-2 rounded-xl bg-brand-line" />
          <div className="h-5 w-52 mt-4 rounded bg-brand-line" />
          <div className="h-24 md:h-32 mt-6 rounded-xl bg-brand-line/60" />
        </div>
      ) : (
        <>
          <p className="mt-2 text-lg">No se pudo leer tu base de datos. Revisa tu conexión y vuelve a intentarlo.</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-4 h-11 px-4 rounded-xl bg-gold text-note-ink font-semibold">Reintentar</button>
        </>
      )}
    </section>
  );
}

const shortDate = (ymd) => new Date(`${ymd.slice(0, 10)}T12:00:00`).toLocaleDateString('es', { day: 'numeric', month: 'short' });

export function Amount({ tx, currency, className }) {
  const n = Number(tx.Monto) || 0;
  return (
    <span className={cn('font-semibold whitespace-nowrap shrink-0', n > 0 && 'text-emerald-600 dark:text-emerald-400', className)}>
      {n > 0 ? '+' : ''}{fmtMoney(Math.abs(n), currency)}
    </span>
  );
}

function Section({ title, action, onAction, children }) {
  return (
    <section className="min-w-0">
      <div className="flex items-center justify-between gap-3 mb-1.5">
        <h2 className="text-xl md:text-[22px] font-bold tracking-[-0.01em]">{title}</h2>
        {action && <button type="button" onClick={onAction} aria-label={`${action}: ${title}`} className="px-2 -mr-2 text-[15px] font-semibold text-emerald-700 dark:text-emerald-400 underline underline-offset-4 decoration-emerald-200 dark:decoration-emerald-700 hover:decoration-current">{action}</button>}
      </div>
      {children}
    </section>
  );
}

function Rows({ rows }) {
  return (
    <ul className="divide-y divide-slate-200 dark:divide-slate-700/70">
      {rows.map((r, i) => {
        const body = (
          <>
            <span className="min-w-0 flex-1 flex items-baseline gap-2"><span className="truncate">{r.label}</span>{r.note && <span className="text-sm text-slate-500 shrink-0">{r.note}</span>}</span>
            <span className={cn('font-semibold whitespace-nowrap', r.alert && 'text-rose-700 dark:text-rose-400')}>{r.value}</span>
          </>
        );
        const cls = 'w-full py-3 flex items-baseline justify-between gap-4 text-left';
        return <li key={`${r.label}-${i}`}>{r.onClick ? <button type="button" onClick={r.onClick} className={cn(cls, 'hover:bg-slate-100/70 dark:hover:bg-slate-800/60 rounded-lg')}>{body}</button> : <div className={cls}>{body}</div>}</li>;
      })}
    </ul>
  );
}

function Empty({ children }) {
  return <p className="text-slate-500 py-2">{children}</p>;
}
