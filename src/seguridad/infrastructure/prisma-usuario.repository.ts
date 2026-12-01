// src/seguridad/infrastructure/prisma-usuario.repository.ts
// Reconstruye el árbol del Composite desde las tablas grupo, grupo_hijo y grupo_permiso.
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { IUsuarioRepository } from '../domain/puertos/usuario-repository.port';
import { Usuario } from '../domain/usuario';
import type { Grupo } from '../domain/grupo';
import { Permiso } from '../domain/permiso';
import { armarArbolDeGrupos } from './arbol-de-grupos';

const INCLUIR_ASIGNACIONES = {
  grupos: { select: { grupoId: true } },
  permisos: { include: { permiso: true } },
} as const;

@Injectable()
export class PrismaUsuarioRepository implements IUsuarioRepository {
  constructor(private readonly prisma: PrismaService) {}

  async buscarPorEmail(email: string): Promise<Usuario | null> {
    const fila = await this.prisma.usuario.findUnique({
      where: { email },
      include: INCLUIR_ASIGNACIONES,
    });
    return fila ? this.aDominio(fila) : null;
  }

  async buscarPorId(id: string): Promise<Usuario | null> {
    const fila = await this.prisma.usuario.findUnique({
      where: { id },
      include: INCLUIR_ASIGNACIONES,
    });
    return fila ? this.aDominio(fila) : null;
  }

  async guardarEstadoAcceso(usuario: Usuario): Promise<void> {
    await this.prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        intentosFallidos: usuario.intentosFallidos,
        bloqueado: usuario.bloqueado,
      },
    });
  }

  // --- Traductores

  private async aDominio(fila: {
    id: string;
    nombre: string;
    comoLlamarte: string | null;
    email: string;
    passwordHash: string;
    activo: boolean;
    bloqueado: boolean;
    intentosFallidos: number;
    profesionalId: string | null;
    grupos: { grupoId: string }[];
    permisos: { permiso: { id: string; codigo: string; nombre: string } }[];
  }): Promise<Usuario> {
    const arbol = await armarArbolDeGrupos(this.prisma);
    const grupos = fila.grupos
      .map((g) => arbol.get(g.grupoId))
      .filter((g): g is Grupo => g !== undefined);
    const directos = fila.permisos.map(
      (p) => new Permiso(p.permiso.id, p.permiso.codigo, p.permiso.nombre),
    );
    return new Usuario(
      fila.id,
      fila.nombre,
      fila.email,
      fila.passwordHash,
      fila.activo,
      fila.bloqueado,
      fila.intentosFallidos,
      fila.profesionalId,
      grupos,
      directos,
      fila.comoLlamarte,
    );
  }
}
