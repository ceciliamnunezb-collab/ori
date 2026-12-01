// Servicio de configuración de la agenda con un repositorio en memoria.
/* eslint-disable @typescript-eslint/require-await -- repositorio falso en memoria */
import {
  ConfigurarAgendaService,
  fechaDeHoy,
} from './configurar-agenda.service';
import type {
  Bloqueo,
  IConfiguracionAgendaRepository,
} from '../domain/puertos/configuracion-agenda.port';
import type {
  Franja,
  NuevoBloqueo,
} from '../domain/configuracion/configuracion-agenda';

class RepoEnMemoria implements IConfiguracionAgendaRepository {
  max = 1;
  franjas: Franja[] = [];
  bloqueos: (Bloqueo & { profesionalId: string })[] = [];

  async obtener(profesionalId: string) {
    if (profesionalId !== 'debi') return null;
    return {
      maxSimultaneos: this.max,
      franjas: this.franjas,
      bloqueos: this.bloqueos.filter((b) => b.profesionalId === profesionalId),
    };
  }
  async guardarMaxSimultaneos(_: string, max: number) {
    this.max = max;
  }
  async reemplazarFranjas(_: string, franjas: Franja[]) {
    this.franjas = franjas;
  }
  async agregarBloqueo(profesionalId: string, b: NuevoBloqueo) {
    const id = `b${this.bloqueos.length + 1}`;
    this.bloqueos.push({ ...b, id, profesionalId });
    return id;
  }
  async eliminarBloqueo(profesionalId: string, id: string) {
    const antes = this.bloqueos.length;
    this.bloqueos = this.bloqueos.filter(
      (b) => !(b.id === id && b.profesionalId === profesionalId),
    );
    return this.bloqueos.length < antes;
  }
}

function preparar() {
  const repo = new RepoEnMemoria();
  return { repo, servicio: new ConfigurarAgendaService(repo) };
}

describe('ConfigurarAgendaService', () => {
  it('cambia los turnos simultáneos solo con un valor válido', async () => {
    const { repo, servicio } = preparar();
    expect((await servicio.cambiarMaxSimultaneos('debi', 3)).exito).toBe(true);
    expect(repo.max).toBe(3);
    expect((await servicio.cambiarMaxSimultaneos('debi', 0)).exito).toBe(false);
    expect(repo.max).toBe(3); // no se tocó
  });

  it('no guarda un horario con franjas superpuestas', async () => {
    const { repo, servicio } = preparar();
    const r = await servicio.cambiarHorario('debi', [
      { diaSemana: 1, horaInicio: '09:00', horaFin: '14:00' },
      { diaSemana: 1, horaInicio: '12:00', horaFin: '18:00' },
    ]);
    expect(r.exito).toBe(false);
    expect(repo.franjas).toEqual([]);
  });

  it('guarda el motivo del bloqueo sin espacios de más', async () => {
    const { repo, servicio } = preparar();
    const r = await servicio.bloquear('debi', {
      fechaInicio: '2099-12-24',
      fechaFin: '2099-12-25',
      motivo: '  Navidad ',
    });
    expect(r.exito).toBe(true);
    expect(repo.bloqueos[0].motivo).toBe('Navidad');
  });

  it('no borra el bloqueo de otro profesional', async () => {
    const { repo, servicio } = preparar();
    repo.bloqueos.push({
      id: 'x',
      profesionalId: 'otra',
      fechaInicio: '2099-01-01',
      fechaFin: '2099-01-01',
      motivo: 'x',
    });
    expect(await servicio.desbloquear('debi', 'x')).toBeNull();
    expect(repo.bloqueos).toHaveLength(1);
  });

  it('obtener devuelve null si el profesional no existe', async () => {
    const { servicio } = preparar();
    expect(await servicio.obtener('nadie')).toBeNull();
    expect((await servicio.obtener('debi'))?.valor?.maxSimultaneos).toBe(1);
  });

  it('fechaDeHoy usa el día local', () => {
    expect(fechaDeHoy(new Date(2026, 11, 1, 23, 30))).toBe('2026-12-01');
  });
});
