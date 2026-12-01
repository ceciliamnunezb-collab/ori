// src/auditoria/auditoria.module.ts
import { Module } from '@nestjs/common';
import { AuditoriaController } from './auditoria.controller';
import { ConsultarAuditoriaService } from './application/consultar-auditoria.service';
import { PrismaConsultaAuditoria } from './infrastructure/prisma-consulta-auditoria';
import { CONSULTA_AUDITORIA } from './domain/consulta-auditoria.port';

@Module({
  controllers: [AuditoriaController],
  providers: [
    ConsultarAuditoriaService,
    { provide: CONSULTA_AUDITORIA, useClass: PrismaConsultaAuditoria },
  ],
})
export class AuditoriaModule {}
