// src/clientes/application/administrar-clientes.service.ts
// ABM de clientes. El teléfono identifica a la clienta (RN-16) y se guarda
// normalizado (RN-17). Una clienta con turnos no se elimina: su historial
// es parte de la agenda y de los cobros.
import { Inject, Injectable } from '@nestjs/common';
import { ResultadoOperacion } from '../../turnos/application/resultado-operacion';
import {
  validarCliente,
  type ClienteVista,
  type VisitaCliente,
} from '../domain/cliente';
import {
  CLIENTE_REPOSITORY,
  type IClienteRepository,
} from '../domain/cliente-repository.port';

type Entrada = Parameters<typeof validarCliente>[0];

@Injectable()
export class AdministrarClientesService {
  constructor(
    @Inject(CLIENTE_REPOSITORY) private readonly repo: IClienteRepository,
  ) {}

  listar(): Promise<ClienteVista[]> {
    return this.repo.listar();
  }

  // Ficha de la clienta: sus turnos, del más reciente al más antiguo, con
  // lo que se le hizo en cada uno (RN-22). null si no existe.
  async historial(
    id: string,
  ): Promise<ResultadoOperacion<VisitaCliente[]> | null> {
    if (!(await this.repo.existe(id))) return null;
    return ResultadoOperacion.ok(await this.repo.historial(id));
  }

  async crear(entrada: Entrada): Promise<ResultadoOperacion<{ id: string }>> {
    const { datos, errores } = validarCliente(entrada ?? {});
    if (!errores.length && (await this.repo.duenoDelTelefono(datos.telefono))) {
      errores.push(`Ya hay una clienta con el teléfono ${datos.telefono}.`);
    }
    if (errores.length) return ResultadoOperacion.fallo(errores);
    return ResultadoOperacion.ok({ id: await this.repo.crear(datos) });
  }

  async modificar(
    id: string,
    entrada: Entrada,
  ): Promise<ResultadoOperacion<true> | null> {
    if (!(await this.repo.existe(id))) return null;
    const { datos, errores } = validarCliente(entrada ?? {});
    if (
      !errores.length &&
      (await this.repo.duenoDelTelefono(datos.telefono, id))
    ) {
      errores.push(`Ya hay una clienta con el teléfono ${datos.telefono}.`);
    }
    if (errores.length) return ResultadoOperacion.fallo(errores);
    await this.repo.actualizar(id, datos);
    return ResultadoOperacion.ok(true);
  }

  async eliminar(id: string): Promise<ResultadoOperacion<true> | null> {
    if (!(await this.repo.existe(id))) return null;
    const turnos = await this.repo.cantidadDeTurnos(id);
    if (turnos > 0) {
      return ResultadoOperacion.fallo([
        `No se puede eliminar: tiene ${turnos} turno${turnos > 1 ? 's' : ''} en su historial.`,
      ]);
    }
    await this.repo.eliminar(id);
    return ResultadoOperacion.ok(true);
  }
}
