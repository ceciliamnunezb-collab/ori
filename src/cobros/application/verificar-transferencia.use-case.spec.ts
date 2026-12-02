import { VerificarTransferenciaUseCase } from './verificar-transferencia.use-case';
import type {
  ICobroRepository,
  PagoDelTurno,
} from '../domain/puertos/cobro-repository.port';
import { MedioPago } from '../domain/medio-pago';

function armar(pago: PagoDelTurno | null) {
  const marcados: string[] = [];
  const repo: ICobroRepository = {
    registrarCierre: () => Promise.resolve(),
    listarPorPeriodo: () => Promise.resolve([]),
    buscarPagoDelTurno: () => Promise.resolve(pago),
    marcarTransferenciaVerificada: (id) => {
      marcados.push(id);
      return Promise.resolve();
    },
  };
  return { uc: new VerificarTransferenciaUseCase(repo), marcados };
}

describe('VerificarTransferenciaUseCase', () => {
  it('marca como recibida una transferencia pendiente', async () => {
    const { uc, marcados } = armar({
      medioPago: MedioPago.TRANSFERENCIA,
      transferenciaVerificada: false,
    });
    const r = await uc.ejecutar('t1');
    expect(r?.exito).toBe(true);
    expect(marcados).toEqual(['t1']);
  });

  it('no aplica a un cobro en efectivo', async () => {
    const { uc, marcados } = armar({
      medioPago: MedioPago.EFECTIVO,
      transferenciaVerificada: false,
    });
    const r = await uc.ejecutar('t1');
    expect(r?.exito).toBe(false);
    expect(marcados).toEqual([]);
  });

  it('devuelve null si el turno no tiene cobro', async () => {
    const { uc } = armar(null);
    expect(await uc.ejecutar('t1')).toBeNull();
  });
});
