// src/servicios/infrastructure/prisma-catalogo-servicios.repository.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { DatosServicio, ServicioVista } from '../domain/servicio';
import type { ICatalogoServiciosRepository } from '../domain/servicio-repository.port';

@Injectable()
export class PrismaCatalogoServiciosRepository implements ICatalogoServiciosRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listar(profesionalId: string): Promise<ServicioVista[]> {
    const filas = await this.prisma.servicio.findMany({
      where: { profesionalId },
      orderBy: { nombre: 'asc' },
      include: {
        categoria: true,
        _count: { select: { turnoServicios: true } },
        componentes: { orderBy: { orden: 'asc' }, include: { servicio: true } },
        enCombos: { include: { combo: { select: { nombre: true } } } },
      },
    });
    return filas.map((s) => ({
      id: s.id,
      nombre: s.nombre,
      descripcion: s.descripcion,
      categoria: s.categoria?.nombre ?? null,
      duracionMin: s.duracionMin,
      precio: s.precio ? s.precio.toNumber() : null,
      visibilidadPrecio: s.visibilidadPrecio,
      diasSeguimiento: s.diasSeguimiento,
      activo: s.activo,
      cantidadTurnos: s._count.turnoServicios,
      esCombo: s.esCombo,
      vigenteDesde: aTextoFecha(s.vigenteDesde),
      vigenteHasta: aTextoFecha(s.vigenteHasta),
      incluye: s.componentes.map((c) => ({
        id: c.servicio.id,
        nombre: c.servicio.nombre,
        descripcion: c.servicio.descripcion,
        duracionMin: c.servicio.duracionMin,
        precio: c.servicio.precio ? c.servicio.precio.toNumber() : null,
      })),
      enCombos: s.enCombos.map((e) => e.combo.nombre),
    }));
  }

  async categorias() {
    const filas = await this.prisma.servicioCategoria.findMany({
      orderBy: { nombre: 'asc' },
    });
    return filas.map((c) => c.nombre);
  }

  async existe(profesionalId: string, id: string) {
    return (
      (await this.prisma.servicio.count({ where: { id, profesionalId } })) > 0
    );
  }

  async existeNombre(profesionalId: string, nombre: string, salvoId?: string) {
    const n = await this.prisma.servicio.count({
      where: {
        profesionalId,
        nombre: { equals: nombre, mode: 'insensitive' },
        ...(salvoId ? { NOT: { id: salvoId } } : {}),
      },
    });
    return n > 0;
  }

  // La categoría se busca por nombre (sin distinguir mayúsculas) o se crea
  private async categoriaId(nombre: string | null): Promise<string | null> {
    if (!nombre) return null;
    const existente = await this.prisma.servicioCategoria.findFirst({
      where: { nombre: { equals: nombre, mode: 'insensitive' } },
    });
    if (existente) return existente.id;
    return (await this.prisma.servicioCategoria.create({ data: { nombre } }))
      .id;
  }

  private async columnas(datos: DatosServicio) {
    return {
      nombre: datos.nombre,
      descripcion: datos.descripcion,
      categoriaId: await this.categoriaId(datos.categoria),
      duracionMin: datos.duracionMin,
      precio: datos.precio,
      visibilidadPrecio: datos.visibilidadPrecio,
      diasSeguimiento: datos.diasSeguimiento,
      activo: datos.activo,
      esCombo: datos.esCombo,
      vigenteDesde: aFecha(datos.vigenteDesde),
      vigenteHasta: aFecha(datos.vigenteHasta),
    };
  }

  // Lo que incluye el combo, en el orden elegido
  private componentes(datos: DatosServicio) {
    return datos.incluye.map((servicioId, orden) => ({ servicioId, orden }));
  }

  async crear(profesionalId: string, datos: DatosServicio) {
    const s = await this.prisma.servicio.create({
      data: {
        profesionalId,
        ...(await this.columnas(datos)),
        componentes: { create: this.componentes(datos) },
      },
    });
    return s.id;
  }

  async actualizar(id: string, datos: DatosServicio) {
    const columnas = await this.columnas(datos);
    await this.prisma.$transaction([
      this.prisma.comboServicio.deleteMany({ where: { comboId: id } }),
      this.prisma.servicio.update({
        where: { id },
        data: { ...columnas, componentes: { create: this.componentes(datos) } },
      }),
    ]);
  }

  cantidadDeTurnos(id: string) {
    return this.prisma.turnoServicio.count({ where: { servicioId: id } });
  }

  async eliminar(id: string) {
    await this.prisma.servicio.delete({ where: { id } });
  }

  async esCombo(id: string) {
    const s = await this.prisma.servicio.findUnique({
      where: { id },
      select: { esCombo: true },
    });
    return s?.esCombo ?? false;
  }

  tipos(profesionalId: string, ids: string[]) {
    return this.prisma.servicio.findMany({
      where: { profesionalId, id: { in: ids } },
      select: { id: true, esCombo: true },
    });
  }

  async combosQueIncluyen(id: string) {
    const filas = await this.prisma.comboServicio.findMany({
      where: { servicioId: id },
      include: { combo: { select: { nombre: true } } },
    });
    return filas.map((f) => f.combo.nombre);
  }
}

// Las fechas de vigencia se guardan como DATE: "2026-12-31" <-> medianoche UTC
const aFecha = (texto: string | null) =>
  texto ? new Date(`${texto}T00:00:00Z`) : null;
const aTextoFecha = (fecha: Date | null) =>
  fecha ? fecha.toISOString().slice(0, 10) : null;
