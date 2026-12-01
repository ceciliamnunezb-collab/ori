-- Cómo quiere cada usuario que la app lo salude (ej.: "Debi"). Lo elige
-- cada uno en Mi cuenta; si queda vacío, se usa el primer nombre.
ALTER TABLE "usuario" ADD COLUMN "como_llamarte" TEXT;
