import { CreditCard, Info } from 'lucide-react';
import { Card } from './ui/Card';
import { cn, fmtMoney } from '../lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

/* ── Panel de tarjetas de crédito ────────────────────────────── */
export function CreditCardPanel({ metrics, series, totalExpenses, currency, periodLabel, onDrill }) {
  const fmt = (n) => fmtMoney(n, currency);
  const pctTarjeta = totalExpenses > 0 ? (metrics.consumo / totalExpenses) * 100 : 0;
  const diferencia = metrics.consumo - metrics.pagos;

  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 mb-1 flex-wrap">
        <CreditCard className="w-4 h-4 text-indigo-500 shrink-0" />
        <h2 className="text-lg font-bold">Tarjetas de crédito</h2>
        <span className="text-sm text-slate-400 ml-auto">{periodLabel}</span>
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-4 flex items-start gap-1.5">
        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <span>
          <span className="font-semibold text-slate-600 dark:text-slate-300">Gastos = gasto directo + consumo con tarjeta.</span>{' '}
          El pago de la tarjeta queda fuera: liquida consumos que ya se contaron cuando los hiciste,
          así que sumarlo duplicaría el dinero.
        </span>
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <div onClick={() => onDrill?.('Consumo con tarjeta', metrics.consumoTxs)}
          className="rounded-xl border border-indigo-200/60 dark:border-indigo-700/30 bg-indigo-50/60 dark:bg-indigo-900/20 p-3 cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors">
          <p className="text-sm font-medium text-indigo-700 dark:text-indigo-400 mb-1">Consumo con tarjeta</p>
          <p className="text-xl font-bold text-slate-900 dark:text-white break-words">{fmt(metrics.consumo)}</p>
          <p className="text-sm text-indigo-600/80 dark:text-indigo-400/80 mt-1">
            {pctTarjeta.toFixed(0)}% de los gastos
          </p>
        </div>

        <div onClick={() => onDrill?.('Pago de tarjetas', metrics.pagoTxs)}
          className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-slate-800/40 p-3 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">Pago de tarjetas</p>
          <p className="text-xl font-bold text-slate-800 dark:text-slate-200 break-words">{fmt(metrics.pagos)}</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            No se suma a los gastos
            {metrics.pagosSinConfirmar > 0 && `. ${fmt(metrics.pagosSinConfirmar)} sin tarjeta clara`}
          </p>
        </div>

        <div onClick={() => onDrill?.('Gasto directo (débito y efectivo)', metrics.directoTxs)}
          className="rounded-xl border border-emerald-200/60 dark:border-emerald-700/30 bg-emerald-50/60 dark:bg-emerald-900/20 p-3 cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-colors">
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400 mb-1">Gasto directo</p>
          <p className="text-xl font-bold text-slate-900 dark:text-white break-words">{fmt(metrics.gastoDirecto)}</p>
          <p className="text-sm text-emerald-600/80 dark:text-emerald-400/80 mt-1">
            Débito y efectivo
          </p>
        </div>
      </div>

      {/* Pagos detectados que la BD no marco como traspaso */}
      {metrics.pagosSinMarcarCount > 0 && (
        <div onClick={() => onDrill?.('Pagos de tarjeta sin marcar como traspaso', metrics.sinMarcarTxs)}
          className="text-sm rounded-xl px-3 py-2 mb-3 border bg-amber-50/70 dark:bg-amber-900/20 border-amber-200/60 dark:border-amber-700/30 text-amber-700 dark:text-amber-400 cursor-pointer hover:bg-amber-50 dark:hover:bg-amber-900/30 transition-colors">
          <span className="font-semibold">{metrics.pagosSinMarcarCount} pago{metrics.pagosSinMarcarCount !== 1 ? 's' : ''} de tarjeta</span>{' '}
          por {fmt(metrics.pagosSinMarcar)} no está{metrics.pagosSinMarcarCount !== 1 ? 'n' : ''} marcado{metrics.pagosSinMarcarCount !== 1 ? 's' : ''} como traspaso
          en la base. Ya se excluyen de Gastos aquí, pero conviene marcarlos en el origen. Toca para verlos.
        </div>
      )}

      {/* Consumo pendiente de pagar en el período */}
      <div className={cn('text-sm rounded-xl px-3 py-2 mb-4 border',
        Math.abs(diferencia) < 0.01
          ? 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-slate-300'
          : diferencia > 0
            ? 'bg-amber-50/70 dark:bg-amber-900/20 border-amber-200/60 dark:border-amber-700/30 text-amber-700 dark:text-amber-400'
            : 'bg-emerald-50/70 dark:bg-emerald-900/20 border-emerald-200/60 dark:border-emerald-700/30 text-emerald-700 dark:text-emerald-400'
      )}>
        {diferencia > 0
          ? <>Consumiste <span className="font-bold">{fmt(diferencia)}</span> más de lo que pagaste en el período y queda pendiente para el próximo corte.</>
          : diferencia < 0
            ? <>Pagaste <span className="font-bold">{fmt(-diferencia)}</span> más de lo que consumiste y bajaste saldo de períodos anteriores.</>
            : <>Consumo y pago cuadran exactamente en el período.</>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Desglose por tarjeta */}
        <div>
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2">Por tarjeta</p>
          <div className="space-y-2">
            {metrics.porTarjeta.map(c => (
              <div key={c.name}
                onClick={() => onDrill?.(`${c.name} · consumo`, c.consumoTxs)}
                className="flex items-center justify-between gap-2 py-2 border-b border-slate-100/80 dark:border-slate-700/40 last:border-0 cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 rounded-lg px-1 -mx-1 transition-colors">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">{c.name}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {c.txCount} consumo{c.txCount !== 1 ? 's' : ''}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-indigo-700 dark:text-indigo-400 whitespace-nowrap">{fmt(c.consumo)}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    pagado {fmt(c.pagos)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Consumo y pago por mes */}
        <div>
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2">Consumo y pago por mes</p>
          {series.length > 0 ? (
            <div className="h-[180px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} barSize={14}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="month" style={{ fontSize: 10 }} />
                  <YAxis style={{ fontSize: 10 }} />
                  <Tooltip formatter={(v) => fmtMoney(v, currency)} />
                  <Legend iconSize={8} iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Consumo" fill="#1f7a45" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Pagos"   fill="#d08a00" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-400 py-6 text-center">Sin datos en el período</p>
          )}
        </div>
      </div>
    </Card>
  );
}

