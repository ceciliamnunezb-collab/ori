// src/reportes/reportes.module.ts
import { Module } from '@nestjs/common';
import { ReportesController } from './reportes.controller';
import { ReporteIngresosUseCase } from './application/reporte-ingresos.use-case';
import { PrismaFuenteIngresos } from './infrastructure/prisma-fuente-ingresos';
import { FUENTE_INGRESOS } from './domain/fuente-ingresos.port';
import { ReporteInactivosUseCase } from './application/reporte-inactivos.use-case';
import { PrismaFuenteClientes } from './infrastructure/prisma-fuente-clientes';
import { FUENTE_CLIENTES } from './domain/fuente-clientes.port';
import { ReporteOcupacionUseCase } from './application/reporte-ocupacion.use-case';
import { PrismaFuenteOcupacion } from './infrastructure/prisma-fuente-ocupacion';
import { FUENTE_OCUPACION } from './domain/fuente-ocupacion.port';

@Module({
  controllers: [ReportesController],
  providers: [
    ReporteIngresosUseCase,
    { provide: FUENTE_INGRESOS, useClass: PrismaFuenteIngresos },
    ReporteInactivosUseCase,
    { provide: FUENTE_CLIENTES, useClass: PrismaFuenteClientes },
    ReporteOcupacionUseCase,
    { provide: FUENTE_OCUPACION, useClass: PrismaFuenteOcupacion },
  ],
})
export class ReportesModule {}
