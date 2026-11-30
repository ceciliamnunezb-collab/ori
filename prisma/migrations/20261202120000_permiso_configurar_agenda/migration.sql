-- Permiso para configurar la agenda: turnos simultáneos, horario de atención
-- y fechas bloqueadas. Se asigna en forma directa al Administrador.
INSERT INTO "permiso" ("id", "codigo", "nombre") VALUES
  ('b1000000-0000-4000-8000-00000000000e', 'AGE_CONFIGURAR', 'Configurar agenda')
ON CONFLICT ("codigo") DO NOTHING;

INSERT INTO "grupo_permiso" ("grupo_id", "permiso_id")
SELECT 'b2000000-0000-4000-8000-000000000003'::uuid, "id" FROM "permiso"
WHERE "codigo" = 'AGE_CONFIGURAR'
ON CONFLICT DO NOTHING;
