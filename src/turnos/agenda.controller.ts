// src/turnos/agenda.controller.ts
// Lecturas que necesita la pantalla de Agenda: los turnos de un período y
// los datos para armar un turno nuevo (servicios activos y búsqueda de clientes).
// Las acciones sobre los turnos siguen en TurnosController (/turnos/...).
import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { ConsultarAgendaUseCase } from './application/consultar-agenda.use-case';
import { exigirExito, leerFecha } from '../comun/respuestas-http';
import { RequierePermiso } from '../seguridad/presentation/decoradores';
import { Inject } from '@nestjs/common';
import type { IConsultaAgenda } from './domain/puertos/consulta-agenda.port';

@Controller('agenda')
export class AgendaController {
  constructor(
    private readonly consultarAgenda: ConsultarAgendaUseCase,
    @Inject('IConsultaAgenda') private readonly consulta: IConsultaAgenda,
  ) {}

  // GET /agenda/turnos?desde=2026-11-30&hasta=2026-12-06 — "hasta" incluye ese día.
  // Sin fechas: la semana actual, de lunes a domingo.
  @RequierePermiso('TUR_VER')
  @Get('turnos')
  async turnos(@Query('desde') desde?: string, @Query('hasta') hasta?: string) {
    const inicio = leerFecha(desde, 'desde') ?? lunesDeEstaSemana();
    const ultimoDia = leerFecha(hasta, 'hasta');
    const fin = ultimoDia
      ? new Date(
          ultimoDia.getFullYear(),
          ultimoDia.getMonth(),
          ultimoDia.getDate() + 1,
        )
      : new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + 7);
    const turnos = exigirExito(
      await this.consultarAgenda.ejecutar(inicio, fin),
      'La agenda',
    );
    return { ok: true, desde: inicio, hasta: fin, turnos };
  }

  // GET /agenda/servicios — los que se pueden elegir al dar un turno (RN-12)
  @RequierePermiso('TUR_CREAR')
  @Get('servicios')
  async servicios() {
    return { ok: true, servicios: await this.consulta.serviciosActivos() };
  }

  // GET /agenda/clientes?buscar=vale — por nombre o por teléfono
  @RequierePermiso('TUR_CREAR')
  @Get('clientes')
  async clientes(@Query('buscar') buscar?: string) {
    const texto = (buscar ?? '').trim();
    if (texto.length < 2) {
      throw new BadRequestException({
        ok: false,
        errores: ['Escribí al menos 2 letras para buscar.'],
      });
    }
    return {
      ok: true,
      clientes: await this.consulta.buscarClientes(texto, 10),
    };
  }
}

function lunesDeEstaSemana(): Date {
  const hoy = new Date();
  const desdeLunes = (hoy.getDay() + 6) % 7; // lunes = 0
  return new Date(
    hoy.getFullYear(),
    hoy.getMonth(),
    hoy.getDate() - desdeLunes,
  );
}
