import { useState, useMemo } from 'react';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Amount } from './Dashboard';
import { Search, SlidersHorizontal, Download, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn, fechaLocal, fmtMoney, parseMotivos } from '../lib/utils';
import { UNCATEGORIZED, categoryLabel, dayLabel, txCounterparty, txTitle } from '../lib/labels';
import { isInternalMovement } from '../lib/cards';
import { moneyIn, moneyOut } from '../lib/pulse';
import { useCardNames } from '../hooks/useCardNames';
import { useSettings } from '../hooks/useSettings';
import { useTransactionMeta } from '../hooks/useTransactionMeta';
import { usePeriod } from '../hooks/usePeriod';
import { PeriodSelector } from './PeriodSelector';
import { addMonthsKey, monthsBetween } from '../lib/period';
import { TransactionEditModal } from './TransactionEditModal';

const selectCls = "h-11 px-3 rounded-xl text-sm bg-(--surface) border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200";
const PAGE = 60;

const needsCategory = (t, cardNames) => (t.Categoría || UNCATEGORIZED) === UNCATEGORIZED && !isInternalMovement(t, cardNames);

export function TransactionList({ transactions, categories, categoryNames = [], updateTransaction, deleteTransaction, reviewCount = 0, initialUncategorized = false }) {
  const { settings } = useSettings();
  const txMeta = useTransactionMeta();

  const { periods, selection, setSelection, period, periodTxs } = usePeriod(transactions);

  const [searchTerm,     setSearchTerm]     = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterType,     setFilterType]     = useState('all');
  const [filterTag,      setFilterTag]      = useState('all');
  const [filterReviewed,  setFilterReviewed]  = useState('all');
  const [filterRevision,  setFilterRevision]  = useState('all');
  const [onlyPending,     setOnlyPending]     = useState(initialUncategorized);
  const [showFilters,     setShowFilters]     = useState(false);
  const [shown,           setShown]           = useState(PAGE);
  const cardNames = useCardNames(transactions);
  const today = fechaLocal(new Date());
  const [editing,         setEditing]         = useState(null);

  const allCats = useMemo(() => {
    const fromTxs = transactions.map(t => t.Categoría).filter(Boolean);
    const merged = new Set([...categoryNames, ...fromTxs]);
    return [...merged].sort();
  }, [transactions, categoryNames]);

  const allTags = useMemo(() => {
    const set = new Set();
    transactions.forEach((t, i) => {
      const m = txMeta.get(t, i);
      m.tags?.forEach(tag => set.add(tag));
    });
    return [...set].sort();
  }, [transactions, txMeta]);

  // El período ya acota las transacciones; los índices se mantienen respecto
  // a la lista completa para que la metadata local (tags/notas) siga alineada.
  const indexed = useMemo(() => {
    const indexById = new Map(transactions.map((t, idx) => [t, idx]));
    return periodTxs.map(t => {
      const idx = indexById.get(t) ?? 0;
      return { t, idx, meta: txMeta.get(t, idx) };
    });
  }, [transactions, periodTxs, txMeta]);

  const filtered = useMemo(() => {
    return indexed
      .filter(({ t, meta }) => {
        if (searchTerm) {
          const s = searchTerm.toLowerCase();
          const inText = [t.Descripción, t.Comercio, t.Categoría, txTitle(t)].some(x => x?.toLowerCase().includes(s));
          const inNotes = meta.notes?.toLowerCase().includes(s);
          const inTags = meta.tags?.some(tag => tag.toLowerCase().includes(s));
          if (!inText && !inNotes && !inTags) return false;
        }
        if (onlyPending && !needsCategory(t, cardNames)) return false;
        if (filterCategory !== 'all' && t.Categoría !== filterCategory) return false;
        if (filterType !== 'all' && t.Tipo !== filterType) return false;
        if (filterTag !== 'all' && !meta.tags?.includes(filterTag)) return false;
        if (filterReviewed === 'yes' && !meta.reviewed) return false;
        if (filterReviewed === 'no'  &&  meta.reviewed) return false;
        if (filterRevision === 'yes' && !t.necesita_revision) return false;
        if (filterRevision === 'no'  &&  t.necesita_revision) return false;
        return true;
      })
      .sort((a, b) => (b.t.Fecha || '').localeCompare(a.t.Fecha || ''));
  }, [indexed, cardNames, searchTerm, onlyPending, filterCategory, filterType, filterTag, filterReviewed, filterRevision]);

  // Entró y salió de verdad: los traspasos y pagos de tarjeta no suman
  const periodSummary = useMemo(() => {
    let income = 0, expenses = 0;
    for (const { t } of filtered) {
      income += moneyIn(t, cardNames);
      expenses += moneyOut(t, cardNames);
    }
    return { income, expenses };
  }, [filtered, cardNames]);

  const pendingCount = useMemo(
    () => indexed.filter(({ t }) => needsCategory(t, cardNames)).length,
    [indexed, cardNames]
  );

  const days = useMemo(() => {
    const map = new Map();
    for (const item of filtered.slice(0, shown)) {
      if (!map.has(item.t.Fecha)) map.set(item.t.Fecha, []);
      map.get(item.t.Fecha).push(item);
    }
    return [...map.entries()].map(([date, items]) => ({
      date, items,
      spent: items.reduce((a, { t }) => a + moneyOut(t, cardNames), 0),
    }));
  }, [filtered, shown, cardNames]);

  // Desplaza el período completo hacia atrás/adelante (1 mes → mes anterior,
  // 3 meses → los 3 anteriores). Solo aplica a períodos acotados.
  const canNavigate = !!(period.start && period.end);
  const navigatePeriod = (dir) => {
    if (!canNavigate) return;
    const len = monthsBetween(period.start, period.end);
    setSelection({
      id: 'custom',
      start: addMonthsKey(period.start, dir * len),
      end: addMonthsKey(period.end, dir * len),
    });
  };

  const exportToCSV = () => {
    const headers = ['Fecha', 'Descripción', 'Categoría', 'Tipo', 'Cuenta', 'Monto', 'Tags', 'Notas', 'Revisada'];
    const rows = filtered.map(({ t, meta }) => [
      t.Fecha, t.Descripción, t.Categoría, t.Tipo, t.Cuenta, t.Monto,
      (meta.tags || []).join(';'), meta.notes || '', meta.reviewed ? 'sí' : 'no',
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const tag = period.start ? `${period.start}_${period.end}` : 'historico';
    link.download = `transacciones_${tag}.csv`;
    link.click();
  };

  const clearFilters = () => {
    setSearchTerm(''); setFilterCategory('all'); setFilterType('all');
    setFilterTag('all'); setFilterReviewed('all'); setFilterRevision('all'); setOnlyPending(false);
  };

  const activeFilters = [filterCategory, filterType, filterTag, filterReviewed].filter(v => v !== 'all').length;
  const hasSecondary = onlyPending || searchTerm || filterCategory !== 'all' || filterType !== 'all'
    || filterTag !== 'all' || filterReviewed !== 'all' || filterRevision !== 'all';
  const periodLabel = period.label;

  const navBtn = 'h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-(--surface) disabled:opacity-40';
  const chip = (on) => cn('h-11 px-4 rounded-full border text-[15px] font-semibold whitespace-nowrap transition-colors',
    on ? 'bg-brand border-brand text-white dark:bg-brand-soft dark:border-brand-soft dark:text-brand' : 'bg-(--surface) border-slate-300 dark:border-slate-700');

  return (
    <div className="space-y-5 max-w-4xl">
      <h1 className="text-[28px] md:text-3xl font-bold tracking-[-0.02em]">Movimientos</h1>

      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-slate-500" aria-hidden="true" />
            <Input type="search" aria-label="Buscar" placeholder="Buscar comercio, categoría o nota" value={searchTerm}
              onChange={e => { setSearchTerm(e.target.value); setShown(PAGE); }} className="h-12 pl-11 text-base" />
          </div>
          <div className="flex items-start gap-2">
            <button type="button" onClick={() => navigatePeriod(-1)} disabled={!canNavigate} aria-label="Período anterior" className={navBtn}><ChevronLeft className="w-5 h-5" /></button>
            <div className="flex-1 min-w-0"><PeriodSelector periods={periods} selection={selection} onChange={(v) => { setSelection(v); setShown(PAGE); }} resolved={period} /></div>
            <button type="button" onClick={() => navigatePeriod(1)} disabled={!canNavigate} aria-label="Período siguiente" className={navBtn}><ChevronRight className="w-5 h-5" /></button>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 py-0.5">
          <button type="button" aria-pressed={!onlyPending && filterRevision === 'all'} onClick={() => { setOnlyPending(false); setFilterRevision('all'); }} className={chip(!onlyPending && filterRevision === 'all')}>Todos</button>
          <button type="button" aria-pressed={onlyPending} onClick={() => setOnlyPending(v => !v)} className={chip(onlyPending)}>Sin clasificar{pendingCount > 0 && ` (${pendingCount})`}</button>
          {reviewCount > 0 && (
            <button type="button" aria-pressed={filterRevision === 'yes'} onClick={() => setFilterRevision(filterRevision === 'yes' ? 'all' : 'yes')} className={chip(filterRevision === 'yes')}>Por revisar ({reviewCount})</button>
          )}
          <button type="button" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)} aria-label="Filtros" className={cn(chip(activeFilters > 0), 'shrink-0 px-3 sm:px-4 inline-flex items-center gap-2 ml-auto')}>
            <SlidersHorizontal className="w-[18px] h-[18px]" aria-hidden="true" /><span className="hidden sm:inline">Filtros</span>{activeFilters > 0 && <span>{activeFilters}</span>}
          </button>
          <button type="button" onClick={exportToCSV} aria-label="Descargar CSV" className={cn(navBtn, 'hidden! sm:inline-flex!')}><Download className="w-[18px] h-[18px]" /></button>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:flex md:flex-wrap gap-2">
            <select aria-label="Tipo" value={filterType} onChange={e => setFilterType(e.target.value)} className={selectCls}>
              <option value="all">Entradas y salidas</option>
              <option value="Ingreso">Solo lo que entró</option>
              <option value="Gasto">Solo lo que salió</option>
            </select>
            <select aria-label="Categoría" value={filterCategory} onChange={e => setFilterCategory(e.target.value)} className={selectCls}>
              <option value="all">Todas las categorías</option>
              {allCats.map(c => <option key={c} value={c}>{categoryLabel(c)}</option>)}
            </select>
            {allTags.length > 0 && (
              <select aria-label="Etiqueta" value={filterTag} onChange={e => setFilterTag(e.target.value)} className={selectCls}>
                <option value="all">Todas las etiquetas</option>
                {allTags.map(t => <option key={t} value={t}>#{t}</option>)}
              </select>
            )}
            <select aria-label="Revisión" value={filterReviewed} onChange={e => setFilterReviewed(e.target.value)} className={selectCls}>
              <option value="all">Revisados o no</option>
              <option value="yes">Solo revisados</option>
              <option value="no">Sin revisar</option>
            </select>
            <Button variant="outline" onClick={exportToCSV} className="sm:hidden gap-2"><Download className="w-[18px] h-[18px]" aria-hidden="true" />Descargar CSV</Button>
          </div>
        )}
      </div>

      {filtered.length > 0 && (
        <dl className="grid grid-cols-2 gap-4 py-3.5 border-y border-slate-300 dark:border-slate-700">
          <div><dt className="text-sm text-slate-500">Entró</dt><dd className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{fmtMoney(periodSummary.income, settings.currency)}</dd></div>
          <div><dt className="text-sm text-slate-500">Salió</dt><dd className="text-xl font-bold">{fmtMoney(periodSummary.expenses, settings.currency)}</dd></div>
        </dl>
      )}

      {filtered.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="font-medium">
            {onlyPending && !searchTerm ? `Todo clasificado en ${periodLabel.toLowerCase()}` : hasSecondary ? 'Ningún movimiento coincide' : `Sin movimientos en ${periodLabel.toLowerCase()}`}
          </p>
          {hasSecondary && <Button variant="outline" onClick={clearFilters} className="mt-4">Quitar filtros</Button>}
        </Card>
      ) : days.map(d => (
        <section key={d.date} className="pt-1.5">
          <div className="flex items-baseline justify-between gap-3 mb-2 text-[15px]">
            <h2 className="font-bold">{dayLabel(d.date, today)}</h2>
            {d.spent > 0 && <span className="text-slate-500">{fmtMoney(d.spent, settings.currency)}</span>}
          </div>
          <Card className="p-0 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
            {d.items.map(({ t, idx, meta }) => (
              <TransactionItem key={t.id || idx} transaction={t} pending={needsCategory(t, cardNames)} meta={meta} currency={settings.currency} categories={allCats}
                onCategory={(c) => updateTransaction(t.id, { Categoría: c })}
                onClick={() => setEditing({ tx: t, idx })} />
            ))}
          </Card>
        </section>
      ))}

      {filtered.length > shown && (
        <Button variant="outline" onClick={() => setShown(n => n + PAGE)} className="w-full h-12">Ver más ({filtered.length - shown})</Button>
      )}

      {editing && (
        <TransactionEditModal
          tx={editing.tx} idx={editing.idx} meta={txMeta.get(editing.tx, editing.idx)} categories={categories || allCats}
          onClose={() => setEditing(null)}
          onSave={(patch) => { updateTransaction(editing.tx.id, patch); setEditing(null); }}
          onDelete={() => { deleteTransaction(editing.tx.id); setEditing(null); }}
          onMetaSet={txMeta.set}
          onTagAdd={txMeta.addTag}
          onTagRemove={txMeta.removeTag}
          onToggleReviewed={txMeta.toggleReviewed}
        />
      )}
    </div>
  );
}

