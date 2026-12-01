// src/negocio/negocio.module.ts
import { Module } from '@nestjs/common';
import { NegocioController } from './negocio.controller';
import { NegocioService } from './application/negocio.service';
import { PrismaNegocioRepository } from './infrastructure/prisma-negocio.repository';
import { NEGOCIO_REPOSITORY } from './domain/negocio-repository.port';

@Module({
  controllers: [NegocioController],
  providers: [
    NegocioService,
    { provide: NEGOCIO_REPOSITORY, useClass: PrismaNegocioRepository },
  ],
  // El portal de reservas muestra los mismos datos del negocio
  exports: [NegocioService],
})
export class NegocioModule {}
