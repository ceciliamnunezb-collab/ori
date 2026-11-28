// src/seguridad/domain/ciclo-de-grupos.error.ts
// RN-33: un grupo no puede contenerse a sí mismo, ni directa ni indirectamente.
export class CicloDeGruposError extends Error {
  constructor(padre: string, hijo: string) {
    super(
      `No se puede agregar el grupo "${hijo}" dentro de "${padre}": se formaría un ciclo.`,
    );
    this.name = 'CicloDeGruposError';
  }
}
