-- Módulo de seguridad: restricciones de integridad y datos de catálogo.

-- RN-33: un grupo no puede contenerse a sí mismo (el ciclo indirecto lo controla el dominio)
ALTER TABLE "grupo_hijo"
  ADD CONSTRAINT "grupo_hijo_sin_autorreferencia" CHECK ("padre_id" <> "hijo_id");

-- RN-32: los intentos fallidos nunca son negativos
ALTER TABLE "usuario"
  ADD CONSTRAINT "usuario_intentos_no_negativos" CHECK ("intentos_fallidos" >= 0);

-- Catálogo de permisos: una fila por acción protegida del sistema.
INSERT INTO "permiso" ("id", "codigo", "nombre") VALUES
  ('b1000000-0000-4000-8000-000000000001', 'TUR_CREAR',        'Crear turno'),
  ('b1000000-0000-4000-8000-000000000002', 'TUR_CONFIRMAR',    'Confirmar turno'),
  ('b1000000-0000-4000-8000-000000000003', 'TUR_RECHAZAR',     'Rechazar solicitud de turno'),
  ('b1000000-0000-4000-8000-000000000004', 'TUR_CANCELAR',     'Cancelar turno'),
  ('b1000000-0000-4000-8000-000000000005', 'TUR_INASISTENCIA', 'Registrar inasistencia'),
  ('b1000000-0000-4000-8000-000000000006', 'COB_REGISTRAR',    'Registrar cobro'),
  ('b1000000-0000-4000-8000-000000000007', 'COB_CONSULTAR',    'Consultar cobros'),
  ('b1000000-0000-4000-8000-000000000008', 'NOT_VER',          'Ver panel de notificaciones'),
  ('b1000000-0000-4000-8000-000000000009', 'NOT_GENERAR',      'Generar recordatorios'),
  ('b1000000-0000-4000-8000-00000000000a', 'NOT_ENVIAR',       'Enviar notificación'),
  ('b1000000-0000-4000-8000-00000000000b', 'SEG_USUARIOS',     'Gestionar usuarios'),
  ('b1000000-0000-4000-8000-00000000000c', 'SEG_GRUPOS',       'Gestionar grupos y permisos');

-- Grupos iniciales
INSERT INTO "grupo" ("id", "nombre", "descripcion") VALUES
  ('b2000000-0000-4000-8000-000000000001', 'Asistente',     'Agenda: crear, confirmar y rechazar turnos; notificaciones'),
  ('b2000000-0000-4000-8000-000000000002', 'Profesional',   'Todo lo del Asistente, más cancelaciones, inasistencias y cobros'),
  ('b2000000-0000-4000-8000-000000000003', 'Administrador', 'Todo lo del Profesional, más la seguridad del sistema');

-- Composite: Profesional contiene a Asistente, y Administrador contiene a Profesional
INSERT INTO "grupo_hijo" ("padre_id", "hijo_id") VALUES
  ('b2000000-0000-4000-8000-000000000002', 'b2000000-0000-4000-8000-000000000001'),
  ('b2000000-0000-4000-8000-000000000003', 'b2000000-0000-4000-8000-000000000002');

-- Permisos propios de cada grupo (los heredados llegan por grupo_hijo)
INSERT INTO "grupo_permiso" ("grupo_id", "permiso_id")
SELECT 'b2000000-0000-4000-8000-000000000001'::uuid, "id" FROM "permiso"
WHERE "codigo" IN ('TUR_CREAR', 'TUR_CONFIRMAR', 'TUR_RECHAZAR', 'NOT_VER', 'NOT_ENVIAR');

INSERT INTO "grupo_permiso" ("grupo_id", "permiso_id")
SELECT 'b2000000-0000-4000-8000-000000000002'::uuid, "id" FROM "permiso"
WHERE "codigo" IN ('TUR_CANCELAR', 'TUR_INASISTENCIA', 'COB_REGISTRAR', 'COB_CONSULTAR', 'NOT_GENERAR');

INSERT INTO "grupo_permiso" ("grupo_id", "permiso_id")
SELECT 'b2000000-0000-4000-8000-000000000003'::uuid, "id" FROM "permiso"
WHERE "codigo" IN ('SEG_USUARIOS', 'SEG_GRUPOS');

-- Los usuarios creados desde los profesionales existentes quedan como Administrador
INSERT INTO "usuario_grupo" ("usuario_id", "grupo_id")
SELECT "id", 'b2000000-0000-4000-8000-000000000003'::uuid FROM "usuario";
