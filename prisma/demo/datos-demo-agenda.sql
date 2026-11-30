-- ============================================================
--  Ori — Datos de demostración para la pantalla de Agenda
--  Se puede ejecutar varias veces. Requiere datos-demo-iteracion2.sql
--  (profesional de prueba, servicios y la clienta Valentina Ruiz).
--
--  - Horario de atención: lunes a sábado de 9 a 20 (sin esto, la regla
--    de disponibilidad rechaza cualquier turno nuevo).
--  - Dos clientas más, para buscarlas al dar un turno.
-- ============================================================

DELETE FROM "disponibilidad" WHERE "profesional_id" = '11111111-1111-4111-8111-111111111111';

INSERT INTO "disponibilidad" ("id", "profesional_id", "dia_semana", "hora_inicio", "hora_fin")
SELECT gen_random_uuid(), '11111111-1111-4111-8111-111111111111', dia, '09:00', '20:00'
FROM generate_series(1, 6) AS dia;

INSERT INTO "cliente" ("id", "nombre", "telefono") VALUES
  ('22222222-2222-4222-8222-222222222223', 'Martina Funes', '+5493415559988'),
  ('22222222-2222-4222-8222-222222222224', 'Aitana Gómez',  '+5493415551234')
ON CONFLICT ("telefono") DO NOTHING;
