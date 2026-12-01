/* eslint-disable @typescript-eslint/require-await -- repositorio falso en memoria */
// ABM de clientes con un repositorio en memoria.
import { AdministrarClientesService } from './administrar-clientes.service';
import type { ClienteVista, DatosCliente } from '../domain/cliente';
import type { IClienteRepository } from '../domain/cliente-repository.port';

class RepoEnMemoria implements IClienteRepository {
  clientes = new Map<string, DatosCliente>([
    [
      'c-vale',
      {
        nombre: 'Valentina Ruiz',
        telefono: '+5493411234567',
        email: null,
        cumpleDia: null,
        cumpleMes: null,
        esHabitual: true,
        aceptaPromociones: false,
      },
    ],
  ]);
  turnos = new Map([['c-vale', 3]]);

  async listar(): Promise<ClienteVista[]> {
    return [...this.clientes].map(([id, d]) => ({
      id,
      ...d,
      cantidadTurnos: this.turnos.get(id) ?? 0,
      ultimoTurno: null,
    }));
  }
  async existe(id: string) {
    return this.clientes.has(id);
  }
  async duenoDelTelefono(telefono: string, salvoId?: string) {
    const [id] =
      [...this.clientes].find(
        ([i, d]) => d.telefono === telefono && i !== salvoId,
      ) ?? [];
    return id ?? null;
  }
  async crear(datos: DatosCliente) {
    this.clientes.set('c-nueva', datos);
    return 'c-nueva';
  }
  async actualizar(id: string, datos: DatosCliente) {
    this.clientes.set(id, datos);
  }
  async cantidadDeTurnos(id: string) {
    return this.turnos.get(id) ?? 0;
  }
  async eliminar(id: string) {
    this.clientes.delete(id);
  }
  async historial() {
    return [];
  }
}

function preparar() {
  const repo = new RepoEnMemoria();
  return { repo, servicio: new AdministrarClientesService(repo) };
}

describe('ABM de clientes', () => {
  it('crea la clienta con el teléfono normalizado', async () => {
    const { repo, servicio } = preparar();
    const r = await servicio.crear({
      nombre: ' Aitana Gómez ',
      telefono: '0341 15 555-1234',
      email: 'AITANA@mail.com',
    });
    expect(r.exito).toBe(true);
    expect(repo.clientes.get('c-nueva')).toMatchObject({
      nombre: 'Aitana Gómez',
      telefono: '+5493415551234',
      email: 'aitana@mail.com',
    });
  });

  it('no permite dos clientas con el mismo número escrito distinto (RN-16)', async () => {
    const { servicio } = preparar();
    const r = await servicio.crear({
      nombre: 'Otra',
      telefono: '+54 9 341 123 4567',
    });
    expect(r.errores).toEqual([
      'Ya hay una clienta con el teléfono +5493411234567.',
    ]);
  });

  it('al modificar puede conservar su propio teléfono', async () => {
    const { servicio } = preparar();
    const r = await servicio.modificar('c-vale', {
      nombre: 'Vale Ruiz',
      telefono: '341 123 4567',
    });
    expect(r?.exito).toBe(true);
  });

  it('valida el email y el cumpleaños (día y mes, sin año)', async () => {
    const { servicio } = preparar();
    const r = await servicio.crear({
      nombre: 'X',
      telefono: '341 555 0000',
      email: 'sin-arroba',
      cumpleDia: 31,
      cumpleMes: 4,
    });
    expect(r.errores).toEqual([
      'El email no es válido.',
      'El cumpleaños no es una fecha válida.',
    ]);
    const soloDia = await servicio.crear({
      nombre: 'X',
      telefono: '341 555 0000',
      cumpleDia: 14,
    });
    expect(soloDia.errores).toEqual([
      'Para el cumpleaños, indicá el día y el mes.',
    ]);
  });

  it('acepta un cumpleaños el 29 de febrero', async () => {
    const { repo, servicio } = preparar();
    const r = await servicio.crear({
      nombre: 'Lía',
      telefono: '341 555 0000',
      cumpleDia: '29',
      cumpleMes: '2',
    });
    expect(r.exito).toBe(true);
    expect(repo.clientes.get('c-nueva')).toMatchObject({
      cumpleDia: 29,
      cumpleMes: 2,
    });
  });

  it('no elimina una clienta con turnos', async () => {
    const { repo, servicio } = preparar();
    const r = await servicio.eliminar('c-vale');
    expect(r?.errores[0]).toContain('3 turnos');
    expect(repo.clientes.has('c-vale')).toBe(true);
  });

  it('null si la clienta no existe', async () => {
    const { servicio } = preparar();
    expect(await servicio.eliminar('nadie')).toBeNull();
    expect(
      await servicio.modificar('nadie', {
        nombre: 'x',
        telefono: '3415551234',
      }),
    ).toBeNull();
  });
});
