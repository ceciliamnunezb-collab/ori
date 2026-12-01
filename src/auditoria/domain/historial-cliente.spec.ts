// Historia de los datos de una clienta (auditoría de datos personales).
import {
  describirCambioCliente,
  eventosCliente,
  type RegistroCliente,
} from './historial-cliente';

const sofi = { id: 'u-sofi', nombre: 'Sofía Paz' };

function registro(
  p: Partial<RegistroCliente> & Pick<RegistroCliente, 'operacion'>,
): RegistroCliente {
  return {
    id: '1',
    clienteId: 'c1',
    usuario: sofi,
    fecha: new Date('2026-11-30T13:00:00Z'),
    anteriores: null,
    nuevos: null,
    campos: [],
    ...p,
  };
}

describe('Historia de la clienta', () => {
  it('describe el alta con sus datos', () => {
    const [e] = eventosCliente([
      registro({
        operacion: 'ALTA',
        nuevos: {
          nombre: 'Aitana Gómez',
          telefono: '+5493415551234',
          email: null,
          cumple_dia: 14,
          cumple_mes: 5,
        },
      }),
    ]);
    expect(e.titulo).toBe('Clienta cargada');
    expect(e.usuario).toEqual(sofi);
    expect(e.lineas).toEqual([
      'Aitana Gómez, teléfono 341 555-1234',
      'Cumpleaños: 14 de mayo',
    ]);
  });

  it('muestra el teléfono anterior y el nuevo, legibles', () => {
    expect(
      describirCambioCliente(
        registro({
          operacion: 'MODIFICACION',
          anteriores: { telefono: '+5493415551234' },
          nuevos: { telefono: '+5493415559999' },
          campos: ['telefono'],
        }),
      ),
    ).toEqual(['Teléfono: 341 555-1234 → 341 555-9999']);
  });

  it('el cumpleaños (día y mes) se describe en una sola línea', () => {
    expect(
      describirCambioCliente(
        registro({
          operacion: 'MODIFICACION',
          anteriores: { cumple_dia: 14 },
          nuevos: { cumple_dia: 20, cumple_mes: 5 },
          campos: ['cumple_dia'],
        }),
      ),
    ).toEqual(['Cumpleaños: 14 de mayo → 20 de mayo']);
  });

  it('describe marcas y la baja', () => {
    expect(
      describirCambioCliente(
        registro({
          operacion: 'MODIFICACION',
          anteriores: { acepta_promociones: false, email: null },
          nuevos: { acepta_promociones: true, email: 'a@b.com' },
          campos: ['email', 'acepta_promociones'],
        }),
      ),
    ).toEqual(['Email: (vacío) → a@b.com', 'Acepta promociones: no → sí']);
    expect(
      describirCambioCliente(
        registro({
          operacion: 'BAJA',
          anteriores: { nombre: 'Rocío', telefono: '+5493417778899' },
        }),
      ),
    ).toEqual(['Se eliminó: Rocío, teléfono 341 777-8899']);
  });
});
