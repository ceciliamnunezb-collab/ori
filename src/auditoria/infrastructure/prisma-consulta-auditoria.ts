// src/auditoria/infrastructure/prisma-consulta-auditoria.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  Entidad,
  Operacion,
  RegistroAuditoria,
} from '../domain/historial-turno';
import type { RegistroCliente } from '../domain/historial-cliente';
import type {
  FiltrosAuditoria,
  IConsultaAuditoria,
  SesionVista,
} from '../domain/consulta-auditoria.port';

const LIMITE = 2000; // filas como máximo por consulta

type FilaAuditoria = {
  id: bigint;
  turnoId: string;
  entidad: string;
  operacion: string;
  usuarioId: string | null;
  fecha: Date;
  transaccion: bigint;
  valoresAnteriores: unknown;
  valoresNuevos: unknown;
  campos: string[];
};

@Injectable()
export class PrismaConsultaAuditoria implements IConsultaAuditoria {
  constructor(private readonly prisma: PrismaService) {}

  async sesiones(
    f: FiltrosAuditoria & { resultado?: string },
  ): Promise<SesionVista[]> {
    const filas = await this.prisma.sesion.findMany({
      where: {
        inicio: { gte: f.desde, lt: f.hasta },
        ...(f.usuarioId ? { usuarioId: f.usuarioId } : {}),
        ...(f.resultado ? { resultado: f.resultado } : {}),
      },
      orderBy: { inicio: 'desc' },
      take: LIMITE,
      include: { usuario: { select: { id: true, nombre: true } } },
    });
    const ahora = new Date();
    return filas.map((s) => {
      const vencida = !s.fin && s.expira !== null && s.expira <= ahora;
      return {
        id: s.id,
        usuario: s.usuario,
        emailIngresado: s.emailIngresado,
        resultado: s.resultado,
        inicio: s.inicio.toISOString(),
        fin: (s.fin ?? (vencida ? s.expira : null))?.toISOString() ?? null,
        estado:
          s.resultado !== 'EXITOSO'
            ? null
            : s.fin
              ? 'CERRADA'
              : vencida
                ? 'VENCIDA'
                : 'ABIERTA',
        ip: s.ip,
        agente: s.agente,
      };
    });
  }

  async registros(f: FiltrosAuditoria & { operacion?: Operacion }) {
    const filas = await this.prisma.auditoriaTurno.findMany({
      where: {
        fecha: { gte: f.desde, lt: f.hasta },
        ...(f.usuarioId ? { usuarioId: f.usuarioId } : {}),
        ...(f.operacion ? { operacion: f.operacion } : {}),
      },
      orderBy: { id: 'asc' },
      take: LIMITE,
    });
    return this.conUsuarios(filas);
  }

  async registrosDeTurno(turnoId: string) {
    const filas = await this.prisma.auditoriaTurno.findMany({
      where: { turnoId },
      orderBy: { id: 'asc' },
    });
    return this.conUsuarios(filas);
  }

  async turnos(ids: string[]) {
    const filas = await this.prisma.turno.findMany({
      where: { id: { in: ids } },
      include: { cliente: { select: { nombre: true } } },
    });
    return filas.map((t) => ({
      id: t.id,
      clienta: t.cliente.nombre,
      fechaHora: t.fechaHora.toISOString(),
      estado: t.estado,
    }));
  }

  async nombresDeServicios() {
    const filas = await this.prisma.servicio.findMany({
      select: { id: true, nombre: true },
    });
    return new Map(filas.map((s) => [s.id, s.nombre]));
  }

  usuarios() {
    return this.prisma.usuario.findMany({
      orderBy: { nombre: 'asc' },
      select: { id: true, nombre: true },
    });
  }

  async registrosClientes(f: FiltrosAuditoria & { operacion?: Operacion }) {
    const filas = await this.prisma.auditoriaCliente.findMany({
      where: {
        fecha: { gte: f.desde, lt: f.hasta },
        ...(f.usuarioId ? { usuarioId: f.usuarioId } : {}),
        ...(f.operacion ? { operacion: f.operacion } : {}),
      },
      orderBy: { id: 'desc' },
      take: LIMITE,
    });
    return this.clientesConUsuarios(filas);
  }

  async registrosDeCliente(clienteId: string) {
    const filas = await this.prisma.auditoriaCliente.findMany({
      where: { clienteId },
      orderBy: { id: 'asc' },
    });
    return this.clientesConUsuarios(filas);
  }

  async nombresDeClientes(ids: string[]) {
    const filas = await this.prisma.cliente.findMany({
      where: { id: { in: ids } },
      select: { id: true, nombre: true },
    });
    return new Map(filas.map((c) => [c.id, c.nombre]));
  }

  private async clientesConUsuarios(
    filas: {
      id: bigint;
      clienteId: string;
      operacion: string;
      usuarioId: string | null;
      fecha: Date;
      valoresAnteriores: unknown;
      valoresNuevos: unknown;
      campos: string[];
    }[],
  ): Promise<RegistroCliente[]> {
    const usuarios = await this.mapaUsuarios(filas.map((f) => f.usuarioId));
    return filas.map((f) => ({
      id: f.id.toString(),
      clienteId: f.clienteId,
      operacion: f.operacion as Operacion,
      usuario: f.usuarioId ? (usuarios.get(f.usuarioId) ?? null) : null,
      fecha: f.fecha,
      anteriores: f.valoresAnteriores as Record<string, unknown> | null,
      nuevos: f.valoresNuevos as Record<string, unknown> | null,
      campos: f.campos,
    }));
  }

  private async mapaUsuarios(ids: (string | null)[]) {
    const unicos = [...new Set(ids.filter((x) => x !== null))];
    const filas = await this.prisma.usuario.findMany({
      where: { id: { in: unicos } },
      select: { id: true, nombre: true },
    });
    return new Map(filas.map((u) => [u.id, u]));
  }

  private async conUsuarios(
    filas: FilaAuditoria[],
  ): Promise<RegistroAuditoria[]> {
    const ids = [
      ...new Set(filas.map((f) => f.usuarioId).filter((x) => x !== null)),
    ];
    const usuarios = new Map(
      (
        await this.prisma.usuario.findMany({
          where: { id: { in: ids } },
          select: { id: true, nombre: true },
        })
      ).map((u) => [u.id, u]),
    );
    return filas.map((f) => ({
      id: f.id.toString(),
      turnoId: f.turnoId,
      entidad: f.entidad as Entidad,
      operacion: f.operacion as Operacion,
      usuario: f.usuarioId ? (usuarios.get(f.usuarioId) ?? null) : null,
      fecha: f.fecha,
      transaccion: f.transaccion.toString(),
      anteriores: f.valoresAnteriores as Record<string, unknown> | null,
      nuevos: f.valoresNuevos as Record<string, unknown> | null,
      campos: f.campos,
    }));
  }
}
