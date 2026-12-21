import { useCallback, useMemo, useState } from 'react';
import { Card } from './ui/Card';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, Cell
} from 'recharts';
import { cn, fmtMoney, isTransferTx } from '../lib/utils';
import { cardMonthlySeries, computeCardMetrics, isCardPaymentTx } from '../lib/cards';
import { moneyIn, moneyOut } from '../lib/pulse';
import { categoryLabel } from '../lib/labels';
import { useCardNames } from '../hooks/useCardNames';
import { useSettings } from '../hooks/useSettings';
import { usePeriod } from '../hooks/usePeriod';
import { PeriodSelector } from './PeriodSelector';
import { SankeyFlow } from './SankeyFlow';
import { CreditCardPanel } from './CreditCardPanel';
import { TransactionDrilldown } from './TransactionDrilldown';

// Verde entra, ámbar sale, gris es la diferencia: se distinguen también por claridad
const IN = '#1f7a45', OUT = '#d08a00', NET = '#66786e';

/* Tooltip con soporte de tema claro/oscuro (glass) */
function ChartTooltip({ active, payload, label, currency = 'USD' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass rounded-xl px-3 py-2 text-sm shadow-lg">
      {label && <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color || p.payload?.color }} className="text-xs">
          {p.name}: {fmtMoney(p.value, currency)}
        </p>
      ))}
    </div>
  );
}

