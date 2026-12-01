// src/reportes/reportes.module.ts
import { Module } from '@nestjs/common';
import { ReportesController } from './reportes.controller';
import { ReporteIngresosUseCase } from './application/reporte-ingresos.use-case';
import { PrismaFuenteIngresos } from './infrastructure/prisma-fuente-ingresos';
import { FUENTE_INGRESOS } from './domain/fuente-ingresos.port';

@Module({
  controllers: [ReportesController],
  providers: [
    ReporteIngresosUseCase,
    { provide: FUENTE_INGRESOS, useClass: PrismaFuenteIngresos },
  ],
})
export class ReportesModule {}
