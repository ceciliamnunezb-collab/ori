// Portal de reservas: el pedido de la clienta llega al caso de uso de
// turnos con origen "cliente" (Factory Method -> PENDIENTE)
import {
  PEDIDO_REPETIDO,
  PortalReservasService,
  observacionesDelPedido,
} from './portal-reservas.service';
import { ResultadoOperacion } from '../../turnos/application/resultado-operacion';
import { TurnoFactory } from '../../turnos/domain/turno.factory';
import type { CrearTurnoCommand } from '../../turnos/application/crear-turno.command';
import type { CrearTurnoUseCase } from '../../turnos/application/crear-turno.use-case';
import type { NegocioService } from '../../negocio/application/negocio.service';
import type { IPortalRepository } from '../domain/portal-repository.port';
import { fechaLocal, type Ocupado } from '../domain/horarios-libres';

const ahora = fechaLocal('2026-12-07', '08:00'); // lunes

function preparar(
  ocupados: Ocupado[] = [],
  nombreRegistrado = 'Valentina Gómez',
  maxSimultaneos = 1,
) {
  const clientes: string[] = [];
  const repo: IPortalRepository = {
    profesionalDelPortal: () => Promise.resolve('p1'),
    configuracion: () =>
      Promise.resolve({
        ventanaReservaDias: 30,
        intervaloTurnosMin: 30,
        maxSimultaneos,
      }),
    serviciosActivos: () =>
      Promise.resolve([
        {
          id: 's1',
          nombre: 'Corte',
          descripcion: null,
          esCombo: false,
          incluye: [],
          vigenteHasta: null,
          categoria: 'Peluquería',
          duracionMin: 60,
          precio: 15000,
          visibilidadPrecio: 'PUBLICO' as const,
        },
        {
          id: 's2',
          nombre: 'Brushing',
          descripcion: null,
          esCombo: false,
          incluye: [],
          vigenteHasta: null,
          categoria: 'Peinados',
          duracionMin: 30,
          precio: 9000,
          visibilidadPrecio: 'PUBLICO' as const,
        },
      ]),
    franjas: () =>
      Promise.resolve([
        { diaSemana: 1, horaInicio: '09:00', horaFin: '13:00' },
      ]),
    bloqueos: () => Promise.resolve([]),
    ocupados: () => Promise.resolve(ocupados),
    buscarOCrearCliente: (_nombre, telefono) => {
      clientes.push(telefono);
      return Promise.resolve({ id: 'c1', nombre: nombreRegistrado });
    },
  };
  const comandos: CrearTurnoCommand[] = [];
  const crearTurno = {
    ejecutar: (cmd: CrearTurnoCommand) => {
      comandos.push(cmd);
      return Promise.resolve(
        ResultadoOperacion.ok(TurnoFactory.desdeSolicitud(cmd)),
      );
    },
  } as unknown as CrearTurnoUseCase;
  const negocio = {
    consultar: () => Promise.resolve(null),
  } as unknown as NegocioService;
  return {
    servicio: new PortalReservasService(repo, negocio, crearTurno),
    comandos,
    clientes,
  };
}

const pedido = (cambios: Record<string, unknown> = {}) => ({
  servicioId: 's1',
  fechaHora: fechaLocal('2026-12-07', '10:00').toISOString(),
  nombre: 'Valentina Gómez',
  telefono: '341 555 1234',
  ...cambios,
});

