-- Datos del negocio: se muestran al pie de cada pantalla (contacto,
-- dirección, horario y redes). Los carga el Administrador.
ALTER TABLE "profesional"
  ADD COLUMN "nombre_negocio" TEXT,
  ADD COLUMN "direccion"      TEXT,
  ADD COLUMN "telefono"       TEXT, -- normalizado (RN-17)
  ADD COLUMN "email"          TEXT,
  ADD COLUMN "instagram"      TEXT; -- usuario, sin @
