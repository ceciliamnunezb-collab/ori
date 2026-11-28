-- ============================================================
--  Ori — Usuarios de demostración del módulo de seguridad
--  Se puede ejecutar varias veces. Requiere las migraciones de seguridad
--  y el profesional de prueba (datos-demo-iteracion2.sql).
--
--   debi@ori.local       clave: Ori2026!        grupo: Administrador
--   asistente@ori.local  clave: Asistente2026!  grupo: Asistente
--
--  Las claves se guardan con hash bcrypt (CA-11): estas son solo de demo.
-- ============================================================

INSERT INTO "usuario" ("id", "nombre", "email", "password_hash", "profesional_id") VALUES
  ('c1000000-0000-4000-8000-000000000001', 'Débora Rinaldo', 'debi@ori.local',
   '$2b$10$lkUt/qpVYL5rIfOgJpFLWOFHMmTuBBkwXvYw/F/lwL56MryHVQ5xe', '11111111-1111-4111-8111-111111111111'),
  ('c1000000-0000-4000-8000-000000000002', 'Asistente de prueba', 'asistente@ori.local',
   '$2b$10$Lmi0nJoWznkka4VJQecwi.tILyLOlbeIbg06W.I0FLeo1AIPeRIMS', '11111111-1111-4111-8111-111111111111')
ON CONFLICT ("email") DO UPDATE SET
  "password_hash" = EXCLUDED."password_hash",
  "intentos_fallidos" = 0,
  "bloqueado" = false,
  "activo" = true;

-- Grupos: se limpian y se vuelven a asignar
DELETE FROM "usuario_grupo" WHERE "usuario_id" IN (SELECT "id" FROM "usuario" WHERE "email" IN ('debi@ori.local', 'asistente@ori.local'));

INSERT INTO "usuario_grupo" ("usuario_id", "grupo_id")
SELECT u."id", g."id" FROM "usuario" u, "grupo" g
WHERE (u."email" = 'debi@ori.local' AND g."nombre" = 'Administrador')
   OR (u."email" = 'asistente@ori.local' AND g."nombre" = 'Asistente');
