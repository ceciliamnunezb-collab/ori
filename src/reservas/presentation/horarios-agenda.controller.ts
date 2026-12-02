// src/reservas/presentation/horarios-agenda.controller.ts
// Para dar o reprogramar un turno desde la agenda: los días que atiende el
// negocio y sus horarios libres, con las mismas reglas que el portal.
//   GET /agenda/horarios-libres?profesionalId=...&duracionMin=60           (turno nuevo)
//   GET /agenda/horarios-libres/reprogramar?turnoId=...&profesionalId=...&duracionMin=60
import {
  BadRequestException,
  Controller,
  Get,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { RequierePermiso } from '../../seguridad/presentation/decoradores';
import { PortalReservasService } from '../application/portal-reservas.service';

@Controller('agenda')
export class HorariosAgendaController {
  constructor(private readonly portal: PortalReservasService) {}

  @RequierePermiso('TUR_CREAR')
  @Get('horarios-libres')
  async paraTurnoNuevo(
    @Query('profesionalId', ParseUUIDPipe) profesionalId: string,
    @Query('duracionMin') duracion: string,
  ) {
    const dias = await this.portal.horariosParaAgenda(
      profesionalId,
      duracionValida(duracion),
    );
    return { ok: true, dias };
  }

  @RequierePermiso('TUR_REPROGRAMAR')
  @Get('horarios-libres/reprogramar')
  async paraReprogramar(
    @Query('turnoId', ParseUUIDPipe) turnoId: string,
    @Query('profesionalId', ParseUUIDPipe) profesionalId: string,
    @Query('duracionMin') duracion: string,
  ) {
    const dias = await this.portal.horariosParaAgenda(
      profesionalId,
      duracionValida(duracion),
      turnoId,
    );
    return { ok: true, dias };
  }
}

function duracionValida(texto: string): number {
  const duracionMin = Number(texto);
  if (!Number.isInteger(duracionMin) || duracionMin <= 0) {
    throw new BadRequestException({
      ok: false,
      errores: ['La duración del turno no es válida.'],
    });
  }
  return duracionMin;
}
