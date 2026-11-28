// src/seguridad/domain/usuario.ts
// Un usuario recibe permisos por sus grupos y también en forma directa.
// Para preguntar si puede hacer algo, trata a ambos por igual
// (los dos son ComponentePermiso): ahí se aprovecha el Composite.
import { ComponentePermiso } from './componente-permiso';
import { Grupo } from './grupo';
import { Permiso } from './permiso';

// RN-32: a los 3 intentos fallidos seguidos, el usuario queda bloqueado
export const MAX_INTENTOS_FALLIDOS = 3;

export class Usuario {
  constructor(
    public readonly id: string,
    public readonly nombre: string,
    public readonly email: string,
    public readonly passwordHash: string,
    private _activo: boolean,
    private _bloqueado: boolean,
    private _intentosFallidos: number,
    public readonly profesionalId: string | null,
    public readonly grupos: Grupo[] = [],
    public readonly permisosDirectos: Permiso[] = [],
  ) {}

  get activo(): boolean {
    return this._activo;
  }

  get bloqueado(): boolean {
    return this._bloqueado;
  }

  get intentosFallidos(): number {
    return this._intentosFallidos;
  }

  // Solo entra quien está activo y no bloqueado
  puedeIngresar(): boolean {
    return this._activo && !this._bloqueado;
  }

  private get componentes(): ComponentePermiso[] {
    return [...this.grupos, ...this.permisosDirectos];
  }

  tienePermiso(codigo: string): boolean {
    return this.componentes.some((c) => c.tienePermiso(codigo));
  }

  obtenerCodigos(): string[] {
    const codigos = new Set<string>();
    for (const c of this.componentes) {
      c.obtenerCodigos().forEach((x) => codigos.add(x));
    }
    return [...codigos].sort();
  }

  // RN-32
  registrarIntentoFallido(): void {
    this._intentosFallidos += 1;
    if (this._intentosFallidos >= MAX_INTENTOS_FALLIDOS) {
      this._bloqueado = true;
    }
  }

  // Un ingreso correcto reinicia el contador
  registrarIngresoExitoso(): void {
    this._intentosFallidos = 0;
  }

  // Lo hace un administrador (ABM de usuarios, próximo parche)
  desbloquear(): void {
    this._bloqueado = false;
    this._intentosFallidos = 0;
  }
}
