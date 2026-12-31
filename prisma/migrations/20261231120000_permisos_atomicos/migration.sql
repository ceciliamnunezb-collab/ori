-- Permisos atómicos: un permiso por acción del sistema.
-- Los permisos que agrupaban varias acciones (Gestionar clientes, Gestionar servicios,
-- Configurar agenda, Gestionar usuarios, Gestionar grupos, Ver auditoría) se reemplazan
-- por un permiso por acción. Cada grupo y cada usuario que tenía un permiso agrupado
-- recibe todos los atómicos que lo reemplazan: nadie pierde acceso con la migración.
-- Después se ajustan los tres grupos iniciales a lo definido por la profesional.

-- 1. Catálogo de permisos nuevos
INSERT INTO "permiso" ("id", "codigo", "nombre") VALUES
  ('b1000000-0000-4000-8000-000000000013', 'AGE_VER',                     'Ver configuración de la agenda'),
  ('b1000000-0000-4000-8000-000000000014', 'AGE_HORARIO',                 'Modificar horario de atención'),
  ('b1000000-0000-4000-8000-000000000015', 'AGE_SIMULTANEOS',             'Modificar turnos simultáneos'),
  ('b1000000-0000-4000-8000-000000000016', 'AGE_BLOQUEO_CREAR',           'Bloquear días u horarios'),
  ('b1000000-0000-4000-8000-000000000017', 'AGE_BLOQUEO_ELIMINAR',        'Quitar un bloqueo'),
  ('b1000000-0000-4000-8000-000000000018', 'NEG_MODIFICAR',               'Modificar datos del negocio'),
  ('b1000000-0000-4000-8000-000000000019', 'CLI_VER',                     'Ver clientes'),
  ('b1000000-0000-4000-8000-00000000001a', 'CLI_VER_FICHA',               'Ver ficha de la clienta'),
  ('b1000000-0000-4000-8000-00000000001b', 'CLI_CREAR',                   'Crear cliente'),
  ('b1000000-0000-4000-8000-00000000001c', 'CLI_MODIFICAR',               'Modificar cliente'),
  ('b1000000-0000-4000-8000-00000000001d', 'CLI_ELIMINAR',                'Eliminar cliente'),
  ('b1000000-0000-4000-8000-00000000001e', 'SRV_VER',                     'Ver servicios'),
  ('b1000000-0000-4000-8000-00000000001f', 'SRV_CREAR',                   'Crear servicio'),
  ('b1000000-0000-4000-8000-000000000020', 'SRV_MODIFICAR',               'Modificar servicio'),
  ('b1000000-0000-4000-8000-000000000021', 'SRV_ELIMINAR',                'Eliminar servicio'),
  ('b1000000-0000-4000-8000-000000000022', 'COB_VERIFICAR_TRANSFERENCIA', 'Confirmar transferencia recibida'),
  ('b1000000-0000-4000-8000-000000000023', 'REP_OCUPACION',               'Ver reporte de ocupación'),
  ('b1000000-0000-4000-8000-000000000024', 'REP_INGRESOS',                'Ver reporte de ingresos'),
  ('b1000000-0000-4000-8000-000000000025', 'REP_INACTIVOS',               'Ver reporte de clientes inactivos'),
  ('b1000000-0000-4000-8000-000000000026', 'AUD_INGRESOS',                'Ver ingresos al sistema'),
  ('b1000000-0000-4000-8000-000000000027', 'AUD_CAMBIOS',                 'Ver cambios en turnos y clientes'),
  ('b1000000-0000-4000-8000-000000000028', 'USR_VER',                     'Ver usuarios'),
  ('b1000000-0000-4000-8000-000000000029', 'USR_CREAR',                   'Crear usuario'),
  ('b1000000-0000-4000-8000-00000000002a', 'USR_MODIFICAR',               'Modificar datos de un usuario'),
  ('b1000000-0000-4000-8000-00000000002b', 'USR_ASIGNAR_GRUPOS',          'Asignar grupos a un usuario'),
  ('b1000000-0000-4000-8000-00000000002c', 'USR_RESETEAR_CLAVE',          'Enviar recuperación de clave'),
  ('b1000000-0000-4000-8000-00000000002d', 'USR_DESBLOQUEAR',             'Desbloquear usuario'),
  ('b1000000-0000-4000-8000-00000000002e', 'USR_BAJA',                    'Dar de baja un usuario'),
  ('b1000000-0000-4000-8000-00000000002f', 'USR_REACTIVAR',               'Reactivar un usuario'),
  ('b1000000-0000-4000-8000-000000000030', 'GRP_VER',                     'Ver grupos y permisos'),
  ('b1000000-0000-4000-8000-000000000031', 'GRP_CREAR',                   'Crear grupo'),
  ('b1000000-0000-4000-8000-000000000032', 'GRP_MODIFICAR',               'Modificar datos de un grupo'),
  ('b1000000-0000-4000-8000-000000000033', 'GRP_ASIGNAR_PERMISOS',        'Asignar permisos a un grupo'),
  ('b1000000-0000-4000-8000-000000000034', 'GRP_ASIGNAR_SUBGRUPOS',       'Incluir otros grupos'),
  ('b1000000-0000-4000-8000-000000000035', 'GRP_ELIMINAR',                'Eliminar grupo')
ON CONFLICT ("codigo") DO NOTHING;

