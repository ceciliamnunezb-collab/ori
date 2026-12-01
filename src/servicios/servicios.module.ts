// src/servicios/servicios.module.ts
import { Module } from '@nestjs/common';
import { ServiciosController } from './servicios.controller';
import { AdministrarServiciosService } from './application/administrar-servicios.service';
import { PrismaCatalogoServiciosRepository } from './infrastructure/prisma-catalogo-servicios.repository';
import { CATALOGO_SERVICIOS } from './domain/servicio-repository.port';

@Module({
  controllers: [ServiciosController],
  providers: [
    AdministrarServiciosService,
    {
      provide: CATALOGO_SERVICIOS,
      useClass: PrismaCatalogoServiciosRepository,
    },
  ],
})
export class ServiciosModule {}
