-- ============================================================
--  Auditoría de clientes
--  Trazabilidad de los datos personales de cada clienta (Ley 25.326):
--  cada alta, modificación y baja, con los valores anteriores y nuevos
--  y el usuario que la hizo. Igual que la del turno, no se puede
--  modificar ni borrar, y se conserva aunque la clienta se elimine.
-- ============================================================

ALTER TABLE "cliente" ADD COLUMN "modificado_por_id" UUID;

CREATE TABLE "auditoria_cliente" (
  "id"                 BIGSERIAL PRIMARY KEY,
  "cliente_id"         UUID NOT NULL, -- sin FK: sobrevive a la baja
  "operacion"          TEXT NOT NULL CHECK ("operacion" IN ('ALTA', 'MODIFICACION', 'BAJA')),
  "usuario_id"         UUID,
  "fecha"              TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "valores_anteriores" JSONB,
  "valores_nuevos"     JSONB,
  "campos"             TEXT[] NOT NULL DEFAULT '{}'
);
CREATE INDEX "auditoria_cliente_cliente_id_fecha_idx" ON "auditoria_cliente" ("cliente_id", "fecha");
CREATE INDEX "auditoria_cliente_fecha_idx" ON "auditoria_cliente" ("fecha");
CREATE INDEX "auditoria_cliente_usuario_id_fecha_idx" ON "auditoria_cliente" ("usuario_id", "fecha");

CREATE OR REPLACE FUNCTION ori_auditar_cliente() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  ignorar  TEXT[] := ARRAY['modificado_por_id'];
  anterior JSONB;
  nuevo    JSONB;
  campos   TEXT[] := '{}';
  campo    TEXT;
  usuario  UUID;
  id_cliente UUID;
BEGIN
  IF TG_OP <> 'INSERT' THEN anterior := to_jsonb(OLD); END IF;
  IF TG_OP <> 'DELETE' THEN nuevo := to_jsonb(NEW); END IF;
  -- El id se toma antes de recortar los valores a los campos que cambiaron
  id_cliente := (COALESCE(nuevo, anterior) ->> 'id')::UUID;

  -- Quién: el que la aplicación dejó en la fila; en una baja, el que
  -- indique en la variable de sesión ori.usuario_id.
  usuario := CASE
    WHEN TG_OP = 'DELETE' THEN NULLIF(current_setting('ori.usuario_id', true), '')::UUID
    ELSE (nuevo ->> 'modificado_por_id')::UUID
  END;

  IF TG_OP = 'UPDATE' THEN
    FOR campo IN SELECT jsonb_object_keys(nuevo) LOOP
      IF NOT campo = ANY (ignorar) AND (anterior -> campo) IS DISTINCT FROM (nuevo -> campo) THEN
        campos := campos || campo;
      END IF;
    END LOOP;
    IF cardinality(campos) = 0 THEN RETURN NULL; END IF;
    SELECT jsonb_object_agg(k, anterior -> k), jsonb_object_agg(k, nuevo -> k)
      INTO anterior, nuevo
      FROM unnest(campos) AS k;
  ELSE
    anterior := anterior - ignorar;
    nuevo := nuevo - ignorar;
  END IF;

  INSERT INTO auditoria_cliente (cliente_id, operacion, usuario_id, valores_anteriores, valores_nuevos, campos)
  VALUES (
    id_cliente,
    CASE TG_OP WHEN 'INSERT' THEN 'ALTA' WHEN 'UPDATE' THEN 'MODIFICACION' ELSE 'BAJA' END,
    usuario, anterior, nuevo, campos
  );
  RETURN NULL;
END;
$$;

CREATE TRIGGER auditar_cliente AFTER INSERT OR UPDATE OR DELETE ON "cliente"
  FOR EACH ROW EXECUTE FUNCTION ori_auditar_cliente();

-- Inmutable, como la auditoría del turno
CREATE TRIGGER auditoria_cliente_inmutable BEFORE UPDATE OR DELETE ON "auditoria_cliente"
  FOR EACH ROW EXECUTE FUNCTION ori_auditoria_inmutable();
