-- Módulo de seguridad (RF-10): usuarios, grupos y permisos (patrón Composite).
-- Las credenciales pasan de "profesional" a "usuario".

-- CreateTable
CREATE TABLE "usuario" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "intentos_fallidos" INTEGER NOT NULL DEFAULT 0,
    "bloqueado" BOOLEAN NOT NULL DEFAULT false,
    "profesional_id" UUID,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grupo" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,

    CONSTRAINT "grupo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permiso" (
    "id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,

    CONSTRAINT "permiso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grupo_permiso" (
    "grupo_id" UUID NOT NULL,
    "permiso_id" UUID NOT NULL,

    CONSTRAINT "grupo_permiso_pkey" PRIMARY KEY ("grupo_id","permiso_id")
);

-- CreateTable
CREATE TABLE "grupo_hijo" (
    "padre_id" UUID NOT NULL,
    "hijo_id" UUID NOT NULL,

    CONSTRAINT "grupo_hijo_pkey" PRIMARY KEY ("padre_id","hijo_id")
);

-- CreateTable
CREATE TABLE "usuario_grupo" (
    "usuario_id" UUID NOT NULL,
    "grupo_id" UUID NOT NULL,

    CONSTRAINT "usuario_grupo_pkey" PRIMARY KEY ("usuario_id","grupo_id")
);

-- CreateTable
CREATE TABLE "usuario_permiso" (
    "usuario_id" UUID NOT NULL,
    "permiso_id" UUID NOT NULL,

    CONSTRAINT "usuario_permiso_pkey" PRIMARY KEY ("usuario_id","permiso_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuario_email_key" ON "usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "grupo_nombre_key" ON "grupo"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "permiso_codigo_key" ON "permiso"("codigo");

-- AddForeignKey
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_profesional_id_fkey" FOREIGN KEY ("profesional_id") REFERENCES "profesional"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grupo_permiso" ADD CONSTRAINT "grupo_permiso_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grupo_permiso" ADD CONSTRAINT "grupo_permiso_permiso_id_fkey" FOREIGN KEY ("permiso_id") REFERENCES "permiso"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grupo_hijo" ADD CONSTRAINT "grupo_hijo_padre_id_fkey" FOREIGN KEY ("padre_id") REFERENCES "grupo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grupo_hijo" ADD CONSTRAINT "grupo_hijo_hijo_id_fkey" FOREIGN KEY ("hijo_id") REFERENCES "grupo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_grupo" ADD CONSTRAINT "usuario_grupo_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_grupo" ADD CONSTRAINT "usuario_grupo_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_permiso" ADD CONSTRAINT "usuario_permiso_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_permiso" ADD CONSTRAINT "usuario_permiso_permiso_id_fkey" FOREIGN KEY ("permiso_id") REFERENCES "permiso"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Migración de datos: cada profesional existente pasa a tener su usuario,
-- con el mismo email y el mismo hash de clave. Recién después se borran
-- las columnas de "profesional", para no perder credenciales.
INSERT INTO "usuario" ("id", "nombre", "email", "password_hash", "profesional_id")
SELECT gen_random_uuid(), "nombre", "email", "password_hash", "id"
FROM "profesional";

-- DropIndex
DROP INDEX "profesional_email_key";

-- AlterTable
ALTER TABLE "profesional" DROP COLUMN "email",
DROP COLUMN "password_hash";
