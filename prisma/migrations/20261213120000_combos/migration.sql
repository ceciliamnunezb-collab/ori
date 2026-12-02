-- Combos de servicios (patrón Composite): un combo es un servicio más, con
-- precio y duración propios, que incluye otros servicios. Puede tener una
-- vigencia (por ejemplo, el combo de diciembre).
ALTER TABLE "servicio"
  ADD COLUMN "es_combo" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "vigente_desde" DATE,
  ADD COLUMN "vigente_hasta" DATE;

ALTER TABLE "servicio"
  ADD CONSTRAINT "servicio_vigencia_ordenada" CHECK ("vigente_desde" IS NULL OR "vigente_hasta" IS NULL OR "vigente_desde" <= "vigente_hasta");

CREATE TABLE "combo_servicio" (
  "combo_id"    UUID    NOT NULL,
  "servicio_id" UUID    NOT NULL,
  "orden"       INTEGER NOT NULL,
  CONSTRAINT "combo_servicio_pkey" PRIMARY KEY ("combo_id", "servicio_id"),
  CONSTRAINT "combo_servicio_no_se_incluye_a_si_mismo" CHECK ("combo_id" <> "servicio_id")
);

CREATE INDEX "combo_servicio_servicio_id_idx" ON "combo_servicio"("servicio_id");

ALTER TABLE "combo_servicio"
  ADD CONSTRAINT "combo_servicio_combo_id_fkey" FOREIGN KEY ("combo_id") REFERENCES "servicio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "combo_servicio"
  ADD CONSTRAINT "combo_servicio_servicio_id_fkey" FOREIGN KEY ("servicio_id") REFERENCES "servicio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
