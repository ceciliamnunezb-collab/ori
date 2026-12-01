-- ============================================================
--  Auditoría (Trabajo de Diploma)
--  1. Sesiones: cada intento de ingreso, exitoso o no, y su cierre.
--  2. Trazabilidad del turno: triggers que registran cada alta,
--     modificación y baja de turno, turno_servicio y cobro, con los
--     valores anteriores y nuevos y el usuario que hizo el cambio.
--  3. La tabla de auditoría no se puede modificar ni borrar.
--  4. Permiso AUD_VER, solo para el Administrador.
-- ============================================================

-- Quién hizo el último cambio (lo completa la aplicación en cada escritura)
ALTER TABLE "turno" ADD COLUMN "modificado_por_id" UUID;
ALTER TABLE "cobro" ADD COLUMN "registrado_por_id" UUID;

-- 1. Sesiones
CREATE TABLE "sesion" (
  "id"              UUID PRIMARY KEY,
  "usuario_id"      UUID REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "email_ingresado" TEXT NOT NULL,
  "resultado"       TEXT NOT NULL CHECK ("resultado" IN
                      ('EXITOSO', 'CLAVE_INCORRECTA', 'USUARIO_INEXISTENTE', 'BLOQUEADO', 'INACTIVO')),
  "inicio"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expira"          TIMESTAMP(3),
  "fin"             TIMESTAMP(3),
  "ip"              TEXT,
  "agente"          TEXT
);
CREATE INDEX "sesion_inicio_idx" ON "sesion" ("inicio");
CREATE INDEX "sesion_usuario_id_inicio_idx" ON "sesion" ("usuario_id", "inicio");

-- 2. Trazabilidad del turno
CREATE TABLE "auditoria_turno" (
  "id"                 BIGSERIAL PRIMARY KEY,
  "turno_id"           UUID NOT NULL,
  "entidad"            TEXT NOT NULL CHECK ("entidad" IN ('TURNO', 'SERVICIO', 'COBRO')),
  "operacion"          TEXT NOT NULL CHECK ("operacion" IN ('ALTA', 'MODIFICACION', 'BAJA')),
  "usuario_id"         UUID,
  "fecha"              TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "transaccion"        BIGINT NOT NULL DEFAULT txid_current(),
  "valores_anteriores" JSONB,
  "valores_nuevos"     JSONB,
  "campos"             TEXT[] NOT NULL DEFAULT '{}'
);
CREATE INDEX "auditoria_turno_turno_id_fecha_idx" ON "auditoria_turno" ("turno_id", "fecha");
CREATE INDEX "auditoria_turno_fecha_idx" ON "auditoria_turno" ("fecha");
CREATE INDEX "auditoria_turno_usuario_id_fecha_idx" ON "auditoria_turno" ("usuario_id", "fecha");

-- Función de los triggers: arma el registro de auditoría a partir de OLD/NEW.
-- En una modificación guarda solo los campos que cambiaron.
CREATE OR REPLACE FUNCTION ori_auditar_turno() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  -- campos técnicos que no se muestran como cambios
  ignorar   TEXT[] := ARRAY['modificado_por_id', 'registrado_por_id', 'creado_en'];
  anterior  JSONB;
  nuevo     JSONB;
  campos    TEXT[] := '{}';
  campo     TEXT;
  id_turno  UUID;
  usuario   UUID;
  entidad   TEXT;
  operacion TEXT;
BEGIN
  IF TG_OP <> 'INSERT' THEN anterior := to_jsonb(OLD); END IF;
  IF TG_OP <> 'DELETE' THEN nuevo := to_jsonb(NEW); END IF;

  entidad := CASE TG_TABLE_NAME
               WHEN 'turno' THEN 'TURNO'
               WHEN 'turno_servicio' THEN 'SERVICIO'
               ELSE 'COBRO' END;
  operacion := CASE TG_OP
                 WHEN 'INSERT' THEN 'ALTA'
                 WHEN 'UPDATE' THEN 'MODIFICACION'
                 ELSE 'BAJA' END;
  id_turno := (COALESCE(nuevo, anterior) ->> CASE WHEN TG_TABLE_NAME = 'turno' THEN 'id' ELSE 'turno_id' END)::UUID;

  -- Usuario: el que la aplicación dejó en la fila (se lee antes de recortar
  -- los campos); en los servicios, el del turno. En una baja, el que la
  -- aplicación indique en la variable de sesión ori.usuario_id.
  usuario := CASE
    WHEN TG_OP = 'DELETE' THEN NULLIF(current_setting('ori.usuario_id', true), '')::UUID
    WHEN TG_TABLE_NAME = 'turno' THEN (nuevo ->> 'modificado_por_id')::UUID
    WHEN TG_TABLE_NAME = 'cobro' THEN (nuevo ->> 'registrado_por_id')::UUID
    ELSE (SELECT t.modificado_por_id FROM turno t WHERE t.id = id_turno)
  END;

  IF TG_OP = 'UPDATE' THEN
    FOR campo IN SELECT jsonb_object_keys(nuevo) LOOP
      IF NOT campo = ANY (ignorar) AND (anterior -> campo) IS DISTINCT FROM (nuevo -> campo) THEN
        campos := campos || campo;
      END IF;
    END LOOP;
    IF cardinality(campos) = 0 THEN RETURN NULL; END IF; -- nada visible cambió
    SELECT jsonb_object_agg(k, anterior -> k), jsonb_object_agg(k, nuevo -> k)
      INTO anterior, nuevo
      FROM unnest(campos) AS k;
  ELSE
    anterior := anterior - ignorar;
    nuevo := nuevo - ignorar;
  END IF;

  INSERT INTO auditoria_turno (turno_id, entidad, operacion, usuario_id, valores_anteriores, valores_nuevos, campos)
  VALUES (id_turno, entidad, operacion, usuario, anterior, nuevo, campos);
  RETURN NULL;
END;
$$;

CREATE TRIGGER auditar_turno AFTER INSERT OR UPDATE OR DELETE ON "turno"
  FOR EACH ROW EXECUTE FUNCTION ori_auditar_turno();
CREATE TRIGGER auditar_turno_servicio AFTER INSERT OR UPDATE OR DELETE ON "turno_servicio"
  FOR EACH ROW EXECUTE FUNCTION ori_auditar_turno();
CREATE TRIGGER auditar_cobro AFTER INSERT OR UPDATE OR DELETE ON "cobro"
  FOR EACH ROW EXECUTE FUNCTION ori_auditar_turno();

-- 3. La auditoría solo se agrega: no se modifica ni se borra
CREATE OR REPLACE FUNCTION ori_auditoria_inmutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'La auditoría no se puede modificar ni borrar.';
END;
$$;

CREATE TRIGGER auditoria_inmutable BEFORE UPDATE OR DELETE ON "auditoria_turno"
  FOR EACH ROW EXECUTE FUNCTION ori_auditoria_inmutable();

-- 4. Permiso para ver la auditoría
INSERT INTO "permiso" ("id", "codigo", "nombre") VALUES
  ('b1000000-0000-4000-8000-000000000011', 'AUD_VER', 'Ver auditoría')
ON CONFLICT ("codigo") DO NOTHING;

INSERT INTO "grupo_permiso" ("grupo_id", "permiso_id")
SELECT 'b2000000-0000-4000-8000-000000000003'::uuid, "id" FROM "permiso" WHERE "codigo" = 'AUD_VER'
ON CONFLICT DO NOTHING;
