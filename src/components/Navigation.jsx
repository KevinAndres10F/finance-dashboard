import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Moon, Sun, LogOut, Lock, MoreHorizontal, X } from 'lucide-react';
import { cn } from '../lib/utils';

/**
 * Navegación según el ancho:
 *  · teléfono  → barra inferior con lo de todos los días y "Más"
 *  · tablet    → riel angosto a la izquierda, mismo reparto
 *  · escritorio→ menú completo
 */
export function Navigation(props) {
  const { groups, activeTab, onTabChange, onNewTransaction, moreOpen, onMoreToggle } = props;
  const daily = groups[0];
  const inMore = !daily.some(t => t.id === activeTab);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') onMoreToggle(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [moreOpen, onMoreToggle]);

  const go = (id) => { onMoreToggle(false); onTabChange(id); };
  const item = (tab) => (
    <Item key={tab.id} icon={tab.icon} label={tab.label} active={activeTab === tab.id} onClick={() => go(tab.id)} />
  );
  const more = <Item icon={MoreHorizontal} label="Más" active={inMore} expanded={moreOpen} onClick={() => onMoreToggle(!moreOpen)} />;
  const plus = onNewTransaction && (
    <button type="button" onClick={() => { onMoreToggle(false); onNewTransaction(); }} aria-label="Nuevo movimiento"
      className="w-[52px] h-[52px] shrink-0 rounded-full bg-brand dark:bg-brand-soft text-white dark:text-brand inline-flex items-center justify-center active:scale-95 transition-transform">
      <Plus className="w-6 h-6" strokeWidth={2.4} />
    </button>
  );

  return (
    <>
      {/* Teléfono */}
      <nav aria-label="Secciones"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-(--surface) border-t line px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className={cn('grid items-center', plus ? 'grid-cols-5' : 'grid-cols-4')}>
          {item(daily[0])}
          {item(daily[1])}
          {plus && <div className="flex justify-center">{plus}</div>}
          {item(daily[2])}
          {more}
        </div>
      </nav>

      {/* Tablet */}
      <nav aria-label="Secciones"
        className="hidden md:flex lg:hidden fixed left-0 inset-y-0 w-[92px] z-40 flex-col items-center gap-1.5 py-5 px-1.5 border-r line bg-(--ground)">
        {plus && <div className="mb-3">{plus}</div>}
        {daily.map(item)}
        {more}
      </nav>

      {/* Hoja "Más" en teléfono y tablet */}
      <AnimatePresence>
        {moreOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => onMoreToggle(false)} className="lg:hidden fixed inset-0 z-30 bg-slate-900/50" />
            <motion.div role="dialog" aria-label="Más secciones"
              initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={{ duration: 0.18 }}
              className="lg:hidden fixed z-[35] bg-(--surface) overflow-y-auto inset-x-0 bottom-[calc(4.25rem+max(0.5rem,env(safe-area-inset-bottom)))] rounded-t-2xl max-h-[75dvh] p-4 md:inset-x-auto md:left-[100px] md:bottom-auto md:top-5 md:w-80 md:rounded-2xl md:border md:line md:max-h-[calc(100dvh-2.5rem)]">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold px-2">Más</h2>
                <button type="button" onClick={() => onMoreToggle(false)} aria-label="Cerrar" className="w-11 h-11 inline-flex items-center justify-center rounded-xl text-slate-500"><X className="w-5 h-5" /></button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-1 gap-x-2">
                {groups.slice(1).flat().map(tab => <MenuRow key={tab.id} tab={tab} active={activeTab === tab.id} onClick={() => go(tab.id)} />)}
              </div>
              <div className="border-t line mt-3 pt-3"><Session {...props} onDone={() => onMoreToggle(false)} /></div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Escritorio */}
      <aside className="hidden lg:flex fixed left-0 inset-y-0 w-60 z-20 flex-col px-4 py-5">
        <p className="flex items-center gap-2.5 text-xl font-bold px-3 mb-4"><img src="/favicon.svg" alt="" className="w-8 h-8" />Finanzas</p>
        {onNewTransaction && (
          <button type="button" onClick={onNewTransaction}
            className="h-12 shrink-0 rounded-xl bg-brand dark:bg-brand-soft text-white dark:text-brand font-semibold hover:bg-indigo-600 dark:hover:bg-white transition-colors">
            Nuevo movimiento
          </button>
        )}
        <nav aria-label="Secciones" className="flex-1 overflow-y-auto min-h-0 mt-4 -mx-1 px-1">
          {groups.map((tabs, i) => (
            <div key={i} className={cn(i > 0 && 'border-t line mt-2 pt-2')}>
              {tabs.map(tab => <MenuRow key={tab.id} tab={tab} active={activeTab === tab.id} onClick={() => onTabChange(tab.id)} />)}
            </div>
          ))}
        </nav>
        <div className="border-t line pt-2 mt-2"><Session {...props} /></div>
      </aside>
    </>
  );
}

function Item({ icon: Icon, label, active, expanded, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-current={active ? 'page' : undefined} aria-expanded={expanded}
      className={cn('w-full min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-1 text-[11px] min-[375px]:text-xs transition-colors',
        active ? 'text-brand dark:text-emerald-400 font-bold md:bg-emerald-50 md:dark:bg-indigo-900' : 'text-slate-600 dark:text-slate-400')}>
      <Icon className="w-[22px] h-[22px]" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

function MenuRow({ tab, active, onClick }) {
  const Icon = tab.icon;
  return (
    <button type="button" onClick={onClick} aria-current={active ? 'page' : undefined}
      className={cn('w-full min-h-11 lg:min-h-10! px-3 rounded-xl flex items-center gap-3 text-left transition-colors',
        active ? 'bg-emerald-50 dark:bg-indigo-900 text-brand dark:text-emerald-400 font-bold' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800')}>
      <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
      <span className="truncate">{tab.label}</span>
    </button>
  );
}

function Session({ userEmail, darkMode, onToggleDarkMode, authEnabled, onLock, onLogout, onDone }) {
  const row = 'w-full min-h-11 lg:min-h-10! px-3 rounded-xl flex items-center gap-3 text-left text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors';
  return (
    <>
      <button type="button" className={row} onClick={onToggleDarkMode}>
        {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}{darkMode ? 'Modo claro' : 'Modo oscuro'}
      </button>
      {authEnabled && <button type="button" className={row} onClick={() => { onDone?.(); onLock(); }}><Lock className="w-[18px] h-[18px]" />Bloquear</button>}
      <button type="button" className={row} onClick={() => { onDone?.(); onLogout(); }}><LogOut className="w-[18px] h-[18px]" />Cerrar sesión</button>
      {userEmail && <p className="[@media(max-height:760px)]:lg:hidden px-3 pt-1 text-xs text-slate-500 truncate" title={userEmail}>{userEmail}</p>}
    </>
  );
}
