// src/auditoria/application/consultar-auditoria.service.ts
// Consultas de auditoría (solo lectura): sesiones, cambios en turnos y la
// historia completa de un turno.
import { Inject, Injectable } from '@nestjs/common';
import { ResultadoOperacion } from '../../turnos/application/resultado-operacion';
import {
  agruparEventos,
  type EventoTurno,
  type Operacion,
} from '../domain/historial-turno';
import {
  eventosCliente,
  type EventoCliente,
} from '../domain/historial-cliente';
import {
  CONSULTA_AUDITORIA,
  type FiltrosAuditoria,
  type IConsultaAuditoria,
  type SesionVista,
  type TurnoResumen,
} from '../domain/consulta-auditoria.port';

export const MAX_DIAS_AUDITORIA = 366;
const RESULTADOS = [
  'EXITOSO',
  'CLAVE_INCORRECTA',
  'USUARIO_INEXISTENTE',
  'BLOQUEADO',
  'INACTIVO',
];
const OPERACIONES: Operacion[] = ['ALTA', 'MODIFICACION', 'BAJA'];

function validarPeriodo(f: FiltrosAuditoria): string[] {
  if (f.hasta <= f.desde)
    return ['La fecha "hasta" no puede ser anterior a "desde".'];
  if (
    (f.hasta.getTime() - f.desde.getTime()) / 86_400_000 >
    MAX_DIAS_AUDITORIA
  ) {
    return ['La auditoría se consulta de a un año como máximo.'];
  }
  return [];
}

@Injectable()
export class ConsultarAuditoriaService {
  constructor(
    @Inject(CONSULTA_AUDITORIA) private readonly consulta: IConsultaAuditoria,
  ) {}

  usuarios() {
    return this.consulta.usuarios();
  }

  async sesiones(
    f: FiltrosAuditoria & { resultado?: string },
  ): Promise<ResultadoOperacion<SesionVista[]>> {
    const errores = validarPeriodo(f);
    if (f.resultado && !RESULTADOS.includes(f.resultado)) {
      errores.push('El resultado no es válido.');
    }
    if (errores.length) return ResultadoOperacion.fallo(errores);
    return ResultadoOperacion.ok(await this.consulta.sesiones(f));
  }

  // Cambios de todos los turnos en un período, como eventos legibles, con
  // los datos del turno (clienta y fecha) para ubicarlo.
  async cambios(
    f: FiltrosAuditoria & { operacion?: string },
  ): Promise<
    ResultadoOperacion<(EventoTurno & { turno: TurnoResumen | null })[]>
  > {
    const errores = validarPeriodo(f);
    const operacion = (f.operacion || undefined) as Operacion | undefined;
    if (operacion && !OPERACIONES.includes(operacion)) {
      errores.push('El tipo de cambio no es válido.');
    }
    if (errores.length) return ResultadoOperacion.fallo(errores);

    const registros = await this.consulta.registros({ ...f, operacion });
    const eventos = agruparEventos(
      registros,
      await this.consulta.nombresDeServicios(),
    ).reverse(); // lo más nuevo primero
    const turnos = new Map(
      (
        await this.consulta.turnos([...new Set(eventos.map((e) => e.turnoId))])
      ).map((t) => [t.id, t]),
    );
    return ResultadoOperacion.ok(
      eventos.map((e) => ({ ...e, turno: turnos.get(e.turnoId) ?? null })),
    );
  }

  // Historia completa de un turno, de su alta a hoy (null si nunca existió)
  async historial(turnoId: string): Promise<ResultadoOperacion<{
    turno: TurnoResumen | null;
    eventos: EventoTurno[];
  }> | null> {
    const registros = await this.consulta.registrosDeTurno(turnoId);
    const [turno] = await this.consulta.turnos([turnoId]);
    if (!registros.length && !turno) return null;
    return ResultadoOperacion.ok({
      turno: turno ?? null,
      eventos: agruparEventos(
        registros,
        await this.consulta.nombresDeServicios(),
      ),
    });
  }

  // Cambios en los datos de las clientas en un período (lo más nuevo primero),
  // con el nombre actual de cada una para ubicarla.
  async cambiosClientes(
    f: FiltrosAuditoria & { operacion?: string },
  ): Promise<
    ResultadoOperacion<(EventoCliente & { clienta: string | null })[]>
  > {
    const errores = validarPeriodo(f);
    const operacion = (f.operacion || undefined) as Operacion | undefined;
    if (operacion && !OPERACIONES.includes(operacion)) {
      errores.push('El tipo de cambio no es válido.');
    }
    if (errores.length) return ResultadoOperacion.fallo(errores);
    const eventos = eventosCliente(
      await this.consulta.registrosClientes({ ...f, operacion }),
    );
    const nombres = await this.consulta.nombresDeClientes([
      ...new Set(eventos.map((e) => e.clienteId)),
    ]);
    return ResultadoOperacion.ok(
      eventos.map((e) => ({ ...e, clienta: nombres.get(e.clienteId) ?? null })),
    );
  }

  // Historia completa de los datos de una clienta (null si no hay registros)
  async historialCliente(
    clienteId: string,
  ): Promise<ResultadoOperacion<EventoCliente[]> | null> {
    const registros = await this.consulta.registrosDeCliente(clienteId);
    const existe =
      (await this.consulta.nombresDeClientes([clienteId])).size > 0;
    if (!registros.length && !existe) return null;
    return ResultadoOperacion.ok(eventosCliente(registros));
  }
}
