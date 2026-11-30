// src/seguridad/domain/grupo.ts
// Compuesto del Composite: contiene permisos y también otros grupos.
// Ej: Administrador contiene a Profesional, que contiene a Recepción.
import { ComponentePermiso } from './componente-permiso';
import { CicloDeGruposError } from './ciclo-de-grupos.error';

export class Grupo extends ComponentePermiso {
  private readonly hijos: ComponentePermiso[] = [];

  constructor(id: string, nombre: string) {
    super(id, nombre);
  }

  agregar(componente: ComponentePermiso): void {
    // RN-33: si el componente es un grupo que ya me contiene (o soy yo), habría un ciclo
    if (
      componente instanceof Grupo &&
      (componente === this || componente.contiene(this))
    ) {
      throw new CicloDeGruposError(this.nombre, componente.nombre);
    }
    if (!this.hijos.includes(componente)) {
      this.hijos.push(componente);
    }
  }

  quitar(componente: ComponentePermiso): void {
    const i = this.hijos.indexOf(componente);
    if (i >= 0) this.hijos.splice(i, 1);
  }

  get componentes(): readonly ComponentePermiso[] {
    return this.hijos;
  }

  // ¿Este grupo contiene a "otro", en cualquier nivel?
  contiene(otro: ComponentePermiso): boolean {
    return this.hijos.some(
      (h) => h === otro || (h instanceof Grupo && h.contiene(otro)),
    );
  }

  // Delegación recursiva: alcanza con que un hijo otorgue el permiso
  tienePermiso(codigo: string): boolean {
    return this.hijos.some((h) => h.tienePermiso(codigo));
  }

  obtenerCodigos(): Set<string> {
    const codigos = new Set<string>();
    for (const h of this.hijos) {
      h.obtenerCodigos().forEach((c) => codigos.add(c));
    }
    return codigos;
  }
}
