-- Permisos de los ABM de soporte:
--  CLI_GESTIONAR: alta, modificación y baja de clientes. Lo recibe Recepción
--                 (y por herencia Profesional y Administrador), porque al dar
--                 un turno puede hacer falta cargar una clienta nueva.
--  SRV_GESTIONAR: catálogo de servicios, con sus precios. Solo el Administrador.
INSERT INTO "permiso" ("id", "codigo", "nombre") VALUES
  ('b1000000-0000-4000-8000-00000000000f', 'CLI_GESTIONAR', 'Gestionar clientes'),
  ('b1000000-0000-4000-8000-000000000010', 'SRV_GESTIONAR', 'Gestionar servicios')
ON CONFLICT ("codigo") DO NOTHING;

INSERT INTO "grupo_permiso" ("grupo_id", "permiso_id")
SELECT 'b2000000-0000-4000-8000-000000000001'::uuid, "id" FROM "permiso" WHERE "codigo" = 'CLI_GESTIONAR'
ON CONFLICT DO NOTHING;

INSERT INTO "grupo_permiso" ("grupo_id", "permiso_id")
SELECT 'b2000000-0000-4000-8000-000000000003'::uuid, "id" FROM "permiso" WHERE "codigo" = 'SRV_GESTIONAR'
ON CONFLICT DO NOTHING;
