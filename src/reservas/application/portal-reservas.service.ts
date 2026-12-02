// src/reservas/application/portal-reservas.service.ts
// Portal público: la clienta pide un turno sin cuenta.
// El turno lo crea el mismo caso de uso que la agenda, con origen "cliente":
// el Factory Method lo hace nacer PENDIENTE y el validador (Strategy) aplica
// las mismas reglas que a cualquier turno.
import { Inject, Injectable } from '@nestjs/common';
import { CrearTurnoUseCase } from '../../turnos/application/crear-turno.use-case';
import { ResultadoOperacion } from '../../turnos/application/resultado-operacion';
import { NegocioService } from '../../negocio/application/negocio.service';
import {
  claveDia,
  claveHora,
  horariosLibres,
  type DiaLibre,
} from '../domain/horarios-libres';
import { validarPedido } from '../domain/pedido';
import {
  PORTAL_REPOSITORY,
  type IPortalRepository,
  type ServicioPortal,
} from '../domain/portal-repository.port';

const NO_DISPONIBLE = 'Las reservas no están disponibles en este momento.';

export interface TurnoPedido {
  servicio: string;
  fechaHora: Date;
  duracionMin: number;
  estado: string;
}

@Injectable()
export class PortalReservasService {
  constructor(
    @Inject(PORTAL_REPOSITORY) private readonly repo: IPortalRepository,
    private readonly negocio: NegocioService,
    private readonly crearTurno: CrearTurnoUseCase,
  ) {}

  // Lo que la página necesita para arrancar: el negocio, sus servicios y
  // cuántos días para adelante se puede reservar
  async portal() {
    const profesionalId = await this.repo.profesionalDelPortal();
    if (!profesionalId) return ResultadoOperacion.fallo<never>([NO_DISPONIBLE]);
    const [negocio, servicios, config] = await Promise.all([
      this.negocio.consultar(profesionalId),
      this.repo.serviciosActivos(profesionalId),
      this.repo.configuracion(profesionalId),
    ]);
    return ResultadoOperacion.ok({
      negocio: negocio?.exito ? negocio.valor : null,
      servicios,
      ventanaReservaDias: config.ventanaReservaDias,
    });
  }

  // Los días de la ventana, cada uno con sus horarios libres para el servicio
  async disponibilidad(
    servicioId: string,
    ahora = new Date(),
  ): Promise<ResultadoOperacion<DiaLibre[]>> {
    const profesionalId = await this.repo.profesionalDelPortal();
    if (!profesionalId) return ResultadoOperacion.fallo([NO_DISPONIBLE]);
    const servicio = await this.servicio(profesionalId, servicioId);
    if (!servicio) {
      return ResultadoOperacion.fallo(['Ese servicio no está disponible.']);
    }
    return ResultadoOperacion.ok(
      await this.calcular(profesionalId, servicio, ahora),
    );
  }

  async pedir(
    entrada: Record<string, unknown>,
    ahora = new Date(),
  ): Promise<ResultadoOperacion<TurnoPedido>> {
    const { pedido, errores } = validarPedido(entrada);
    if (!pedido) return ResultadoOperacion.fallo(errores);

    const profesionalId = await this.repo.profesionalDelPortal();
    if (!profesionalId) return ResultadoOperacion.fallo([NO_DISPONIBLE]);
    const servicio = await this.servicio(profesionalId, pedido.servicioId);
    if (!servicio) {
      return ResultadoOperacion.fallo(['Ese servicio no está disponible.']);
    }

    // El horario tiene que seguir libre (alguien pudo tomarlo recién)
    const dias = await this.calcular(profesionalId, servicio, ahora);
    const libre = dias
      .find((d) => d.fecha === claveDia(pedido.fechaHora))
      ?.horarios.includes(claveHora(pedido.fechaHora));
    if (!libre) {
      return ResultadoOperacion.fallo([
        'Ese horario ya no está disponible. Elegí otro, por favor.',
      ]);
    }

    const clienteId = await this.repo.buscarOCrearCliente(
      pedido.nombre,
      pedido.telefono,
    );
    const resultado = await this.crearTurno.ejecutar({
      origen: 'cliente',
      profesionalId,
      clienteId,
      fechaHora: pedido.fechaHora,
      duracionMin: servicio.duracionMin,
      servicioIds: [servicio.id],
      observaciones: pedido.comentario ?? undefined,
    });
    if (!resultado.exito || !resultado.valor) {
      return ResultadoOperacion.fallo(resultado.errores);
    }
    const turno = resultado.valor;
    return ResultadoOperacion.ok({
      servicio: servicio.nombre,
      fechaHora: turno.getFechaHora,
      duracionMin: turno.getDuracionMin,
      estado: turno.nombreEstado,
    });
  }

  // Para reprogramar desde la agenda: los horarios libres de un turno de
  // cierta duración, sin contar al propio turno (que se va a mover)
  async horariosParaReprogramar(
    profesionalId: string,
    duracionMin: number,
    excluirTurnoId: string,
    ahora = new Date(),
  ): Promise<DiaLibre[]> {
    return this.calcular(profesionalId, { duracionMin }, ahora, excluirTurnoId);
  }

  private async servicio(
    profesionalId: string,
    servicioId: string,
  ): Promise<ServicioPortal | undefined> {
    const servicios = await this.repo.serviciosActivos(profesionalId);
    return servicios.find((s) => s.id === servicioId);
  }

  private async calcular(
    profesionalId: string,
    servicio: Pick<ServicioPortal, 'duracionMin'>,
    ahora: Date,
    excluirTurnoId?: string,
  ): Promise<DiaLibre[]> {
    const config = await this.repo.configuracion(profesionalId);
    const hasta = new Date(ahora);
    hasta.setDate(hasta.getDate() + config.ventanaReservaDias + 1);
    const [franjas, bloqueos, ocupados] = await Promise.all([
      this.repo.franjas(profesionalId),
      this.repo.bloqueos(profesionalId, ahora, hasta),
      this.repo.ocupados(profesionalId, ahora, hasta),
    ]);
    return horariosLibres({
      ahora,
      ventanaDias: config.ventanaReservaDias,
      intervaloMin: config.intervaloTurnosMin,
      duracionMin: servicio.duracionMin,
      maxSimultaneos: config.maxSimultaneos,
      franjas,
      bloqueos,
      // al reprogramar, el propio turno no ocupa lugar
      ocupados: excluirTurnoId
        ? ocupados.filter((o) => o.turnoId !== excluirTurnoId)
        : ocupados,
    });
  }
}
