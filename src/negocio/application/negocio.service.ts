// src/negocio/application/negocio.service.ts
import { Inject, Injectable } from '@nestjs/common';
import { ResultadoOperacion } from '../../turnos/application/resultado-operacion';
import {
  horarioPorDia,
  resumirHorario,
  validarNegocio,
  type DatosNegocio,
} from '../domain/negocio';
import {
  NEGOCIO_REPOSITORY,
  type INegocioRepository,
} from '../domain/negocio-repository.port';

@Injectable()
export class NegocioService {
  constructor(
    @Inject(NEGOCIO_REPOSITORY) private readonly repo: INegocioRepository,
  ) {}

  // Lo que se muestra al pie: los datos, el horario resumido y el de cada día
  async consultar(profesionalId: string): Promise<ResultadoOperacion<
    DatosNegocio & {
      horario: string[];
      horarioPorDia: (string | null)[];
    }
  > | null> {
    const datos = await this.repo.datos(profesionalId);
    if (!datos) return null;
    const franjas = await this.repo.horario(profesionalId);
    return ResultadoOperacion.ok({
      ...datos,
      horario: resumirHorario(franjas),
      horarioPorDia: horarioPorDia(franjas),
    });
  }

  async guardar(
    profesionalId: string,
    entrada: Parameters<typeof validarNegocio>[0],
  ): Promise<ResultadoOperacion<DatosNegocio> | null> {
    if (!(await this.repo.datos(profesionalId))) return null;
    const { datos, errores } = validarNegocio(entrada ?? {});
    if (errores.length) return ResultadoOperacion.fallo(errores);
    await this.repo.guardar(profesionalId, datos);
    return ResultadoOperacion.ok(datos);
  }
}
