// src/turnos/infrastructure/prisma-consulta-agenda.ts
// Adaptador de lectura de la agenda: una sola consulta con los datos
// relacionados (cliente, servicios y cobro), lista para mostrar.
import { Injectable } from '@nestjs/common';
import { vigenteHoy } from '../../comun/vigencia';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  ClienteAgenda,
  IConsultaAgenda,
  ServicioAgenda,
  TurnoAgenda,
} from '../domain/puertos/consulta-agenda.port';

// RN-05: sin precio cargado o "a consultar" -> null
function precioVisible(
  precio: { toNumber(): number } | null,
  visibilidad: string,
): number | null {
  return precio === null || visibilidad === 'A_CONSULTAR'
    ? null
    : precio.toNumber();
}

@Injectable()
export class PrismaConsultaAgenda implements IConsultaAgenda {
  constructor(private readonly prisma: PrismaService) {}

  async turnosEntre(desde: Date, hasta: Date): Promise<TurnoAgenda[]> {
    const filas = await this.prisma.turno.findMany({
      where: { fechaHora: { gte: desde, lt: hasta } },
      orderBy: { fechaHora: 'asc' },
      include: {
        cliente: { select: { id: true, nombre: true, telefono: true } },
        turnoServicios: { include: { servicio: true } },
        cobro: {
          select: {
            importe: true,
            medioPago: true,
            transferenciaVerificada: true,
          },
        },
      },
    });
    return filas.map((f) => ({
      id: f.id,
      profesionalId: f.profesionalId,
      fechaHora: f.fechaHora,
      duracionMin: f.duracionMin,
      estado: f.estado,
      observaciones: f.observaciones,
      cliente: f.cliente,
      servicios: f.turnoServicios.map((ts) => ({
        servicioId: ts.servicioId,
        nombre: ts.servicio.nombre,
        duracionMin: ts.duracionAplicadaMin,
        precio: precioVisible(
          ts.servicio.precio,
          ts.servicio.visibilidadPrecio,
        ),
      })),
      cobro: f.cobro
        ? {
            importe: f.cobro.importe.toNumber(),
            medioPago: f.cobro.medioPago,
            transferenciaVerificada: f.cobro.transferenciaVerificada,
          }
        : null,
    }));
  }

  async serviciosActivos(): Promise<ServicioAgenda[]> {
    const filas = await this.prisma.servicio.findMany({
      where: { activo: true, ...vigenteHoy() },
      orderBy: [{ esCombo: 'desc' }, { nombre: 'asc' }],
    });
    return filas.map((f) => ({
      id: f.id,
      nombre: f.nombre,
      duracionMin: f.duracionMin,
      precio: precioVisible(f.precio, f.visibilidadPrecio),
      esCombo: f.esCombo,
    }));
  }

  async buscarClientes(
    texto: string,
    limite: number,
  ): Promise<ClienteAgenda[]> {
    const digitos = texto.replace(/\D/g, '');
    return this.prisma.cliente.findMany({
      where: {
        OR: [
          { nombre: { contains: texto, mode: 'insensitive' } },
          ...(digitos.length >= 3 ? [{ telefono: { contains: digitos } }] : []),
        ],
      },
      orderBy: { nombre: 'asc' },
      take: limite,
      select: { id: true, nombre: true, telefono: true },
    });
  }
}
