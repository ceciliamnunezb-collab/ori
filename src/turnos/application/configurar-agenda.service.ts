// src/turnos/application/configurar-agenda.service.ts
// Casos de uso de la configuración de la agenda (solo el Administrador):
// turnos simultáneos, horario de atención y fechas bloqueadas.
import { Inject, Injectable } from '@nestjs/common';
import {
  validarBloqueo,
  validarFranjas,
  validarMaxSimultaneos,
  type Franja,
  type NuevoBloqueo,
} from '../domain/configuracion/configuracion-agenda';
import type {
  ConfiguracionAgenda,
  IConfiguracionAgendaRepository,
} from '../domain/puertos/configuracion-agenda.port';
import { ResultadoOperacion } from './resultado-operacion';

// "2026-11-30" en la hora local del servidor
export function fechaDeHoy(ahora = new Date()): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}`;
}

@Injectable()
export class ConfigurarAgendaService {
  constructor(
    @Inject('IConfiguracionAgendaRepository')
    private readonly repo: IConfiguracionAgendaRepository,
  ) {}

  // null = el profesional no existe (404)
  async obtener(
    profesionalId: string,
  ): Promise<ResultadoOperacion<ConfiguracionAgenda> | null> {
    const config = await this.repo.obtener(profesionalId, fechaDeHoy());
    return config ? ResultadoOperacion.ok(config) : null;
  }

  async cambiarMaxSimultaneos(
    profesionalId: string,
    max: unknown,
  ): Promise<ResultadoOperacion<number>> {
    const errores = validarMaxSimultaneos(max);
    if (errores.length) return ResultadoOperacion.fallo(errores);
    await this.repo.guardarMaxSimultaneos(profesionalId, max as number);
    return ResultadoOperacion.ok(max as number);
  }

  async cambiarHorario(
    profesionalId: string,
    franjas: Franja[],
  ): Promise<ResultadoOperacion<Franja[]>> {
    if (!Array.isArray(franjas)) {
      return ResultadoOperacion.fallo(['Falta la lista de franjas.']);
    }
    const errores = validarFranjas(franjas);
    if (errores.length) return ResultadoOperacion.fallo(errores);
    await this.repo.reemplazarFranjas(profesionalId, franjas);
    return ResultadoOperacion.ok(franjas);
  }

  async bloquear(
    profesionalId: string,
    bloqueo: NuevoBloqueo,
  ): Promise<ResultadoOperacion<string>> {
    const errores = validarBloqueo(bloqueo, fechaDeHoy());
    if (errores.length) return ResultadoOperacion.fallo(errores);
    const id = await this.repo.agregarBloqueo(profesionalId, {
      ...bloqueo,
      motivo: bloqueo.motivo.trim(),
    });
    return ResultadoOperacion.ok(id);
  }

  // null = el bloqueo no existe o es de otro profesional (404)
  async desbloquear(
    profesionalId: string,
    id: string,
  ): Promise<ResultadoOperacion<boolean> | null> {
    return (await this.repo.eliminarBloqueo(profesionalId, id))
      ? ResultadoOperacion.ok(true)
      : null;
  }
}