function TransactionItem({ transaction: t, pending, meta, currency, categories, onCategory, onClick }) {
  const uncategorized = (t.Categoría || UNCATEGORIZED) === UNCATEGORIZED;
  const who = txCounterparty(t);
  const details = [
    !uncategorized && categoryLabel(t.Categoría),
    t.Cuenta,
    t.es_traspaso && 'no cuenta como gasto',
    meta.reviewed && 'revisado',
    meta.notes && 'con nota',
  ].filter(Boolean).join(', ');
  const flags = [...(t.necesita_revision ? parseMotivos(t.revision_motivo) : []), ...(meta.tags || []).map(x => `#${x}`)].slice(0, 3);

  return (
    <div className="px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors sm:flex sm:items-center sm:gap-4">
      <button type="button" onClick={onClick} aria-label={`Editar ${txTitle(t)}${who ? `, ${who.toLowerCase()}` : ''}, ${fmtMoney(Math.abs(t.Monto), currency)}`}
        className="w-full sm:flex-1 min-w-0 flex items-baseline justify-between gap-4 text-left sm:order-1">
        <span className="min-w-0">
          <span className="block font-medium truncate">{txTitle(t)}</span>
          {who && <span className="block text-sm text-slate-700 dark:text-slate-300 truncate">{who}</span>}
          <span className="block text-sm text-slate-500 truncate">{details}</span>
        </span>
        <Amount tx={t} currency={currency} className={cn('sm:hidden', t.es_traspaso && 'text-slate-500 dark:text-slate-400')} />
      </button>
      {flags.length > 0 && <p className="mt-1 sm:mt-0 sm:order-2 text-sm text-amber-800 dark:text-amber-300 sm:max-w-56 sm:truncate">{flags.join(', ')}</p>}
      {pending && (
        <select aria-label={`Categoría de ${txTitle(t)}`} value="" onChange={(e) => onCategory(e.target.value)}
          className="mt-2 sm:mt-0 sm:order-3 h-11 w-auto max-w-full px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-(--surface) text-[15px] font-medium">
          <option value="" disabled>Elegir categoría</option>
          {categories.filter(c => c !== UNCATEGORIZED).map(c => <option key={c} value={c}>{categoryLabel(c)}</option>)}
        </select>
      )}
      <Amount tx={t} currency={currency} className={cn('hidden sm:inline sm:order-4 sm:w-28 text-right', t.es_traspaso && 'text-slate-500 dark:text-slate-400')} />
    </div>
  );
}
