-- El negocio puede atender en más de un lugar (ej.: Rosario y, algunos
-- días, Funes). La dirección pasa de una columna a su propia tabla.
CREATE TABLE "direccion_negocio" (
    "id" UUID NOT NULL,
    "profesional_id" UUID NOT NULL,
    "direccion" TEXT NOT NULL,
    "aclaracion" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "direccion_negocio_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "direccion_negocio_profesional_id_orden_idx"
    ON "direccion_negocio"("profesional_id", "orden");

ALTER TABLE "direccion_negocio"
    ADD CONSTRAINT "direccion_negocio_profesional_id_fkey"
    FOREIGN KEY ("profesional_id") REFERENCES "profesional"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- La dirección que ya estaba cargada pasa a ser la primera
INSERT INTO "direccion_negocio" ("id", "profesional_id", "direccion", "orden")
SELECT gen_random_uuid(), "id", "direccion", 0
FROM "profesional"
WHERE "direccion" IS NOT NULL AND btrim("direccion") <> '';

ALTER TABLE "profesional" DROP COLUMN "direccion";
