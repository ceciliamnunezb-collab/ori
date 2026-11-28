// src/seguridad/infrastructure/prisma-token-recuperacion.repository.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  ITokenRecuperacionRepository,
  TokenVigente,
} from '../domain/puertos/token-recuperacion.port';

@Injectable()
export class PrismaTokenRecuperacionRepository implements ITokenRecuperacionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async invalidarPendientes(usuarioId: string, ahora: Date): Promise<void> {
    await this.prisma.tokenRecuperacion.updateMany({
      where: { usuarioId, usadoEn: null },
      data: { usadoEn: ahora },
    });
  }

  async guardar(
    usuarioId: string,
    tokenHash: string,
    venceEn: Date,
  ): Promise<void> {
    await this.prisma.tokenRecuperacion.create({
      data: { usuarioId, tokenHash, venceEn },
    });
  }

  async buscarVigente(
    tokenHash: string,
    ahora: Date,
  ): Promise<TokenVigente | null> {
    return this.prisma.tokenRecuperacion.findFirst({
      where: { tokenHash, usadoEn: null, venceEn: { gt: ahora } },
      select: { id: true, usuarioId: true },
    });
  }

  async restablecerClave(
    token: TokenVigente,
    passwordHash: string,
    ahora: Date,
  ): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.tokenRecuperacion.updateMany({
        where: { usuarioId: token.usuarioId, usadoEn: null },
        data: { usadoEn: ahora },
      }),
      this.prisma.usuario.update({
        where: { id: token.usuarioId },
        data: { passwordHash, bloqueado: false, intentosFallidos: 0 },
      }),
    ]);
  }
}