export function Statistics({ transactions, budgetData = [], excludeTransfers = true, onToggleExcludeTransfers }) {
  const { settings } = useSettings();
  const C = settings.currency;

  const {
    periods, selection, setSelection, period,
    periodTxs, prevTxs: prevPeriodTxs, hasPrev, months,
  } = usePeriod(transactions);

  const cardNames = useCardNames(transactions);

  // Se excluyen traspasos y pagos de tarjeta: el consumo con tarjeta ya esta
  // contado, sumar el pago duplicaria el dinero.
  const effectiveTxs = useMemo(
    () => excludeTransfers ? periodTxs.filter(t => !isTransferTx(t) && !isCardPaymentTx(t, cardNames)) : periodTxs,
    [periodTxs, excludeTransfers, cardNames]
  );
  const effectivePrevTxs = useMemo(
    () => excludeTransfers ? prevPeriodTxs.filter(t => !isTransferTx(t) && !isCardPaymentTx(t, cardNames)) : prevPeriodTxs,
    [prevPeriodTxs, excludeTransfers, cardNames]
  );

  // Con los traspasos incluidos se cuenta cada movimiento tal cual viene
  const out = useCallback((t) => excludeTransfers ? moneyOut(t, cardNames) : Math.max(0, -t.Monto), [excludeTransfers, cardNames]);
  const inc = useCallback((t) => excludeTransfers ? moneyIn(t, cardNames) : Math.max(0, t.Monto), [excludeTransfers, cardNames]);

  const stats = useMemo(() => {
    const monthlyData = effectiveTxs.reduce((acc, t) => {
      const monthKey = t.Fecha?.slice(0, 7);
      
      if (!monthKey) return acc;
      if (!acc[monthKey]) {
        acc[monthKey] = { month: monthKey, income: 0, expenses: 0 };
      }

      acc[monthKey].income += inc(t);
      acc[monthKey].expenses += out(t);

      return acc;
    }, {});

    const monthlyTrend = Object.values(monthlyData)
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-24) // el período ya acota el rango; se limita para no saturar el eje
      .map(d => ({
        month: new Date(d.month + '-15').toLocaleDateString('es', { month: 'short', year: '2-digit' }),
        Ingresos: Number(d.income.toFixed(2)),
        Gastos: Number(d.expenses.toFixed(2)),
        Balance: Number((d.income - d.expenses).toFixed(2))
      }));

    // Top categorías de gasto
    const categoryExpenses = effectiveTxs
      .reduce((acc, t) => {
        const cat = t.Categoría || 'Otros';
        acc[cat] = (acc[cat] || 0) + out(t);
        return acc;
      }, {});

    const topCategories = Object.entries(categoryExpenses)
      .filter(([, v]) => v >= 0.5)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, value]) => ({
        name: categoryLabel(name),
        value: Number(value.toFixed(2)),
      }));

    // Comparativa período actual vs período anterior del mismo largo
    const sumIncome = (list) => list.reduce((acc, t) => acc + inc(t), 0);
    const sumExpenses = (list) => list.reduce((acc, t) => acc + out(t), 0);

    const currentIncome   = sumIncome(effectiveTxs);
    const currentExpenses = sumExpenses(effectiveTxs);
    const lastIncome      = sumIncome(effectivePrevTxs);
    const lastExpenses    = sumExpenses(effectivePrevTxs);

    const incomeChange   = hasPrev && lastIncome   > 0 ? ((currentIncome   - lastIncome)   / lastIncome)   * 100 : 0;
    const expensesChange = hasPrev && lastExpenses > 0 ? ((currentExpenses - lastExpenses) / lastExpenses) * 100 : 0;

    // Métricas adicionales
    const now = new Date();
    const savingsRate = currentIncome > 0 ? ((currentIncome - currentExpenses) / currentIncome) * 100 : 0;
    const dayOfMonth = now.getDate();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    // Con períodos de varios meses el promedio relevante es el mensual
    const avgMonthlyExpense = months > 0 ? currentExpenses / months : currentExpenses;
    const avgDailyExpense = currentExpenses / Math.max(1, months * 30);
    const projectedExpense = avgMonthlyExpense;

    // Análisis semanal (últimas 4 semanas)
    const weeklyData = [];
    for (let i = 3; i >= 0; i--) {
      const weekEnd = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      const weekStart = new Date(weekEnd.getTime() - 7 * 24 * 60 * 60 * 1000);
      
      const weekTransactions = effectiveTxs.filter(t => {
        const tDate = new Date(t.Fecha);
        return tDate >= weekStart && tDate < weekEnd;
      });

      const weekExpenses = weekTransactions
        .reduce((acc, t) => acc + out(t), 0);

      weeklyData.push({
        week: `Sem ${4 - i}`,
        gastos: Number(weekExpenses.toFixed(2))
      });
    }

    return {
      monthlyTrend,
      topCategories,
      comparison: {
        currentIncome,
        currentExpenses,
        incomeChange,
        expensesChange
      },
      metrics: {
        savingsRate,
        avgDailyExpense,
        avgMonthlyExpense,
        projectedExpense,
        daysInMonth,
        dayOfMonth
      },
      weeklyData
    };
  }, [effectiveTxs, effectivePrevTxs, hasPrev, months, inc, out]);

  const cardMetrics = useMemo(() => computeCardMetrics(periodTxs, cardNames), [periodTxs, cardNames]);
  const cardSeries = useMemo(() => cardMonthlySeries(transactions, cardNames).slice(-6), [transactions, cardNames]);
  const [drill, setDrill] = useState(null);
  const openDrill = (title, txs) => setDrill({ title, txs });

  const fmt0 = (n) => fmtMoney(n, C, { decimals: 0 });
  const axis = { stroke: '#94a79c', style: { fontSize: 12 }, tickLine: false };
  const yAxis = { ...axis, axisLine: false, width: 58, tickFormatter: fmt0 };
  const { currentIncome, currentExpenses, incomeChange, expensesChange } = stats.comparison;
  const diff = currentIncome - currentExpenses;
  const versus = (pct) => !hasPrev || !Number.isFinite(pct) || pct === 0 ? 'Sin comparación' : `${pct > 0 ? '+' : '−'}${Math.abs(pct).toFixed(0)}% vs. anterior`;
  const several = stats.monthlyTrend.length > 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:flex-wrap gap-3 justify-between">
        <h1 className="text-[28px] md:text-3xl font-bold tracking-[-0.02em]">Estadísticas</h1>
        <div className="flex flex-col sm:flex-row sm:items-center gap-x-4 gap-y-2">
          <label className="flex items-center gap-2.5 min-h-11 text-[15px] cursor-pointer sm:order-1">
            <input type="checkbox" checked={excludeTransfers} onChange={onToggleExcludeTransfers} className="w-5 h-5 accent-emerald-600 shrink-0" />
            Sin traspasos ni pagos de tarjeta
          </label>
          <div className="sm:order-2"><PeriodSelector periods={periods} selection={selection} onChange={setSelection} resolved={period} /></div>
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <MetricCard title="Entró" value={fmt0(currentIncome)} note={versus(incomeChange)} onClick={() => openDrill('Lo que entró', effectiveTxs.filter(t => inc(t) > 0))} />
        <MetricCard title="Salió" value={fmt0(currentExpenses)} note={versus(expensesChange)} onClick={() => openDrill('Lo que salió', effectiveTxs.filter(t => out(t) !== 0))} />
        <MetricCard title="Diferencia" value={`${diff < 0 ? '−' : '+'}${fmt0(Math.abs(diff))}`} alert={diff < 0}
          note={diff < 0 ? 'Salió más que lo que entró' : `Ahorraste el ${stats.metrics.savingsRate.toFixed(0)}%`} />
        <MetricCard title="Gasto promedio" value={fmt0(stats.metrics.avgMonthlyExpense)} note={months > 1 ? `Al mes, en ${months} meses` : 'Un solo mes'} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <ChartCard title={several ? 'Entró y salió por mes' : 'Entró y salió'} note={!several && 'Elige un período más largo para ver la tendencia.'}>
          <BarChart data={stats.monthlyTrend} barGap={2} maxBarSize={36}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" {...axis} />
            <YAxis {...yAxis} />
            <Tooltip cursor={{ fill: 'rgba(102,120,110,0.12)' }} content={<ChartTooltip currency={C} />} />
            <Legend iconType="circle" iconSize={9} />
            <Bar dataKey="Ingresos" name="Entró" fill={IN} radius={[4, 4, 0, 0]} />
            <Bar dataKey="Gastos" name="Salió" fill={OUT} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartCard>

        <Card className="p-5">
          <h2 className="text-lg font-bold mb-3">Categorías de gasto</h2>
          {stats.topCategories.length ? (
            <ul className="space-y-3">
              {stats.topCategories.map(c => (
                <li key={c.name}>
                  <button type="button" onClick={() => openDrill(c.name, effectiveTxs.filter(t => out(t) !== 0 && categoryLabel(t.Categoría) === c.name))} className="w-full min-h-0! text-left">
                    <span className="flex justify-between gap-4"><span className="truncate">{c.name}</span><span className="font-semibold whitespace-nowrap">{fmt0(c.value)}<span className="font-normal text-slate-500 ml-2 inline-block w-9 text-right">{Math.round((c.value / currentExpenses) * 100)}%</span></span></span>
                    <span className="block h-2 mt-1.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden"><span className="block h-full rounded-full bg-emerald-600 dark:bg-emerald-400" style={{ width: `${Math.max(1, (c.value / stats.topCategories[0].value) * 100)}%` }} /></span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="text-slate-500">Sin gastos en este período.</p>}
        </Card>

        <ChartCard title="Gasto de las últimas 4 semanas">
          <BarChart data={stats.weeklyData} maxBarSize={56}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="week" {...axis} />
            <YAxis {...yAxis} />
            <Tooltip cursor={{ fill: 'rgba(102,120,110,0.12)' }} content={<ChartTooltip currency={C} />} />
            <Bar dataKey="gastos" name="Salió" fill={OUT} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartCard>

        {several && (
          <ChartCard title="Diferencia por mes">
            <LineChart data={stats.monthlyTrend}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="month" {...axis} />
              <YAxis {...yAxis} />
              <Tooltip content={<ChartTooltip currency={C} />} />
              <Line type="linear" dataKey="Balance" name="Diferencia" stroke={NET} strokeWidth={2.5} dot={{ r: 3.5, fill: NET }} />
            </LineChart>
          </ChartCard>
        )}

        {budgetData.length > 0 && (
          <ChartCard title="Presupuesto y gasto de este mes">
            <BarChart data={budgetData.map(b => ({ name: categoryLabel(b.category), Presupuesto: b.limit, Gastado: b.spent, status: b.status }))} barGap={2} maxBarSize={36}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="name" {...axis} />
              <YAxis {...yAxis} />
              <Tooltip cursor={{ fill: 'rgba(102,120,110,0.12)' }} content={<ChartTooltip currency={C} />} />
              <Legend iconType="circle" iconSize={9} />
              <Bar dataKey="Presupuesto" fill="#a9d3b9" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Gastado" fill={IN} radius={[4, 4, 0, 0]}>
                {budgetData.map(b => <Cell key={b.id} fill={b.status === 'exceeded' ? '#be123c' : IN} />)}
              </Bar>
            </BarChart>
          </ChartCard>
        )}
      </div>

      {cardMetrics.hasCards && (cardMetrics.consumo > 0 || cardMetrics.pagos > 0) && (
        <CreditCardPanel metrics={cardMetrics} series={cardSeries} totalExpenses={currentExpenses} currency={C} periodLabel={period.label} onDrill={openDrill} />
      )}

      <div className="hidden md:block"><SankeyFlow transactions={effectiveTxs.filter(t => t.Monto < 0 || !cardNames.includes(t.Cuenta))} /></div>

      <TransactionDrilldown open={!!drill} title={drill?.title || ''} subtitle={period.label} transactions={drill?.txs || []} currency={C} onClose={() => setDrill(null)} />
    </div>
  );
}

function ChartCard({ title, note, children }) {
  return (
    <Card className="p-5">
      <h2 className="text-lg font-bold">{title}</h2>
      {note && <p className="text-sm text-slate-500 mt-0.5">{note}</p>}
      <div className="h-[240px] md:h-[280px] mt-4 -ml-2"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
    </Card>
  );
}

function MetricCard({ title, value, note, alert, onClick }) {
  const body = (
    <>
      <span className="block text-sm text-slate-500">{title}</span>
      <span className={cn('block text-2xl font-bold tracking-[-0.01em] mt-0.5', alert && 'text-rose-700 dark:text-rose-400')}>{value}</span>
      <span className="block text-sm text-slate-500 mt-1">{note}</span>
    </>
  );
  const cls = 'glass rounded-2xl p-4 text-left w-full h-full';
  return onClick ? <button type="button" onClick={onClick} className={cn(cls, 'glass-hover')}>{body}</button> : <div className={cls}>{body}</div>;
}