describe('Pedir un turno desde el portal', () => {
  it('crea el turno con origen cliente: nace PENDIENTE', async () => {
    const { servicio, comandos, clientes } = preparar();
    const r = await servicio.pedir(pedido(), ahora);
    expect(r.exito).toBe(true);
    expect(r.valor?.estado).toBe('PENDIENTE');
    expect(comandos[0]).toMatchObject({
      origen: 'cliente',
      clienteId: 'c1',
      duracionMin: 60,
      servicioIds: ['s1'],
    });
    expect(clientes).toEqual(['+5493415551234']); // se busca por teléfono
  });

  it('rechaza un horario que ya se ocupó', async () => {
    const { servicio, comandos } = preparar([
      { inicio: fechaLocal('2026-12-07', '10:00'), duracionMin: 60 },
    ]);
    const r = await servicio.pedir(pedido(), ahora);
    expect(r.exito).toBe(false);
    expect(r.errores[0]).toContain('ya no está disponible');
    expect(comandos).toHaveLength(0);
  });

  it('rechaza un pedido repetido de la misma clienta que se pisa con otro suyo', async () => {
    // con lugar para 2: el horario está libre, pero el turno ya es suyo
    const { servicio, comandos } = preparar(
      [
        {
          clienteId: 'c1',
          inicio: fechaLocal('2026-12-07', '09:30'),
          duracionMin: 60,
        },
      ],
      'Valentina Gómez',
      2,
    );
    const r = await servicio.pedir(pedido(), ahora);
    expect(r.errores).toEqual([PEDIDO_REPETIDO]);
    expect(comandos).toHaveLength(0);
  });

  it('si el número es de otra clienta, el turno va a su ficha y se anota el nombre escrito', async () => {
    const { servicio, comandos } = preparar([], 'Julie London');
    const r = await servicio.pedir(
      pedido({ nombre: 'Carly Simon', comentario: 'Es para un casamiento' }),
      ahora,
    );
    expect(r.exito).toBe(true);
    expect(comandos[0]).toMatchObject({
      clienteId: 'c1',
      observaciones: 'Pidió como: Carly Simon · Es para un casamiento',
    });
  });

  it('rechaza un horario fuera de la atención', async () => {
    const { servicio } = preparar();
    const r = await servicio.pedir(
      pedido({ fechaHora: fechaLocal('2026-12-07', '12:30').toISOString() }),
      ahora,
    );
    expect(r.exito).toBe(false);
  });

  it('con varios servicios, el turno dura la suma y los lleva a todos', async () => {
    const { servicio, comandos } = preparar();
    const r = await servicio.pedir(
      pedido({ servicioId: undefined, servicioIds: ['s1', 's2'] }),
      ahora,
    );
    expect(r.valor?.servicio).toBe('Corte + Brushing');
    expect(comandos[0]).toMatchObject({
      duracionMin: 90,
      servicioIds: ['s1', 's2'],
    });
  });

  it('la disponibilidad de varios servicios usa la duración sumada', async () => {
    const { servicio } = preparar();
    const r = await servicio.disponibilidad(['s1', 's2'], ahora);
    // atiende 9 a 13: un turno de 90 min empieza a las 11:30 como muy tarde
    expect(r.valor?.[0].horarios.at(-1)).toBe('11:30');
  });

  it('rechaza un servicio que no está activo', async () => {
    const { servicio } = preparar();
    const r = await servicio.pedir(pedido({ servicioId: 'otro' }), ahora);
    expect(r.errores).toEqual(['Ese servicio no está disponible.']);
  });

  it('la disponibilidad trae los días de la ventana con sus horarios', async () => {
    const { servicio } = preparar();
    const r = await servicio.disponibilidad(['s1'], ahora);
    expect(r.valor?.[0]).toEqual({
      fecha: '2026-12-07',
      horarios: ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00'],
    });
    expect(r.valor).toHaveLength(31);
  });
});

describe('Horarios para reprogramar', () => {
  it('no cuenta al propio turno que se mueve', async () => {
    const { servicio } = preparar([
      {
        turnoId: 't1',
        inicio: fechaLocal('2026-12-07', '10:00'),
        duracionMin: 60,
      },
    ]);
    const dias = await servicio.horariosParaAgenda('p1', 60, 't1', ahora);
    expect(dias[0].horarios).toContain('10:00');
    const otros = await servicio.horariosParaAgenda('p1', 60, 'otro', ahora);
    expect(otros[0].horarios).not.toContain('10:00');
  });
});

describe('Notas del pedido', () => {
  it('no anota nada si el nombre coincide, sin importar tildes ni mayúsculas', () => {
    expect(
      observacionesDelPedido('valentina gomez', 'Valentina Gómez', null),
    ).toBeUndefined();
  });

  it('deja solo el comentario cuando el nombre coincide', () => {
    expect(
      observacionesDelPedido('Valentina Gómez', 'Valentina Gómez', ' Novia '),
    ).toBe('Novia');
  });
});
