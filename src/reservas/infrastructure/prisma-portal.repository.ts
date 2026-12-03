// src/reservas/infrastructure/prisma-portal.repository.ts
import { Injectable } from '@nestjs/common';
import { vigenteHoy } from '../../comun/vigencia';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  ConfiguracionPortal,
  IPortalRepository,
  ServicioPortal,
} from '../domain/portal-repository.port';
import type { Bloqueo, Franja, Ocupado } from '../domain/horarios-libres';

// @db.Time y @db.Date vuelven como Date en UTC
const hora = (d: Date) => d.toISOString().substring(11, 16);
const dia = (d: Date) => d.toISOString().substring(0, 10);

@Injectable()
export class PrismaPortalRepository implements IPortalRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Con un solo negocio cargado, es ese. Si hubiera más, se elige con la
  // variable PORTAL_PROFESIONAL_ID (hasta que llegue multi-negocio).
  async profesionalDelPortal(): Promise<string | null> {
    const elegido = process.env.PORTAL_PROFESIONAL_ID;
    if (elegido) {
      const p = await this.prisma.profesional.findUnique({
        where: { id: elegido },
        select: { id: true },
      });
      return p?.id ?? null;
    }
    const todos = await this.prisma.profesional.findMany({
      select: { id: true },
      take: 2,
    });
    return todos.length === 1 ? todos[0].id : null;
  }

  async configuracion(profesionalId: string): Promise<ConfiguracionPortal> {
    const p = await this.prisma.profesional.findUnique({
      where: { id: profesionalId },
      select: {
        maxTurnosSimultaneos: true,
        configuracion: {
          select: { ventanaReservaDias: true, intervaloTurnosMin: true },
        },
      },
    });
    return {
      ventanaReservaDias: p?.configuracion?.ventanaReservaDias ?? 30,
      intervaloTurnosMin: p?.configuracion?.intervaloTurnosMin ?? 30,
      maxSimultaneos: p?.maxTurnosSimultaneos ?? 1,
    };
  }

  // RF05.2 / RN-12: solo los activos. El precio se manda solo si es público.
  async serviciosActivos(profesionalId: string): Promise<ServicioPortal[]> {
    const filas = await this.prisma.servicio.findMany({
      where: { profesionalId, activo: true, ...vigenteHoy() },
      include: {
        categoria: { select: { nombre: true } },
        componentes: {
          orderBy: { orden: 'asc' },
          include: {
            servicio: { select: { nombre: true, descripcion: true } },
          },
        },
      },
      // Los combos primero; después, por categoría y nombre
      orderBy: [
        { esCombo: 'desc' },
        { categoria: { nombre: 'asc' } },
        { nombre: 'asc' },
      ],
    });
    return filas.map((s) => ({
      id: s.id,
      nombre: s.nombre,
      descripcion: s.descripcion,
      // Los combos se agrupan aparte en el portal
      categoria: s.esCombo ? 'Combos' : (s.categoria?.nombre ?? null),
      duracionMin: s.duracionMin,
      esCombo: s.esCombo,
      incluye: s.componentes.map((c) => c.servicio),
      vigenteHasta: s.vigenteHasta
        ? s.vigenteHasta.toISOString().slice(0, 10)
        : null,
      visibilidadPrecio: s.visibilidadPrecio,
      precio:
        s.visibilidadPrecio === 'PUBLICO' && s.precio !== null
          ? Number(s.precio)
          : null,
    }));
  }

  async franjas(profesionalId: string): Promise<Franja[]> {
    const filas = await this.prisma.disponibilidad.findMany({
      where: { profesionalId },
    });
    return filas.map((f) => ({
      diaSemana: f.diaSemana,
      horaInicio: hora(f.horaInicio),
      horaFin: hora(f.horaFin),
    }));
  }

  async bloqueos(
    profesionalId: string,
    desde: Date,
    hasta: Date,
  ): Promise<Bloqueo[]> {
    const filas = await this.prisma.bloqueoFecha.findMany({
      where: {
        profesionalId,
        fechaFin: { gte: new Date(dia(desde)) },
        fechaInicio: { lte: new Date(dia(hasta)) },
      },
    });
    return filas.map((b) => ({
      desde: dia(b.fechaInicio),
      hasta: dia(b.fechaFin),
    }));
  }

  // Solo PENDIENTE y CONFIRMADO ocupan lugar (igual que la superposición)
  async ocupados(
    profesionalId: string,
    desde: Date,
    hasta: Date,
  ): Promise<Ocupado[]> {
    const filas = await this.prisma.turno.findMany({
      where: {
        profesionalId,
        estado: { in: ['PENDIENTE', 'CONFIRMADO'] },
        // un turno que empezó el día anterior todavía puede ocupar la mañana
        fechaHora: {
          gte: new Date(desde.getTime() - 24 * 3600_000),
          lte: hasta,
        },
      },
      select: { id: true, clienteId: true, fechaHora: true, duracionMin: true },
    });
    return filas.map((t) => ({
      turnoId: t.id,
      clienteId: t.clienteId,
      inicio: t.fechaHora,
      duracionMin: t.duracionMin,
    }));
  }

  // Si la clienta ya existe, se usa su ficha tal como está (no se le cambia
  // el nombre); si no, se crea con lo que escribió
  async buscarOCrearCliente(
    nombre: string,
    telefono: string,
  ): Promise<{ id: string; nombre: string }> {
    const campos = { id: true, nombre: true } as const;
    const existente = await this.prisma.cliente.findUnique({
      where: { telefono },
      select: campos,
    });
    if (existente) return existente;
    try {
      return await this.prisma.cliente.create({
        data: { nombre, telefono },
        select: campos,
      });
    } catch (error) {
      // Dos pedidos a la vez con el mismo teléfono: el otro ya la creó
      const otra = await this.prisma.cliente.findUnique({
        where: { telefono },
        select: campos,
      });
      if (otra) return otra;
      throw error;
    }
  }
}
