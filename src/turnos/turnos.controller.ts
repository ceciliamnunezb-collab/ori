// src/turnos/turnos.controller.ts
import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { CrearTurnoUseCase } from './application/crear-turno.use-case';
import { RegistrarDetalleServicioUseCase } from './application/registrar-detalle-servicio.use-case';
import {
  CrearTurnoCommand,
  OrigenTurno,
} from './application/crear-turno.command';
import {
  CancelarTurnoUseCase,
  ConfirmarTurnoUseCase,
  ReprogramarTurnoUseCase,
  RechazarTurnoUseCase,
  RegistrarInasistenciaUseCase,
} from './application/transiciones-turno.use-case';
import { exigirExito, leerFecha } from '../comun/respuestas-http';
import { RequierePermiso } from '../seguridad/presentation/decoradores';

// Forma del JSON que llega por HTTP. Todo lo que viaja por la red es texto:
// por eso fechaHora entra como string y se convierte a Date más abajo.
interface CrearTurnoBody {
  origen: OrigenTurno;
  profesionalId: string;
  clienteId: string;
  fechaHora: string;
  duracionMin: number;
  observaciones?: string;
  servicioIds?: string[]; // Iteración 2: multi-servicio (RN-14)
}

@Controller('turnos') // todas las rutas de este controller cuelgan de /turnos
export class TurnosController {
  constructor(
    private readonly crearTurno: CrearTurnoUseCase,
    private readonly confirmarTurno: ConfirmarTurnoUseCase,
    private readonly reprogramarTurno: ReprogramarTurnoUseCase,
    private readonly cancelarTurno: CancelarTurnoUseCase,
    private readonly rechazarTurno: RechazarTurnoUseCase,
    private readonly registrarInasistencia: RegistrarInasistenciaUseCase,
    private readonly detalleServicio: RegistrarDetalleServicioUseCase,
  ) {}

  @RequierePermiso('TUR_CREAR')
  @Post() // responde a POST /turnos
  @HttpCode(HttpStatus.CREATED) // 201 cuando sale bien
  async crear(@Body() body: CrearTurnoBody) {
    // 1. Traducir el JSON entrante a un CrearTurnoCommand.
    //    PENDIENTE (zona horaria UTC-3): este new Date() es "el borde".
    //    Acá es donde habrá que interpretar la fecha como hora de Rosario.
    const cmd: CrearTurnoCommand = {
      origen: body.origen,
      profesionalId: body.profesionalId,
      clienteId: body.clienteId,
      fechaHora: new Date(body.fechaHora),
      duracionMin: body.duracionMin,
      observaciones: body.observaciones,
      servicioIds: body.servicioIds,
    };

    // 2. Ejecutar el caso de uso (acá vive toda la lógica).
    const resultado = await this.crearTurno.ejecutar(cmd);

    // 3. Traducir el resultado a una respuesta HTTP.
    if (!resultado.exito) {
      // Validación fallida = el cliente pidió algo no agendable
      return {
        ok: false,
        errores: resultado.errores,
      };
    }

    // Turno creado -> 201 con el turno
    return {
      ok: true,
      turno: resultado.valor!.aVista(),
    };
  }

  // --- Iteración 2: ciclo de vida del turno ---

  @RequierePermiso('TUR_CONFIRMAR')
  @Post(':id/confirmar') // RN-03, RN-13: revalida antes de confirmar
  @HttpCode(HttpStatus.OK)
  async confirmar(@Param('id', ParseUUIDPipe) id: string) {
    const turno = exigirExito(
      await this.confirmarTurno.ejecutar(id),
      'El turno',
    );
    return { ok: true, turno: turno.aVista() };
  }

  // POST /turnos/:id/reprogramar { "fechaHora": "2026-12-04T14:00:00-03:00" }
  @RequierePermiso('TUR_REPROGRAMAR')
  @Post(':id/reprogramar')
  @HttpCode(HttpStatus.OK)
  async reprogramar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { fechaHora?: string },
  ) {
    const fecha = leerFecha(body?.fechaHora, 'fechaHora');
    if (!fecha) {
      throw new BadRequestException({
        ok: false,
        errores: ['Elegí el día y la hora nuevos.'],
      });
    }
    const turno = exigirExito(
      await this.reprogramarTurno.ejecutar(id, fecha),
      'El turno',
    );
    return { ok: true, turno: turno.aVista() };
  }

  @RequierePermiso('TUR_CANCELAR')
  @Post(':id/cancelar') // RN-21
  @HttpCode(HttpStatus.OK)
  async cancelar(@Param('id', ParseUUIDPipe) id: string) {
    const turno = exigirExito(
      await this.cancelarTurno.ejecutar(id),
      'El turno',
    );
    return { ok: true, turno: turno.aVista() };
  }

  @RequierePermiso('TUR_RECHAZAR')
  @Post(':id/rechazar') // RN-21
  @HttpCode(HttpStatus.OK)
  async rechazar(@Param('id', ParseUUIDPipe) id: string) {
    const turno = exigirExito(
      await this.rechazarTurno.ejecutar(id),
      'El turno',
    );
    return { ok: true, turno: turno.aVista() };
  }

  @RequierePermiso('TUR_INASISTENCIA')
  @Post(':id/inasistencia') // RN-26, RN-31
  @HttpCode(HttpStatus.OK)
  async inasistencia(@Param('id', ParseUUIDPipe) id: string) {
    const turno = exigirExito(
      await this.registrarInasistencia.ejecutar(id),
      'El turno',
    );
    return { ok: true, turno: turno.aVista() };
  }

  // RN-22: qué se hizo en un turno completado (fórmula, productos, cambios).
  // Lo puede anotar quien registra cobros (la profesional).
  @RequierePermiso('COB_REGISTRAR')
  @Put(':id/detalle-servicio')
  async registrarDetalle(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { detalle: string },
  ) {
    exigirExito(
      await this.detalleServicio.ejecutar(id, body?.detalle ?? ''),
      'El turno',
    );
    return { ok: true };
  }
}
