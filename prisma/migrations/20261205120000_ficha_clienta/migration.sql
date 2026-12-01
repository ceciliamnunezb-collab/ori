-- Ficha de la clienta
--  1. Cumpleaños sin año: día y mes (para el saludo no hace falta la edad).
--     Se conservan el día y el mes de las fechas ya cargadas.
--  2. RN-22: detalle del servicio realizado en cada turno (fórmula,
--     productos, cambios). Queda en la auditoría del turno.

ALTER TABLE "cliente"
  ADD COLUMN "cumple_dia" SMALLINT,
  ADD COLUMN "cumple_mes" SMALLINT;

UPDATE "cliente"
SET "cumple_dia" = EXTRACT(DAY FROM "fecha_nacimiento"),
    "cumple_mes" = EXTRACT(MONTH FROM "fecha_nacimiento")
WHERE "fecha_nacimiento" IS NOT NULL;

ALTER TABLE "cliente" DROP COLUMN "fecha_nacimiento";

-- Día y mes van juntos, y forman una fecha posible (el 29/2 se acepta)
ALTER TABLE "cliente" ADD CONSTRAINT "cliente_cumple_chk" CHECK (
  ("cumple_dia" IS NULL AND "cumple_mes" IS NULL)
  OR ("cumple_mes" BETWEEN 1 AND 12
      AND "cumple_dia" BETWEEN 1 AND
        CASE WHEN "cumple_mes" = 2 THEN 29
             WHEN "cumple_mes" IN (4, 6, 9, 11) THEN 30
             ELSE 31 END)
);

ALTER TABLE "turno" ADD COLUMN "detalle_servicio" TEXT;
