// src/turnos/configuracion-agenda.controller.ts
// Configuración de la agenda del profesional del usuario que inició sesión:
// turnos simultáneos (RN-03), horario de atención y fechas bloqueadas.
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ConfigurarAgendaService } from './application/configurar-agenda.service';
import type {
  Franja,
  NuevoBloqueo,
} from './domain/configuracion/configuracion-agenda';
import { exigirExito } from '../comun/respuestas-http';
import {
  RequierePermiso,
  UsuarioActual,
} from '../seguridad/presentation/decoradores';
import type { Usuario } from '../seguridad/domain/usuario';

@Controller('agenda/configuracion')
export class ConfiguracionAgendaController {
  constructor(private readonly configurar: ConfigurarAgendaService) {}

  // GET /agenda/configuracion
  @RequierePermiso('AGE_CONFIGURAR')
  @Get()
  async obtener(@UsuarioActual() usuario: Usuario) {
    const config = exigirExito(
      await this.configurar.obtener(profesionalDe(usuario)),
      'El profesional',
    );
    return { ok: true, configuracion: config };
  }

  // PUT /agenda/configuracion/simultaneos  { "maxSimultaneos": 3 }
  @RequierePermiso('AGE_CONFIGURAR')
  @Put('simultaneos')
  async simultaneos(
    @UsuarioActual() usuario: Usuario,
    @Body() body: { maxSimultaneos: unknown },
  ) {
    const max = exigirExito(
      await this.configurar.cambiarMaxSimultaneos(
        profesionalDe(usuario),
        body?.maxSimultaneos,
      ),
      'El profesional',
    );
    return { ok: true, maxSimultaneos: max };
  }

  // PUT /agenda/configuracion/horario
  // { "franjas": [{ "diaSemana": 1, "horaInicio": "09:00", "horaFin": "13:00" }] }
  @RequierePermiso('AGE_CONFIGURAR')
  @Put('horario')
  async horario(
    @UsuarioActual() usuario: Usuario,
    @Body() body: { franjas: Franja[] },
  ) {
    const franjas = exigirExito(
      await this.configurar.cambiarHorario(
        profesionalDe(usuario),
        body?.franjas,
      ),
      'El profesional',
    );
    return { ok: true, franjas };
  }

  // POST /agenda/configuracion/bloqueos
  // { "fechaInicio": "2026-12-24", "fechaFin": "2026-12-26", "motivo": "Navidad" }
  @RequierePermiso('AGE_CONFIGURAR')
  @Post('bloqueos')
  @HttpCode(HttpStatus.CREATED)
  async bloquear(
    @UsuarioActual() usuario: Usuario,
    @Body() body: NuevoBloqueo,
  ) {
    const id = exigirExito(
      await this.configurar.bloquear(profesionalDe(usuario), body ?? {}),
      'El profesional',
    );
    return { ok: true, id };
  }

  // DELETE /agenda/configuracion/bloqueos/:id
  @RequierePermiso('AGE_CONFIGURAR')
  @Delete('bloqueos/:id')
  async desbloquear(
    @UsuarioActual() usuario: Usuario,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    exigirExito(
      await this.configurar.desbloquear(profesionalDe(usuario), id),
      'El bloqueo',
    );
    return { ok: true };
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
