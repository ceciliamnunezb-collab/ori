-- ============================================================
--  Ori — Usuarios de demostración del módulo de seguridad
--  Se puede ejecutar varias veces. Requiere las migraciones de seguridad
--  y el profesional de prueba (datos-demo-iteracion2.sql).
--
--   ori-debi-2026@mailinator.com       clave: Ori2026!        grupo: Administrador
--   ori-recepcion-2026@mailinator.com  clave: Recepcion2026!  grupo: Recepción
--
--  Las claves se guardan con hash bcrypt (CA-11): estas son solo de demo.
--  Los mails son casillas públicas de Mailinator, para probar la recuperación
--  de clave por mail: se leen entrando a mailinator.com con el nombre de la casilla.
-- ============================================================

-- El usuario de prueba anterior (grupo Asistente) se reemplaza por el de Recepción
DELETE FROM "usuario" WHERE "email" = 'ori-asistente-2026@mailinator.com';

INSERT INTO "usuario" ("id", "nombre", "email", "password_hash", "profesional_id") VALUES
  ('c1000000-0000-4000-8000-000000000001', 'Débora Rinaldo', 'ori-debi-2026@mailinator.com',
   '$2b$10$lkUt/qpVYL5rIfOgJpFLWOFHMmTuBBkwXvYw/F/lwL56MryHVQ5xe', '11111111-1111-4111-8111-111111111111'),
  ('c1000000-0000-4000-8000-000000000002', 'Recepción de prueba', 'ori-recepcion-2026@mailinator.com',
   '$2b$10$DMbQ9MpdiGry5PT4evm1BuZSf82sm.lqI1R72FvH6f8u5dMMN9I5q', '11111111-1111-4111-8111-111111111111')
ON CONFLICT ("email") DO UPDATE SET
  "password_hash" = EXCLUDED."password_hash",
  "intentos_fallidos" = 0,
  "bloqueado" = false,
  "activo" = true;

-- Grupos: se limpian y se vuelven a asignar
DELETE FROM "usuario_grupo" WHERE "usuario_id" IN (SELECT "id" FROM "usuario" WHERE "email" IN ('ori-debi-2026@mailinator.com', 'ori-recepcion-2026@mailinator.com'));

INSERT INTO "usuario_grupo" ("usuario_id", "grupo_id")
SELECT u."id", g."id" FROM "usuario" u, "grupo" g
WHERE (u."email" = 'ori-debi-2026@mailinator.com' AND g."nombre" = 'Administrador')
   OR (u."email" = 'ori-recepcion-2026@mailinator.com' AND g."nombre" = 'Recepción');
