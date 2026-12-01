// src/seguridad/infrastructure/prisma-administracion-seguridad.repository.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  GrupoVista,
  IAdministracionSeguridadRepository,
  NuevoUsuario,
  PermisoVista,
  UsuarioVista,
} from '../domain/puertos/administracion-seguridad.port';
import type { Grupo } from '../domain/grupo';
import { armarArbolDeGrupos } from './arbol-de-grupos';

@Injectable()
export class PrismaAdministracionSeguridadRepository implements IAdministracionSeguridadRepository {
  constructor(private readonly prisma: PrismaService) {}

  // ---------------- Permisos y grupos

  listarPermisos(): Promise<PermisoVista[]> {
    return this.prisma.permiso.findMany({
      select: { id: true, codigo: true, nombre: true },
      orderBy: { codigo: 'asc' },
    });
  }

  async listarGrupos(): Promise<GrupoVista[]> {
    const filas = await this.prisma.grupo.findMany({
      orderBy: { nombre: 'asc' },
      include: {
        permisos: { include: { permiso: { select: { codigo: true } } } },
        hijos: { include: { hijo: { select: { id: true, nombre: true } } } },
        _count: { select: { usuarios: true } },
      },
    });
    return filas.map((f) => ({
      id: f.id,
      nombre: f.nombre,
      descripcion: f.descripcion,
      permisos: f.permisos.map((p) => p.permiso.codigo).sort(),
      subgrupos: f.hijos.map((h) => h.hijo),
      cantidadUsuarios: f._count.usuarios,
    }));
  }

  cargarArbolDeGrupos(): Promise<Map<string, Grupo>> {
    return armarArbolDeGrupos(this.prisma);
  }

  async existeGrupoConNombre(
    nombre: string,
    salvoId?: string,
  ): Promise<boolean> {
    const n = await this.prisma.grupo.count({
      where: {
        nombre: { equals: nombre, mode: 'insensitive' },
        ...(salvoId ? { id: { not: salvoId } } : {}),
      },
    });
    return n > 0;
  }

  async crearGrupo(
    nombre: string,
    descripcion: string | null,
  ): Promise<string> {
    const g = await this.prisma.grupo.create({ data: { nombre, descripcion } });
    return g.id;
  }

  async actualizarGrupo(
    id: string,
    nombre: string,
    descripcion: string | null,
  ): Promise<void> {
    await this.prisma.grupo.update({
      where: { id },
      data: { nombre, descripcion },
    });
  }

  async eliminarGrupo(id: string): Promise<void> {
    await this.prisma.grupo.delete({ where: { id } });
  }

  // Reemplazo completo en una transacción: o quedan todos los nuevos o ninguno
  async reemplazarPermisosDeGrupo(
    id: string,
    permisoIds: string[],
  ): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.grupoPermiso.deleteMany({ where: { grupoId: id } }),
      this.prisma.grupoPermiso.createMany({
        data: permisoIds.map((permisoId) => ({ grupoId: id, permisoId })),
      }),
    ]);
  }

  async reemplazarSubgrupos(id: string, hijoIds: string[]): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.grupoHijo.deleteMany({ where: { padreId: id } }),
      this.prisma.grupoHijo.createMany({
        data: hijoIds.map((hijoId) => ({ padreId: id, hijoId })),
      }),
    ]);
  }

  // ---------------- Usuarios

  async listarUsuarios(): Promise<UsuarioVista[]> {
    const filas = await this.prisma.usuario.findMany({
      orderBy: { nombre: 'asc' },
      include: {
        grupos: { include: { grupo: { select: { id: true, nombre: true } } } },
        permisos: { include: { permiso: { select: { codigo: true } } } },
      },
    });
    // Nunca se devuelve el hash de la clave
    return filas.map((f) => ({
      id: f.id,
      nombre: f.nombre,
      email: f.email,
      activo: f.activo,
      bloqueado: f.bloqueado,
      grupos: f.grupos.map((g) => g.grupo),
      permisosDirectos: f.permisos.map((p) => p.permiso.codigo).sort(),
    }));
  }

  async existeUsuario(id: string): Promise<boolean> {
    return (await this.prisma.usuario.count({ where: { id } })) > 0;
  }

  async existeEmail(email: string, salvoId?: string): Promise<boolean> {
    const where = salvoId ? { email, NOT: { id: salvoId } } : { email };
    return (await this.prisma.usuario.count({ where })) > 0;
  }

  async actualizarUsuario(
    id: string,
    nombre: string,
    email: string,
  ): Promise<void> {
    await this.prisma.usuario.update({
      where: { id },
      data: { nombre, email },
    });
  }

  async crearUsuario(datos: NuevoUsuario): Promise<string> {
    const u = await this.prisma.usuario.create({
      data: {
        nombre: datos.nombre,
        email: datos.email,
        passwordHash: datos.passwordHash,
        profesionalId: datos.profesionalId,
        grupos: { create: datos.grupoIds.map((grupoId) => ({ grupoId })) },
      },
    });
    return u.id;
  }

  async reemplazarGruposDeUsuario(
    id: string,
    grupoIds: string[],
  ): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.usuarioGrupo.deleteMany({ where: { usuarioId: id } }),
      this.prisma.usuarioGrupo.createMany({
        data: grupoIds.map((grupoId) => ({ usuarioId: id, grupoId })),
      }),
    ]);
  }

  async reemplazarPermisosDeUsuario(
    id: string,
    permisoIds: string[],
  ): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.usuarioPermiso.deleteMany({ where: { usuarioId: id } }),
      this.prisma.usuarioPermiso.createMany({
        data: permisoIds.map((permisoId) => ({ usuarioId: id, permisoId })),
      }),
    ]);
  }

  async cambiarActivo(id: string, activo: boolean): Promise<void> {
    await this.prisma.usuario.update({ where: { id }, data: { activo } });
  }

  async desbloquear(id: string): Promise<void> {
    await this.prisma.usuario.update({
      where: { id },
      data: { bloqueado: false, intentosFallidos: 0 },
    });
  }

  async cambiarClave(id: string, passwordHash: string): Promise<void> {
    await this.prisma.usuario.update({ where: { id }, data: { passwordHash } });
  }

  async cambiarComoLlamarte(
    id: string,
    comoLlamarte: string | null,
  ): Promise<void> {
    await this.prisma.usuario.update({ where: { id }, data: { comoLlamarte } });
  }
}
