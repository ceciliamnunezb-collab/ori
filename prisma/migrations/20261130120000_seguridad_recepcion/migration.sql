-- Módulo de seguridad: ajuste de los grupos iniciales (decisión de producto del 30/11/2026).
--  1. El grupo "Asistente" pasa a llamarse "Recepción": el rol de quien maneja la agenda del local.
--  2. "Consultar cobros" (los totales del local) deja de ser del Profesional: queda solo para el Administrador.
--  3. "Registrar cobro" se asigna también en forma directa al Administrador, para que la dueña
--     lo conserve aunque se edite el grupo Profesional (los permisos sensibles no se heredan).
-- Se usan los ids fijos de la migración 20261128120100_seguridad_catalogo.

UPDATE "grupo" SET
  "nombre" = 'Recepción',
  "descripcion" = 'Agenda: crear, confirmar y rechazar turnos; notificaciones'
WHERE "id" = 'b2000000-0000-4000-8000-000000000001';

UPDATE "grupo" SET
  "descripcion" = 'Todo lo de Recepción, más cancelaciones, inasistencias y registro de cobros'
WHERE "id" = 'b2000000-0000-4000-8000-000000000002';

UPDATE "grupo" SET
  "descripcion" = 'Todo lo del Profesional, más la consulta de cobros y la seguridad del sistema'
WHERE "id" = 'b2000000-0000-4000-8000-000000000003';

-- 2. Consultar cobros sale del Profesional
DELETE FROM "grupo_permiso"
WHERE "grupo_id" = 'b2000000-0000-4000-8000-000000000002'
  AND "permiso_id" = (SELECT "id" FROM "permiso" WHERE "codigo" = 'COB_CONSULTAR');

-- 2 y 3. Los permisos de cobro quedan asignados en forma directa al Administrador
INSERT INTO "grupo_permiso" ("grupo_id", "permiso_id")
SELECT 'b2000000-0000-4000-8000-000000000003'::uuid, "id" FROM "permiso"
WHERE "codigo" IN ('COB_REGISTRAR', 'COB_CONSULTAR')
ON CONFLICT DO NOTHING;
