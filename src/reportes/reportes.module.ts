// src/reportes/reportes.module.ts
import { Module } from '@nestjs/common';
import { ReportesController } from './reportes.controller';
import { ReporteIngresosUseCase } from './application/reporte-ingresos.use-case';
import { PrismaFuenteIngresos } from './infrastructure/prisma-fuente-ingresos';
import { FUENTE_INGRESOS } from './domain/fuente-ingresos.port';
import { ReporteInactivosUseCase } from './application/reporte-inactivos.use-case';
import { PrismaFuenteClientes } from './infrastructure/prisma-fuente-clientes';
import { FUENTE_CLIENTES } from './domain/fuente-clientes.port';

@Module({
  controllers: [ReportesController],
  providers: [
    ReporteIngresosUseCase,
    { provide: FUENTE_INGRESOS, useClass: PrismaFuenteIngresos },
    ReporteInactivosUseCase,
    { provide: FUENTE_CLIENTES, useClass: PrismaFuenteClientes },
  ],
})
export class ReportesModule {}