-- 2. Equivalencias: qué permisos atómicos reemplazan a cada permiso anterior.
--    COB_REGISTRAR y COB_CONSULTAR siguen existiendo; se les suman las acciones
--    que antes cubrían (confirmar transferencia y el reporte de ingresos).
CREATE TEMP TABLE "equivalencia" ("anterior" text, "nuevo" text);
INSERT INTO "equivalencia" ("anterior", "nuevo") VALUES
  ('CLI_GESTIONAR', 'CLI_VER'), ('CLI_GESTIONAR', 'CLI_VER_FICHA'), ('CLI_GESTIONAR', 'CLI_CREAR'),
  ('CLI_GESTIONAR', 'CLI_MODIFICAR'), ('CLI_GESTIONAR', 'CLI_ELIMINAR'), ('CLI_GESTIONAR', 'REP_INACTIVOS'),
  ('SRV_GESTIONAR', 'SRV_VER'), ('SRV_GESTIONAR', 'SRV_CREAR'), ('SRV_GESTIONAR', 'SRV_MODIFICAR'),
  ('SRV_GESTIONAR', 'SRV_ELIMINAR'),
  ('AGE_CONFIGURAR', 'AGE_VER'), ('AGE_CONFIGURAR', 'AGE_HORARIO'), ('AGE_CONFIGURAR', 'AGE_SIMULTANEOS'),
  ('AGE_CONFIGURAR', 'AGE_BLOQUEO_CREAR'), ('AGE_CONFIGURAR', 'AGE_BLOQUEO_ELIMINAR'),
  ('AGE_CONFIGURAR', 'NEG_MODIFICAR'),
  ('SEG_USUARIOS', 'USR_VER'), ('SEG_USUARIOS', 'USR_CREAR'), ('SEG_USUARIOS', 'USR_MODIFICAR'),
  ('SEG_USUARIOS', 'USR_ASIGNAR_GRUPOS'), ('SEG_USUARIOS', 'USR_RESETEAR_CLAVE'),
  ('SEG_USUARIOS', 'USR_DESBLOQUEAR'), ('SEG_USUARIOS', 'USR_BAJA'), ('SEG_USUARIOS', 'USR_REACTIVAR'),
  ('SEG_GRUPOS', 'GRP_VER'), ('SEG_GRUPOS', 'GRP_CREAR'), ('SEG_GRUPOS', 'GRP_MODIFICAR'),
  ('SEG_GRUPOS', 'GRP_ASIGNAR_PERMISOS'), ('SEG_GRUPOS', 'GRP_ASIGNAR_SUBGRUPOS'), ('SEG_GRUPOS', 'GRP_ELIMINAR'),
  ('AUD_VER', 'AUD_INGRESOS'), ('AUD_VER', 'AUD_CAMBIOS'),
  ('COB_REGISTRAR', 'COB_VERIFICAR_TRANSFERENCIA'),
  ('COB_CONSULTAR', 'REP_INGRESOS');

-- 3. Cada grupo recibe los atómicos de los permisos que tenía
INSERT INTO "grupo_permiso" ("grupo_id", "permiso_id")
SELECT DISTINCT gp."grupo_id", pn."id"
FROM "grupo_permiso" gp
JOIN "permiso" pa ON pa."id" = gp."permiso_id"
JOIN "equivalencia" e ON e."anterior" = pa."codigo"
JOIN "permiso" pn ON pn."codigo" = e."nuevo"
ON CONFLICT DO NOTHING;

-- 4. Lo mismo para los permisos directos de los usuarios (si los hubiera)
INSERT INTO "usuario_permiso" ("usuario_id", "permiso_id")
SELECT DISTINCT up."usuario_id", pn."id"
FROM "usuario_permiso" up
JOIN "permiso" pa ON pa."id" = up."permiso_id"
JOIN "equivalencia" e ON e."anterior" = pa."codigo"
JOIN "permiso" pn ON pn."codigo" = e."nuevo"
ON CONFLICT DO NOTHING;

-- 5. Se borran los permisos agrupados (sus asignaciones se borran en cascada)
DELETE FROM "permiso"
WHERE "codigo" IN ('CLI_GESTIONAR', 'SRV_GESTIONAR', 'AGE_CONFIGURAR', 'SEG_USUARIOS', 'SEG_GRUPOS', 'AUD_VER');

-- 6. Ajuste de los grupos iniciales
--    Recepción ya no elimina clientes, ni ve la ficha ni el reporte de inactivos
DELETE FROM "grupo_permiso"
WHERE "grupo_id" = 'b2000000-0000-4000-8000-000000000001'
  AND "permiso_id" IN (SELECT "id" FROM "permiso" WHERE "codigo" IN ('CLI_ELIMINAR', 'CLI_VER_FICHA', 'REP_INACTIVOS'));

--    Profesional ve la ficha de la clienta
INSERT INTO "grupo_permiso" ("grupo_id", "permiso_id")
SELECT g."id", p."id" FROM "grupo" g, "permiso" p
WHERE g."id" = 'b2000000-0000-4000-8000-000000000002' AND p."codigo" = 'CLI_VER_FICHA'
ON CONFLICT DO NOTHING;

--    Administrador: eliminar clientes y los reportes de ocupación e inactivos
--    (la profesional decide después a qué otros grupos dárselos)
INSERT INTO "grupo_permiso" ("grupo_id", "permiso_id")
SELECT g."id", p."id" FROM "grupo" g, "permiso" p
WHERE g."id" = 'b2000000-0000-4000-8000-000000000003'
  AND p."codigo" IN ('CLI_ELIMINAR', 'REP_OCUPACION', 'REP_INACTIVOS')
ON CONFLICT DO NOTHING;

DROP TABLE "equivalencia";
