// src/reservas/reservas.module.ts
// Portal de reservas para clientas (sin cuenta)
import { Module } from '@nestjs/common';
import { TurnosModule } from '../turnos/turnos.module';
import { NegocioModule } from '../negocio/negocio.module';
import { ReservasController } from './presentation/reservas.controller';
import { PortalReservasService } from './application/portal-reservas.service';
import { PrismaPortalRepository } from './infrastructure/prisma-portal.repository';
import { PORTAL_REPOSITORY } from './domain/portal-repository.port';

@Module({
  imports: [TurnosModule, NegocioModule],
  controllers: [ReservasController],
  providers: [
    PortalReservasService,
    { provide: PORTAL_REPOSITORY, useClass: PrismaPortalRepository },
  ],
})
export class ReservasModule {}
