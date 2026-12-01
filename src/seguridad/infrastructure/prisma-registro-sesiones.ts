// src/seguridad/infrastructure/prisma-registro-sesiones.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  IRegistroSesiones,
  NuevoIngreso,
} from '../domain/puertos/registro-sesiones.port';

@Injectable()
export class PrismaRegistroSesiones implements IRegistroSesiones {
  constructor(private readonly prisma: PrismaService) {}

  async registrar(i: NuevoIngreso) {
    await this.prisma.sesion.create({
      data: {
        id: i.id,
        usuarioId: i.usuarioId,
        emailIngresado: i.emailIngresado.slice(0, 200),
        resultado: i.resultado,
        ip: i.ip,
        agente: i.agente?.slice(0, 300) ?? null,
      },
    });
  }

  async fijarVencimiento(id: string, expira: Date) {
    await this.prisma.sesion.update({ where: { id }, data: { expira } });
  }

  async estaAbierta(id: string) {
    const n = await this.prisma.sesion.count({
      where: {
        id,
        resultado: 'EXITOSO',
        fin: null,
        expira: { gt: new Date() },
      },
    });
    return n > 0;
  }

  async cerrar(id: string) {
    await this.prisma.sesion.updateMany({
      where: { id, fin: null },
      data: { fin: new Date() },
    });
  }
}
