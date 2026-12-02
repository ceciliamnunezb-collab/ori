-- Permiso para mover un turno a otro día u hora (reprogramar).
-- Lo recibe Recepción y, por el Composite, también Profesional y Administrador.
INSERT INTO "permiso" ("id", "codigo", "nombre") VALUES
  ('b1000000-0000-4000-8000-000000000012', 'TUR_REPROGRAMAR', 'Reprogramar turnos')
ON CONFLICT ("codigo") DO NOTHING;

INSERT INTO "grupo_permiso" ("grupo_id", "permiso_id")
SELECT 'b2000000-0000-4000-8000-000000000001'::uuid, "id" FROM "permiso"
WHERE "codigo" = 'TUR_REPROGRAMAR'
ON CONFLICT DO NOTHING;
