// src/seguridad/domain/componente-permiso.ts
// Patrón Composite (estructural): la interfaz común de la hoja (Permiso)
// y del compuesto (Grupo). Quien pregunta "¿tiene este permiso?" no
// necesita saber si está hablando con un permiso suelto o con un grupo
// que a su vez contiene otros grupos.
export abstract class ComponentePermiso {
  protected constructor(
    public readonly id: string,
    public readonly nombre: string,
  ) {}

  // ¿Este componente (o algo que contiene) otorga el permiso con ese código?
  abstract tienePermiso(codigo: string): boolean;

  // Todos los códigos de permiso que otorga, recorriendo el árbol completo.
  abstract obtenerCodigos(): Set<string>;
}
