import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

export function AchievementToast({ badge, onDismiss }) {
  // El temporizador depende solo de la insignia: si dependiera de onDismiss,
  // cada actualización de la pantalla lo reiniciaba y el aviso no se iba.
  const dismiss = useRef(onDismiss);
  useEffect(() => { dismiss.current = onDismiss; });
  const id = badge?.id ?? badge?.title;
  useEffect(() => {
    if (!id) return;
    const timer = setTimeout(() => dismiss.current(), 4000);
    return () => clearTimeout(timer);
  }, [id]);

  return (
    <AnimatePresence>
      {badge && (
        <motion.div
          initial={{ opacity: 0, y: 60, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 60, scale: 0.9 }}
          transition={{ type: 'spring', bounce: 0.4, duration: 0.5 }}
          className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] inset-x-4 md:bottom-6 md:left-auto md:right-6 md:w-80 z-[60]"
        >
          <div className="glass rounded-2xl p-3 flex items-center gap-3 shadow-lg">
            <div className="badge-pop text-2xl shrink-0">{badge.icon}</div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-slate-500">
                Logro conseguido
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{badge.title}</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{badge.desc}</p>
            </div>
            <button onClick={onDismiss} aria-label="Cerrar" className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-100 shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
