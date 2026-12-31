// src/auditoria/auditoria.controller.ts
// Consultas de auditoría. Ingresos al sistema: AUD_INGRESOS. Cambios en turnos y
// clientes: AUD_CAMBIOS.
//   GET /auditoria/sesiones?desde&hasta&usuarioId&resultado
//   GET /auditoria/cambios?desde&hasta&usuarioId&operacion
//   GET /auditoria/turnos/:id
//   GET /auditoria/clientes?desde&hasta&usuarioId&operacion
//   GET /auditoria/clientes/:id
import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ConsultarAuditoriaService } from './application/consultar-auditoria.service';
import { exigirExito, leerFecha } from '../comun/respuestas-http';
import { RequierePermiso } from '../seguridad/presentation/decoradores';

// Sin fechas: los últimos 7 días. "hasta" incluye ese día.
function periodo(desde?: string, hasta?: string) {
  const hoy = new Date();
  const inicio =
    leerFecha(desde, 'desde') ??
    new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 6);
  const ultimo = leerFecha(hasta, 'hasta') ?? hoy;
  return {
    desde: inicio,
    hasta: new Date(
      ultimo.getFullYear(),
      ultimo.getMonth(),
      ultimo.getDate() + 1,
    ),
  };
}

@Controller('auditoria')
export class AuditoriaController {
  constructor(private readonly auditoria: ConsultarAuditoriaService) {}

  @RequierePermiso('AUD_INGRESOS')
  @Get('sesiones')
  async sesiones(
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('usuarioId') usuarioId?: string,
    @Query('resultado') resultado?: string,
  ) {
    const p = periodo(desde, hasta);
    const sesiones = exigirExito(
      await this.auditoria.sesiones({
        ...p,
        usuarioId: usuarioId || undefined,
        resultado: resultado || undefined,
      }),
      'La auditoría',
    );
    return {
      ok: true,
      ...p,
      sesiones,
      usuarios: await this.auditoria.usuarios(),
    };
  }

  @RequierePermiso('AUD_CAMBIOS')
  @Get('cambios')
  async cambios(
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('usuarioId') usuarioId?: string,
    @Query('operacion') operacion?: string,
  ) {
    const p = periodo(desde, hasta);
    const eventos = exigirExito(
      await this.auditoria.cambios({
        ...p,
        usuarioId: usuarioId || undefined,
        operacion: operacion || undefined,
      }),
      'La auditoría',
    );
    return {
      ok: true,
      ...p,
      eventos,
      usuarios: await this.auditoria.usuarios(),
    };
  }

  @RequierePermiso('AUD_CAMBIOS')
  @Get('turnos/:id')
  async historial(@Param('id', ParseUUIDPipe) id: string) {
    const h = exigirExito(await this.auditoria.historial(id), 'El turno');
    return { ok: true, ...h };
  }

  @RequierePermiso('AUD_CAMBIOS')
  @Get('clientes')
  async cambiosClientes(
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('usuarioId') usuarioId?: string,
    @Query('operacion') operacion?: string,
  ) {
    const p = periodo(desde, hasta);
    const eventos = exigirExito(
      await this.auditoria.cambiosClientes({
        ...p,
        usuarioId: usuarioId || undefined,
        operacion: operacion || undefined,
      }),
      'La auditoría',
    );
    return {
      ok: true,
      ...p,
      eventos,
      usuarios: await this.auditoria.usuarios(),
    };
  }

  @RequierePermiso('AUD_CAMBIOS')
  @Get('clientes/:id')
  async historialCliente(@Param('id', ParseUUIDPipe) id: string) {
    const eventos = exigirExito(
      await this.auditoria.historialCliente(id),
      'La clienta',
    );
    return { ok: true, eventos };
  }
}
