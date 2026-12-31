// src/reportes/reportes.controller.ts
// GET /reportes/ingresos?desde=2026-11-01&hasta=2026-11-30&medioPago=&servicioId=&agrupar=dia
// "hasta" incluye ese día. Exige REP_INGRESOS.
// GET /reportes/clientes-inactivos?dias=60&soloHabituales=true (REP_INACTIVOS)
// GET /reportes/ocupacion?desde=2026-12-01&hasta=2026-12-31 (REP_OCUPACION)
// Cada reporte tiene su propio permiso: el Administrador decide quién ve cada uno.
import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { ReporteIngresosUseCase } from './application/reporte-ingresos.use-case';
import { ReporteInactivosUseCase } from './application/reporte-inactivos.use-case';
import { ReporteOcupacionUseCase } from './application/reporte-ocupacion.use-case';
import { exigirExito, leerFecha } from '../comun/respuestas-http';
import {
  RequierePermiso,
  UsuarioActual,
} from '../seguridad/presentation/decoradores';
import type { Usuario } from '../seguridad/domain/usuario';

@Controller('reportes')
export class ReportesController {
  constructor(
    private readonly ingresos: ReporteIngresosUseCase,
    private readonly inactivos: ReporteInactivosUseCase,
    private readonly ocupacion: ReporteOcupacionUseCase,
  ) {}

  @RequierePermiso('REP_OCUPACION')
  @Get('ocupacion')
  async reporteOcupacion(
    @UsuarioActual() usuario: Usuario,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
  ) {
    const hoy = new Date();
    const inicio =
      leerFecha(desde, 'desde') ??
      new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const ultimo =
      leerFecha(hasta, 'hasta') ??
      new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
    const fin = new Date(
      ultimo.getFullYear(),
      ultimo.getMonth(),
      ultimo.getDate() + 1,
    );
    const reporte = exigirExito(
      await this.ocupacion.ejecutar(profesionalDe(usuario), inicio, fin),
      'El reporte',
    );
    return {
      ok: true,
      desde: inicio,
      hasta: fin,
      generado: new Date(),
      reporte,
    };
  }

  @RequierePermiso('REP_INACTIVOS')
  @Get('clientes-inactivos')
  async reporteInactivos(
    @UsuarioActual() usuario: Usuario,
    @Query('dias') dias?: string,
    @Query('soloHabituales') soloHabituales?: string,
  ) {
    const reporte = exigirExito(
      await this.inactivos.ejecutar(
        profesionalDe(usuario),
        dias ? Number(dias) : 60,
        soloHabituales !== 'false',
      ),
      'El reporte',
    );
    return { ok: true, generado: new Date(), reporte };
  }

  @RequierePermiso('REP_INGRESOS')
  @Get('ingresos')
  async reporteIngresos(
    @UsuarioActual() usuario: Usuario,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('medioPago') medioPago?: string,
    @Query('servicioId') servicioId?: string,
    @Query('agrupar') agrupar?: string,
  ) {
    const profesionalId = profesionalDe(usuario);
    const hoy = new Date();
    const inicio =
      leerFecha(desde, 'desde') ??
      new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const ultimo = leerFecha(hasta, 'hasta') ?? hoy;
    const fin = new Date(
      ultimo.getFullYear(),
      ultimo.getMonth(),
      ultimo.getDate() + 1,
    );

    const reporte = exigirExito(
      await this.ingresos.ejecutar(profesionalId, {
        desde: inicio,
        hasta: fin,
        medioPago,
        servicioId,
        agrupar,
      }),
      'El reporte',
    );
    return {
      ok: true,
      desde: inicio,
      hasta: fin,
      generado: new Date(),
      servicios: await this.ingresos.servicios(profesionalId),
      reporte,
    };
  }
}

function profesionalDe(usuario: Usuario): string {
  if (!usuario.profesionalId) {
    throw new BadRequestException({
      ok: false,
      errores: ['Tu usuario no tiene una agenda de profesional asociada.'],
    });
  }
  return usuario.profesionalId;
}
