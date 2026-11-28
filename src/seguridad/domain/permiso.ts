// src/seguridad/domain/permiso.ts
// Hoja del Composite: una acción concreta del sistema (ej: TUR_CREAR).
import { ComponentePermiso } from './componente-permiso';

export class Permiso extends ComponentePermiso {
  constructor(
    id: string,
    public readonly codigo: string,
    nombre: string,
  ) {
    super(id, nombre);
  }

  tienePermiso(codigo: string): boolean {
    return this.codigo === codigo;
  }

  obtenerCodigos(): Set<string> {
    return new Set([this.codigo]);
  }
}
