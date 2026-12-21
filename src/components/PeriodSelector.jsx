import { mesLocal } from '../lib/utils';

const selectCls = "h-11 min-w-0 w-full sm:w-auto px-3 rounded-xl text-[15px] font-medium bg-(--surface) border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200";

/**
 * Selector de período: presets (meses, últimos N, años completos, todo)
 * y un rango personalizado mes-a-mes.
 */
export function PeriodSelector({ periods, selection, onChange, resolved }) {
  const isCustom = selection?.id === 'custom';
  const maxMonth = mesLocal(new Date());

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={selection?.id || 'current-month'}
        onChange={(e) => {
          const id = e.target.value;
          if (id === 'custom') {
            onChange({ id: 'custom', start: resolved?.start || maxMonth, end: resolved?.end || maxMonth });
          } else {
            onChange({ id });
          }
        }}
        className={selectCls}
        aria-label="Seleccionar período"
      >
        {periods.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
        <option value="custom">Personalizado…</option>
      </select>

      {isCustom && (
        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <input
            type="month"
            max={maxMonth}
            value={selection.start || ''}
            onChange={(e) => onChange({ ...selection, start: e.target.value })}
            className={selectCls}
            aria-label="Mes inicial"
          />
          <span className="text-xs text-slate-400">—</span>
          <input
            type="month"
            max={maxMonth}
            value={selection.end || ''}
            onChange={(e) => onChange({ ...selection, end: e.target.value })}
            className={selectCls}
            aria-label="Mes final"
          />
        </div>
      )}

    </div>
  );
}
