// src/seguridad/infrastructure/arbol-de-grupos.ts
// Reconstruye el árbol del Composite desde las tablas grupo, grupo_hijo y grupo_permiso.
// Las tablas de seguridad son chicas: se leen completas y el árbol se arma en memoria.
import { PrismaService } from '../../prisma/prisma.service';
import { Grupo } from '../domain/grupo';
import { Permiso } from '../domain/permiso';

export async function armarArbolDeGrupos(
  prisma: PrismaService,
): Promise<Map<string, Grupo>> {
  const filas = await prisma.grupo.findMany({
    include: {
      permisos: { include: { permiso: true } },
      hijos: { select: { hijoId: true } },
    },
  });
  const grupos = new Map(filas.map((f) => [f.id, new Grupo(f.id, f.nombre)]));
  for (const f of filas) {
    const grupo = grupos.get(f.id)!;
    for (const gp of f.permisos) {
      grupo.agregar(
        new Permiso(gp.permiso.id, gp.permiso.codigo, gp.permiso.nombre),
      );
    }
    for (const h of f.hijos) {
      const hijo = grupos.get(h.hijoId);
      if (hijo) grupo.agregar(hijo); // valida RN-33 también al leer
    }
  }
  return grupos;
}
