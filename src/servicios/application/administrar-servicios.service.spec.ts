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
        esCombo: false,
        incluye: [],
        vigenteDesde: null,
        vigenteHasta: null,
      },
    ],
    [
      's-color',
      {
        profesionalId: 'debi',
        nombre: 'Color',
        descripcion: null,
        categoria: null,
        duracionMin: 90,
        precio: 60000,
        visibilidadPrecio: 'PUBLICO',
        diasSeguimiento: null,
        activo: true,
        esCombo: false,
        incluye: [],
        vigenteDesde: null,
        vigenteHasta: null,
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
  async esCombo(id: string) {
    return this.servicios.get(id)?.esCombo ?? false;
  }
  async tipos(profesionalId: string, ids: string[]) {
    return ids
      .filter((id) => this.servicios.get(id)?.profesionalId === profesionalId)
      .map((id) => ({ id, esCombo: this.servicios.get(id)!.esCombo }));
  }
  async combosQueIncluyen(id: string) {
    return [...this.servicios.values()]
      .filter((s) => s.incluye.includes(id))
      .map((s) => s.nombre);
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

  describe('combos', () => {
    const combo = {
      nombre: 'Combo Diciembre',
      esCombo: true,
      incluye: ['s-color', 's-corte'],
      duracionMin: 130,
      precio: 65000,
    };

    it('crea un combo con servicios del mismo profesional', async () => {
      const { repo, servicio } = preparar();
      const r = await servicio.crear('debi', combo);
      expect(r.exito).toBe(true);
      expect(repo.servicios.get('s-nuevo')!.incluye).toEqual([
        's-color',
        's-corte',
      ]);
    });

    it('no acepta servicios de otro profesional ni otro combo adentro', async () => {
      const { repo, servicio } = preparar();
      expect((await servicio.crear('otra', combo)).errores).toEqual([
        'Alguno de los servicios del combo no existe.',
      ]);
      await servicio.crear('debi', combo);
      const r = await servicio.crear('debi', {
        ...combo,
        nombre: 'Combo doble',
        incluye: ['s-nuevo', 's-corte'],
      });
      expect(r.errores).toEqual(['Un combo no puede incluir otro combo.']);
      expect(repo.servicios.has('s-nuevo')).toBe(true);
    });

    it('un servicio incluido en un combo no se elimina', async () => {
      const { repo, servicio } = preparar();
      await servicio.crear('debi', combo);
      repo.turnos.delete('s-corte');
      expect(
        (await servicio.eliminar('debi', 's-color'))?.errores[0],
      ).toContain('el combo "Combo Diciembre"');
    });

    it('al modificar, el tipo (simple o combo) no cambia', async () => {
      const { repo, servicio } = preparar();
      await servicio.modificar('debi', 's-corte', {
        nombre: 'Corte',
        duracionMin: 40,
        precio: 15000,
        esCombo: true,
        incluye: ['s-color', 's-corte'],
      });
      expect(repo.servicios.get('s-corte')!.esCombo).toBe(false);
      expect(repo.servicios.get('s-corte')!.incluye).toEqual([]);
    });
  });
});
