-- ============================================================
--  Ori — Datos de demostración para el reporte de ingresos
--  Se puede ejecutar varias veces: borra y vuelve a crear sus propios
--  turnos (los ids empiezan con e1000000). Requiere datos-demo-iteracion2.sql
--  (profesional y servicios). Reparte los turnos entre las primeras tres
--  clientas cargadas, sean cuales sean.
--
--  Crea 36 turnos completados y cobrados entre septiembre y noviembre de
--  2026, con distintos servicios, clientas y medios de pago.
-- ============================================================

DELETE FROM "cobro"          WHERE "turno_id"::text LIKE 'e1000000%';
DELETE FROM "turno_servicio" WHERE "turno_id"::text LIKE 'e1000000%';
DELETE FROM "turno"          WHERE "id"::text LIKE 'e1000000%';

WITH clientas AS (
  SELECT array_agg("id" ORDER BY "nombre") AS ids
  FROM (SELECT "id", "nombre" FROM "cliente" ORDER BY "nombre" LIMIT 3) AS primeras
),
base AS (
  SELECT
    n,
    -- un turno cada 2 o 3 días, entre las 10 y las 17 h de Argentina
    -- (la base guarda UTC: se suman 3 horas)
    (TIMESTAMP '2026-09-01 00:00:00' + ((n * 5) / 2) * INTERVAL '1 day'
       + (10 + n % 8 + 3) * INTERVAL '1 hour') AS cuando,
    -- las clientas se van turnando
    clientas.ids[1 + n % array_length(clientas.ids, 1)] AS cliente,
    (ARRAY['d1000000-0000-4000-8000-000000000001',   -- Corte
           'd1000000-0000-4000-8000-000000000003',   -- Coloración
           'd1000000-0000-4000-8000-000000000002'])[1 + (n * 7) % 3]::uuid AS servicio,
    CASE WHEN n % 3 = 0 THEN 'TRANSFERENCIA' ELSE 'EFECTIVO' END AS medio
  FROM generate_series(0, 35) AS n, clientas
),
turnos AS (
  INSERT INTO "turno" ("id", "profesional_id", "cliente_id", "fecha_hora", "duracion_min", "estado")
  SELECT ('e1000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
         '11111111-1111-4111-8111-111111111111', cliente, cuando,
         s."duracion_min", 'COMPLETADO'
  FROM base JOIN "servicio" s ON s."id" = base.servicio
  RETURNING "id"
),
detalle AS (
  INSERT INTO "turno_servicio" ("id", "turno_id", "servicio_id", "duracion_aplicada_min", "precio_aplicado")
  SELECT gen_random_uuid(), ('e1000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
         s."id", s."duracion_min", COALESCE(s."precio", 8000)
  FROM base JOIN "servicio" s ON s."id" = base.servicio
  RETURNING 1
)
INSERT INTO "cobro" ("id", "turno_id", "fecha_hora", "importe_sugerido", "importe", "medio_pago", "transferencia_verificada")
SELECT gen_random_uuid(), ('e1000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       cuando + INTERVAL '1 hour', COALESCE(s."precio", 8000), COALESCE(s."precio", 8000),
       medio::"MedioPago", medio = 'TRANSFERENCIA'
FROM base JOIN "servicio" s ON s."id" = base.servicio;
