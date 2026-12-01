/* eslint-disable @typescript-eslint/require-await -- repositorio falso en memoria */
// RN-22: anotar qué se hizo, solo en un turno completado.
import { RegistrarDetalleServicioUseCase } from './registrar-detalle-servicio.use-case';
import { Turno } from '../domain/turno.entity';
import { Completado } from '../domain/estados/completado';
import { Confirmado } from '../domain/estados/confirmado';
import type { ITurnoRepository } from '../domain/puertos/turno-repository.port';

function armar(turno: Turno | null) {
  const guardados: Turno[] = [];
  const repo = {
    buscarPorId: async () => turno,
    actualizar: async (t: Turno) => {
      guardados.push(t);
    },
  } as unknown as ITurnoRepository;
  return { uc: new RegistrarDetalleServicioUseCase(repo), guardados };
}

const turno = (estado: Completado | Confirmado) =>
  new Turno({
    id: 't1',
    profesionalId: 'p',
    clienteId: 'c',
    fechaHora: new Date('2026-11-20T14:30:00'),
    duracionMin: 90,
    estado,
  });

describe('Detalle del servicio realizado (RN-22)', () => {
  it('se anota en un turno completado', async () => {
    const { uc, guardados } = armar(turno(new Completado()));
    const r = await uc.ejecutar('t1', 'Balayage, matizador perla');
    expect(r?.exito).toBe(true);
    expect(guardados[0].getDetalleServicio).toBe('Balayage, matizador perla');
  });

  it('no se anota en un turno que todavía no se atendió', async () => {
    const { uc, guardados } = armar(turno(new Confirmado()));
    const r = await uc.ejecutar('t1', 'Algo');
    expect(r?.errores).toEqual([
      'El detalle del servicio se registra en un turno completado.',
    ]);
    expect(guardados).toHaveLength(0);
  });

  it('se puede borrar dejándolo vacío', async () => {
    const { uc, guardados } = armar(turno(new Completado()));
    await uc.ejecutar('t1', '   ');
    expect(guardados[0].getDetalleServicio).toBeUndefined();
  });

  it('null si el turno no existe', async () => {
    const { uc } = armar(null);
    expect(await uc.ejecutar('x', 'algo')).toBeNull();
  });
});
