/* eslint-disable @typescript-eslint/require-await -- repositorio falso en memoria */
// ABM de servicios con un repositorio en memoria.
import { AdministrarServiciosService } from './administrar-servicios.service';
import type { DatosServicio, ServicioVista } from '../domain/servicio';
import type { ICatalogoServiciosRepository } from '../domain/servicio-repository.port';

class RepoEnMemoria implements ICatalogoServiciosRepository {
  servicios = new Map<string, DatosServicio & { profesionalId: string }>([
    [
      's-corte',
      {
        profesionalId: 'debi',
        nombre: 'Corte',
        descripcion: null,
        categoria: null,
        duracionMin: 40,
        precio: 15000,
        visibilidadPrecio: 'PUBLICO',
        diasSeguimiento: null,
        activo: true,
      },
    ],
  ]);
  turnos = new Map([['s-corte', 5]]);

  async listar(): Promise<ServicioVista[]> {
    return [];
  }
  async categorias() {
    return [];
  }
  async existe(profesionalId: string, id: string) {
    return this.servicios.get(id)?.profesionalId === profesionalId;
  }
  async existeNombre(profesionalId: string, nombre: string, salvoId?: string) {
    return [...this.servicios].some(
      ([id, s]) =>
        s.profesionalId === profesionalId &&
        s.nombre.toLowerCase() === nombre.toLowerCase() &&
        id !== salvoId,
    );
  }
  async crear(profesionalId: string, datos: DatosServicio) {
    this.servicios.set('s-nuevo', { ...datos, profesionalId });
    return 's-nuevo';
  }
  async actualizar(id: string, datos: DatosServicio) {
    this.servicios.set(id, { ...this.servicios.get(id)!, ...datos });
  }
  async cantidadDeTurnos(id: string) {
    return this.turnos.get(id) ?? 0;
  }
  async eliminar(id: string) {
    this.servicios.delete(id);
  }
}

function preparar() {
  const repo = new RepoEnMemoria();
  return { repo, servicio: new AdministrarServiciosService(repo) };
}

describe('ABM de servicios', () => {
  it('no repite el nombre de un servicio del mismo profesional', async () => {
    const { servicio } = preparar();
    const r = await servicio.crear('debi', {
      nombre: 'corte',
      duracionMin: 30,
    });
    expect(r.errores).toEqual(['Ya existe un servicio llamado "corte".']);
    expect(
      (await servicio.crear('otra', { nombre: 'Corte', duracionMin: 30 }))
        .exito,
    ).toBe(true);
  });

  it('desactivar un servicio con turnos se puede; eliminarlo no', async () => {
    const { repo, servicio } = preparar();
    const r = await servicio.modificar('debi', 's-corte', {
      nombre: 'Corte',
      duracionMin: 40,
      precio: 15000,
      activo: false,
    });
    expect(r?.exito).toBe(true);
    expect(repo.servicios.get('s-corte')!.activo).toBe(false);
    expect((await servicio.eliminar('debi', 's-corte'))?.errores[0]).toContain(
      'Desactivalo',
    );
  });

  it('no deja tocar un servicio de otro profesional', async () => {
    const { servicio } = preparar();
    expect(await servicio.eliminar('otra', 's-corte')).toBeNull();
  });
});
