// src/reservas/presentation/horarios-agenda.controller.ts
// Para reprogramar un turno desde la agenda: los días que atiende el negocio
// y sus horarios libres, con las mismas reglas que el portal.
//   GET /agenda/horarios-libres?turnoId=...&profesionalId=...&duracionMin=60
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

  @RequierePermiso('TUR_REPROGRAMAR')
  @Get('horarios-libres')
  async horariosLibres(
    @Query('turnoId', ParseUUIDPipe) turnoId: string,
    @Query('profesionalId', ParseUUIDPipe) profesionalId: string,
    @Query('duracionMin') duracion: string,
  ) {
    const duracionMin = Number(duracion);
    if (!Number.isInteger(duracionMin) || duracionMin <= 0) {
      throw new BadRequestException({
        ok: false,
        errores: ['La duración del turno no es válida.'],
      });
    }
    const dias = await this.portal.horariosParaReprogramar(
      profesionalId,
      duracionMin,
      turnoId,
    );
    return { ok: true, dias };
  }
}
