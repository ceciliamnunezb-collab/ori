// src/servicios/application/administrar-servicios.service.ts
// ABM del catálogo de servicios del profesional. Un servicio con turnos no
// se elimina (forma parte de su historial y de los cobros): se desactiva,
// y deja de ofrecerse al dar turnos (RN-12).
import { Inject, Injectable } from '@nestjs/common';
import { ResultadoOperacion } from '../../turnos/application/resultado-operacion';
import { validarServicio, type ServicioVista } from '../domain/servicio';
import {
  CATALOGO_SERVICIOS,
  type ICatalogoServiciosRepository,
} from '../domain/servicio-repository.port';

type Entrada = Parameters<typeof validarServicio>[0];

@Injectable()
export class AdministrarServiciosService {
  constructor(
    @Inject(CATALOGO_SERVICIOS)
    private readonly repo: ICatalogoServiciosRepository,
  ) {}

  listar(profesionalId: string): Promise<ServicioVista[]> {
    return this.repo.listar(profesionalId);
  }

  categorias(): Promise<string[]> {
    return this.repo.categorias();
  }

  async crear(
    profesionalId: string,
    entrada: Entrada,
  ): Promise<ResultadoOperacion<{ id: string }>> {
    const { datos, errores } = validarServicio(entrada ?? {});
    if (
      !errores.length &&
      (await this.repo.existeNombre(profesionalId, datos.nombre))
    ) {
      errores.push(`Ya existe un servicio llamado "${datos.nombre}".`);
    }
    if (errores.length) return ResultadoOperacion.fallo(errores);
    return ResultadoOperacion.ok({
      id: await this.repo.crear(profesionalId, datos),
    });
  }

  async modificar(
    profesionalId: string,
    id: string,
    entrada: Entrada,
  ): Promise<ResultadoOperacion<true> | null> {
    if (!(await this.repo.existe(profesionalId, id))) return null;
    const { datos, errores } = validarServicio(entrada ?? {});
    if (
      !errores.length &&
      (await this.repo.existeNombre(profesionalId, datos.nombre, id))
    ) {
      errores.push(`Ya existe un servicio llamado "${datos.nombre}".`);
    }
    if (errores.length) return ResultadoOperacion.fallo(errores);
    await this.repo.actualizar(id, datos);
    return ResultadoOperacion.ok(true);
  }

  async eliminar(
    profesionalId: string,
    id: string,
  ): Promise<ResultadoOperacion<true> | null> {
    if (!(await this.repo.existe(profesionalId, id))) return null;
    const turnos = await this.repo.cantidadDeTurnos(id);
    if (turnos > 0) {
      return ResultadoOperacion.fallo([
        `No se puede eliminar: está en ${turnos} turno${turnos > 1 ? 's' : ''}. Desactivalo para que no se ofrezca más.`,
      ]);
    }
    await this.repo.eliminar(id);
    return ResultadoOperacion.ok(true);
  }
}
