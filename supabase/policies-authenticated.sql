-- ============================================================
-- RLS — solo el dueño
-- Aplicado el 2026-12-21 (migraciones finanzas_personales_solo_propietario
-- y finanzas_personales_corregir_conteos).
--
-- La base la comparten otras apps con decenas de usuarios. "TO authenticated
-- USING (true)" dejaba que cualquiera de ellos leyera y editara estas tablas,
-- por eso cada política comprueba además auth.uid().
--
-- No hay políticas de DELETE: el borrado es lógico (activo = false).
-- El pipeline de Apps Script escribe con service_role, que no pasa por RLS.
--
-- Antes de ejecutarlo en otra base, reemplaza <UID_1> y <UID_2> por los ids
-- de auth.users del dueño.
-- ============================================================
do $$
declare
  t text;
  p record;
  dueno text := $c$(select auth.uid()) in ('<UID_1>'::uuid, '<UID_2>'::uuid)$c$;
begin
  for p in select policyname, tablename from pg_policies
            where schemaname = 'public' and tablename like 'finanzas_personales_%' loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;

  foreach t in array array['transacciones','cuentas','categorias','reglas_categoria','presupuestos',
                           'objetivos','deudas','suscripciones','ajustes','tx_meta','gamificacion'] loop
    execute format('alter table public.finanzas_personales_%s enable row level security', t);
    execute format('create policy fp_dueno_select on public.finanzas_personales_%s for select to authenticated using (%s)', t, dueno);
    execute format('create policy fp_dueno_insert on public.finanzas_personales_%s for insert to authenticated with check (%s)', t, dueno);
    execute format('create policy fp_dueno_update on public.finanzas_personales_%s for update to authenticated using (%s) with check (%s)', t, dueno, dueno);
  end loop;

  foreach t in array array['ejecuciones','email_log'] loop
    execute format('alter table public.finanzas_personales_%s enable row level security', t);
    execute format('create policy fp_dueno_select on public.finanzas_personales_%s for select to authenticated using (%s)', t, dueno);
  end loop;
end $$;

-- Cambios en vivo para la web. Realtime respeta las políticas de arriba.
alter publication supabase_realtime add table public.finanzas_personales_transacciones;
