// Historia del turno: de los registros de los triggers a eventos legibles.
import {
  agruparEventos,
  describirRegistro,
  fechaLegible,
  type RegistroAuditoria,
} from './historial-turno';

const sofi = { id: 'u-sofi', nombre: 'Sofía Paz' };
const debi = { id: 'u-debi', nombre: 'Débora Rinaldo' };
const servicios = new Map([
  ['s-corte', 'Corte'],
  ['s-peinado', 'Peinado'],
]);

let secuencia = 0;
function registro(
  parcial: Partial<RegistroAuditoria> &
    Pick<RegistroAuditoria, 'entidad' | 'operacion'>,
): RegistroAuditoria {
  secuencia++;
  return {
    id: String(secuencia),
    turnoId: 't1',
    usuario: sofi,
    fecha: new Date('2026-11-30T13:12:00Z'),
    transaccion: '100',
    anteriores: null,
    nuevos: null,
    campos: [],
    ...parcial,
  };
}

// Lo que dejan los triggers al dar un turno con dos servicios
const alta = [
  registro({
    entidad: 'TURNO',
    operacion: 'ALTA',
    nuevos: {
      id: 't1',
      fecha_hora: '2026-12-02T14:00:00',
      duracion_min: 70,
      estado: 'PENDIENTE',
      observaciones: null,
    },
  }),
  registro({
    entidad: 'SERVICIO',
    operacion: 'ALTA',
    nuevos: { servicio_id: 's-corte', duracion_aplicada_min: 40 },
  }),
  registro({
    entidad: 'SERVICIO',
    operacion: 'ALTA',
    nuevos: { servicio_id: 's-peinado', duracion_aplicada_min: 30 },
  }),
];

const confirmacion = registro({
  entidad: 'TURNO',
  operacion: 'MODIFICACION',
  usuario: debi,
  fecha: new Date('2026-11-30T18:40:00Z'),
  transaccion: '101',
  anteriores: { estado: 'PENDIENTE' },
  nuevos: { estado: 'CONFIRMADO' },
  campos: ['estado'],
});

// Al cobrar: alta del cobro, turno completado y precios congelados
const cobro = [
  registro({
    entidad: 'COBRO',
    operacion: 'ALTA',
    usuario: debi,
    fecha: new Date('2026-12-02T15:05:00Z'),
    transaccion: '102',
    nuevos: {
      importe: 23000,
      importe_sugerido: 15000,
      medio_pago: 'TRANSFERENCIA',
      transferencia_verificada: true,
    },
  }),
  registro({
    entidad: 'TURNO',
    operacion: 'MODIFICACION',
    usuario: debi,
    fecha: new Date('2026-12-02T15:05:00Z'),
    transaccion: '102',
    anteriores: { estado: 'CONFIRMADO' },
    nuevos: { estado: 'COMPLETADO' },
    campos: ['estado'],
  }),
  registro({
    entidad: 'SERVICIO',
    operacion: 'MODIFICACION',
    usuario: debi,
    fecha: new Date('2026-12-02T15:05:00Z'),
    transaccion: '102',
    anteriores: { servicio_id: 's-peinado', precio_aplicado: null },
    nuevos: { servicio_id: 's-peinado', precio_aplicado: 8000 },
    campos: ['precio_aplicado'],
  }),
];

describe('Historia del turno', () => {
  it('agrupa cada operación en un evento, con quién y qué cambió', () => {
    const eventos = agruparEventos(
      [...alta, confirmacion, ...cobro],
      servicios,
    );
    expect(eventos.map((e) => [e.titulo, e.usuario?.nombre])).toEqual([
      ['Turno dado', 'Sofía Paz'],
      ['Turno confirmado', 'Débora Rinaldo'],
      ['Cobro registrado', 'Débora Rinaldo'],
    ]);
    expect(eventos[0].lineas).toEqual([
      'Turno para el 2/12/2026, 11:00, 70 min, en estado Pendiente',
      'Servicio: Corte, 40 min',
      'Servicio: Peinado, 30 min',
    ]);
    expect(eventos[1].lineas).toEqual(['Estado: Pendiente → Confirmado']);
  });

  it('en el cobro, primero el turno, después los precios y al final el cobro', () => {
    const [evento] = agruparEventos(cobro, servicios);
    expect(evento.lineas).toEqual([
      'Estado: Confirmado → Completado',
      'Precio de Peinado: $ 8.000',
      'Cobro de $ 23.000 en transferencia',
      'Importe sugerido: $ 15.000',
      'Transferencia verificada',
    ]);
  });

  it('los cambios del sistema (sin usuario) quedan sin nombre', () => {
    const [evento] = agruparEventos(
      [{ ...confirmacion, usuario: null }],
      servicios,
    );
    expect(evento.usuario).toBeNull();
  });

  it('describe una reprogramación y un cambio de observaciones', () => {
    const r = registro({
      entidad: 'TURNO',
      operacion: 'MODIFICACION',
      anteriores: { fecha_hora: '2026-12-02T14:00:00', observaciones: null },
      nuevos: { fecha_hora: '2026-12-03T17:30:00', observaciones: 'Trae foto' },
      campos: ['fecha_hora', 'observaciones'],
    });
    expect(describirRegistro(r, servicios)).toEqual([
      'Fecha: 2/12/2026, 11:00 → 3/12/2026, 14:30',
      'Observaciones: (vacío) → «Trae foto»',
    ]);
    expect(agruparEventos([r], servicios)[0].titulo).toBe('Turno reprogramado');
  });

  it('describe bajas y servicios que ya no existen', () => {
    expect(
      describirRegistro(
        registro({
          entidad: 'SERVICIO',
          operacion: 'BAJA',
          anteriores: { servicio_id: 's-borrado' },
        }),
        servicios,
      ),
    ).toEqual(['Se quitó el servicio servicio eliminado']);
    expect(
      describirRegistro(
        registro({ entidad: 'TURNO', operacion: 'BAJA' }),
        servicios,
      ),
    ).toEqual(['Se eliminó el turno']);
  });
});

describe('Fechas de la base', () => {
  it('se leen como UTC y se muestran en hora de Argentina', () => {
    expect(fechaLegible('2026-12-02T14:00:00')).toBe('2/12/2026, 11:00');
    expect(fechaLegible('2026-12-02T14:00:00+00:00')).toBe('2/12/2026, 11:00');
    expect(fechaLegible(null)).toBe('—');
  });
});
