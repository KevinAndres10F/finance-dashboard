import { useRef, useState } from 'react';
import { Pencil, Check } from 'lucide-react';
import { cn, fmtMoney } from '../lib/utils';
import { dayLabel } from '../lib/labels';

/**
 * El panel del mes: cuánto queda, cuánto se puede gastar al día y en qué días
 * se fue. Las barras se recorren con el dedo, el cursor o las flechas.
 */
export function MonthPulse({ pulse: p, limit, onLimit, currency, lastUpdated, onDrill }) {
  const [draft, setDraft] = useState(null);
  const [picked, setPicked] = useState(null);
  const chart = useRef(null);

  const fmt = (n, decimals = 0) => fmtMoney(n, currency, { decimals });
  const monthName = new Date(`${p.month}-15T12:00:00`).toLocaleDateString('es', { month: 'long' });
  const ymd = (day) => `${p.month}-${String(day).padStart(2, '0')}`;
  const todayYmd = ymd(p.today);
  const max = Math.max(1, ...p.byDay.map(d => d.amount));
  const day = p.byDay[(picked ?? p.today) - 1];
  const isToday = day.day === p.today;
  const dayText = isToday ? `Hoy llevas ${fmt(day.amount)}` : `${dayLabel(ymd(day.day), todayYmd).replace(/ de \p{L}+$/u, '')}: ${fmt(day.amount)}`;

  const pickAt = (e) => {
    const box = chart.current.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * p.days) + 1;
    setPicked(Math.min(p.today, Math.max(1, i)));
  };
  const onKeyDown = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    setPicked(Math.min(p.today, Math.max(1, day.day + step)));
  };
  const saveLimit = (e) => {
    e.preventDefault();
    const n = Number(draft);
    if (n > 0) onLimit(n);
    setDraft(null);
  };

  return (
    <section aria-label="Tu mes"
      className="on-panel bg-(--panel) text-white -mx-4 -mt-4 px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-5 sm:-mx-6 sm:px-6 md:mx-0 md:mt-0 md:p-7 md:rounded-2xl xl:p-8 xl:grid xl:grid-cols-[minmax(15rem,1fr)_minmax(0,2.4fr)] xl:gap-x-12 xl:items-end">
      <div className="md:flex md:items-end md:justify-between md:gap-6 xl:block">
        <div>
          <h1 className="text-base md:text-[17px] font-medium text-brand-soft">
            {p.over ? `Te pasaste en ${monthName}` : `Te queda en ${monthName}`}
          </h1>
          <p className="text-[clamp(3.25rem,17vw,4.5rem)] xl:text-[5rem] leading-none font-bold tracking-[-0.03em] mt-1.5">{fmt(Math.abs(p.left))}</p>
          {p.over && <p className="inline-block mt-3 px-2.5 py-1 rounded-lg bg-gold text-note-ink text-sm font-semibold">Por encima de tu límite</p>}
        </div>
        <div className="mt-3 md:mt-0 md:text-right xl:text-left xl:mt-4">
          {!p.over && <p className="text-[17px] xl:text-lg">{fmt(p.perDay)} al día hasta el {p.days}</p>}
          <p className="text-sm text-brand-soft mt-1">
            Al día, {lastUpdated.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
      </div>

      <div className="mt-6 xl:mt-0">
        <div ref={chart} role="slider" tabIndex={0} aria-label="Gasto por día"
          aria-valuemin={1} aria-valuemax={p.today} aria-valuenow={day.day} aria-valuetext={dayText}
          onKeyDown={onKeyDown}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pickAt(e); }}
          onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) pickAt(e); }}
          onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPicked(null); }}
          className="flex items-stretch h-24 md:h-32 xl:h-36 cursor-pointer select-none rounded" style={{ touchAction: 'pan-y' }}>
          {p.byDay.map(d => (
            <div key={d.day} className="flex-1 min-w-0 flex items-end px-[1.5px] md:px-0.5">
              <div className={cn('w-full rounded-[3px] md:rounded transition-colors',
                d.day === day.day ? 'bg-gold' : d.day > p.today || d.amount <= 0 ? 'bg-brand-line' : 'bg-white')}
                style={{ height: `max(4px, ${(Math.max(0, d.amount) / max) * 100}%)` }} />
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 text-sm text-brand-soft mt-1">
          <span>1</span>
          <button type="button" disabled={!day.txs.length} onClick={() => onDrill(dayLabel(ymd(day.day), todayYmd), day.txs)}
            className={cn('min-h-11 px-2 font-semibold text-gold', day.txs.length > 0 && 'underline underline-offset-4 decoration-gold/50 hover:decoration-gold')}>
            {dayText}
          </button>
          <span>{p.days}</span>
        </div>
      </div>

      <div className="grid grid-cols-3 items-start gap-3 mt-3 pt-3 border-t border-brand-line xl:col-span-2 xl:mt-6">
        <button type="button" onClick={() => onDrill(`Gasto de ${monthName}`, p.txs, 'Sin terreno, traspasos ni pagos de tarjeta')} className="text-left">
          <span className="block text-[13px] text-brand-soft">Gastado</span>
          <span className="block mt-0.5 text-[17px] font-semibold underline underline-offset-4 decoration-brand-line">{fmt(p.spent)}</span>
        </button>
        <div>
            {draft === null ? (
              <button type="button" onClick={() => setDraft(String(limit))} aria-label={`Cambiar límite, ahora ${fmt(limit)}`} className="w-full text-left">
                <span className="block text-[13px] text-brand-soft">Límite</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-[17px] font-semibold">{fmt(limit)} <Pencil className="w-3.5 h-3.5 text-brand-soft" aria-hidden="true" /></span>
              </button>
            ) : (
              <form onSubmit={saveLimit} className="flex gap-1.5">
                <input type="number" inputMode="decimal" min="1" step="1" autoFocus value={draft} onChange={e => setDraft(e.target.value)} aria-label="Límite de gasto del mes"
                  className="w-full max-w-24 h-11 rounded-lg px-2 text-base bg-white text-slate-900" />
                <button type="submit" aria-label="Guardar límite" className="h-11 w-11 shrink-0 rounded-lg inline-flex items-center justify-center bg-gold text-note-ink"><Check className="w-5 h-5" /></button>
              </form>
            )}
        </div>
        <div className="self-start">
          <span className="block text-[13px] text-brand-soft">Terreno</span>
          <span className={cn('block mt-0.5 text-[17px] font-semibold', p.land === 0 && 'text-gold')}>{p.land > 0 ? 'Pagado' : 'Pendiente'}</span>
        </div>
      </div>
    </section>
  );
}
