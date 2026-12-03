// src/reservas/application/portal-reservas.service.ts
// Portal público: la clienta pide un turno sin cuenta, con uno o más
// servicios (la duración del turno es la suma de sus duraciones, RN-14).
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

  // Los días de la ventana, cada uno con sus horarios libres para los
  // servicios elegidos (uno o más)
  async disponibilidad(
    servicioIds: string[],
    ahora = new Date(),
  ): Promise<ResultadoOperacion<DiaLibre[]>> {
    const profesionalId = await this.repo.profesionalDelPortal();
    if (!profesionalId) return ResultadoOperacion.fallo([NO_DISPONIBLE]);
    const servicios = await this.servicios(profesionalId, servicioIds);
    if (!servicios) {
      return ResultadoOperacion.fallo(['Ese servicio no está disponible.']);
    }
    return ResultadoOperacion.ok(
      await this.calcular(
        profesionalId,
        { duracionMin: sumar(servicios) },
        ahora,
      ),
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
    const servicios = await this.servicios(profesionalId, pedido.servicioIds);
    if (!servicios) {
      return ResultadoOperacion.fallo(['Ese servicio no está disponible.']);
    }
    const duracionMin = sumar(servicios);

    // El horario tiene que seguir libre (alguien pudo tomarlo recién)
    const dias = await this.calcular(profesionalId, { duracionMin }, ahora);
    const libre = dias
      .find((d) => d.fecha === claveDia(pedido.fechaHora))
      ?.horarios.includes(claveHora(pedido.fechaHora));
    if (!libre) {
      return ResultadoOperacion.fallo([
        'Ese horario ya no está disponible. Elegí otro, por favor.',
      ]);
    }

    // RN-16: el teléfono identifica a la clienta. Si el número ya está
    // registrado, el turno va a esa ficha aunque haya escrito otro nombre.
    const cliente = await this.repo.buscarOCrearCliente(
      pedido.nombre,
      pedido.telefono,
    );

    // La misma clienta no pide dos turnos que se pisen (doble envío o
    // pedido repetido)
    const fin = new Date(pedido.fechaHora.getTime() + duracionMin * 60_000);
    const propios = await this.repo.ocupados(
      profesionalId,
      pedido.fechaHora,
      fin,
    );
    const repetido = propios.some(
      (o) =>
        o.clienteId === cliente.id &&
        o.inicio < fin &&
        o.inicio.getTime() + o.duracionMin * 60_000 >
          pedido.fechaHora.getTime(),
    );
    if (repetido) {
      return ResultadoOperacion.fallo([PEDIDO_REPETIDO]);
    }

    const resultado = await this.crearTurno.ejecutar({
      origen: 'cliente',
      profesionalId,
      clienteId: cliente.id,
      fechaHora: pedido.fechaHora,
      duracionMin,
      servicioIds: servicios.map((s) => s.id),
      observaciones: observacionesDelPedido(
        pedido.nombre,
        cliente.nombre,
        pedido.comentario,
      ),
    });
    if (!resultado.exito || !resultado.valor) {
      return ResultadoOperacion.fallo(resultado.errores);
    }
    const turno = resultado.valor;
    return ResultadoOperacion.ok({
      servicio: servicios.map((s) => s.nombre).join(' + '),
      fechaHora: turno.getFechaHora,
      duracionMin: turno.getDuracionMin,
      estado: turno.nombreEstado,
    });
  }

  // Desde la agenda (turno nuevo o reprogramar): los horarios libres para
  // cierta duración. Al reprogramar no se cuenta al propio turno.
  async horariosParaAgenda(
    profesionalId: string,
    duracionMin: number,
    excluirTurnoId?: string,
    ahora = new Date(),
  ): Promise<DiaLibre[]> {
    return this.calcular(profesionalId, { duracionMin }, ahora, excluirTurnoId);
  }

  // Los servicios elegidos, si todos se ofrecen; si alguno no, null
  private async servicios(
    profesionalId: string,
    ids: string[],
  ): Promise<ServicioPortal[] | null> {
    if (ids.length === 0) return null;
    const activos = await this.repo.serviciosActivos(profesionalId);
    const elegidos = ids.map((id) => activos.find((s) => s.id === id));
    return elegidos.every(Boolean) ? (elegidos as ServicioPortal[]) : null;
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

const sumar = (servicios: ServicioPortal[]) =>
  servicios.reduce((total, s) => total + s.duracionMin, 0);

export const PEDIDO_REPETIDO =
  'Ya pediste un turno para ese horario. Si querés cambiarlo, escribinos por WhatsApp.';

// Para comparar nombres sin importar mayúsculas, tildes ni espacios
const normalizarNombre = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

// Si pidió con un nombre distinto al de la ficha, se lo deja anotado para
// la profesional. En el portal no se muestra el nombre registrado: así nadie
// puede averiguar de quién es un número.
export function observacionesDelPedido(
  nombreEscrito: string,
  nombreRegistrado: string,
  comentario: string | null | undefined,
): string | undefined {
  const notas: string[] = [];
  if (normalizarNombre(nombreEscrito) !== normalizarNombre(nombreRegistrado)) {
    notas.push(`Pidió como: ${nombreEscrito.trim()}`);
  }
  if (comentario?.trim()) notas.push(comentario.trim());
  return notas.length > 0 ? notas.join(' · ') : undefined;
}
