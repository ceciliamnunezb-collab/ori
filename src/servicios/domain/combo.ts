// src/servicios/domain/combo.ts
// Patrón Composite: un combo es un servicio del catálogo que agrupa otros
// servicios. Tanto el servicio simple como el combo responden a lo mismo
// (duración y precio), así que el resto del sistema (turnos, cobros,
// portal) los trata igual: un turno de un combo es un turno de un servicio.
//
// El combo tiene precio y duración propios. Lo que suman sus servicios por
// separado sirve de referencia: la duración sugerida y cuánto se ahorra.

export interface ElementoCatalogo {
  readonly nombre: string;
  duracionMin(): number;
  precio(): number | null; // null: "a consultar"
}

export class ServicioSimple implements ElementoCatalogo {
  constructor(
    readonly nombre: string,
    private readonly duracion: number,
    private readonly importe: number | null,
  ) {}

  duracionMin(): number {
    return this.duracion;
  }

  precio(): number | null {
    return this.importe;
  }
}

export class Combo implements ElementoCatalogo {
  constructor(
    readonly nombre: string,
    private readonly incluye: ElementoCatalogo[],
    private readonly duracionPropia: number,
    private readonly precioPropio: number,
  ) {}

  duracionMin(): number {
    return this.duracionPropia;
  }

  precio(): number {
    return this.precioPropio;
  }

  get servicios(): readonly ElementoCatalogo[] {
    return this.incluye;
  }

  // Lo que tardan los servicios uno después del otro
  duracionSugerida(): number {
    return this.incluye.reduce((t, s) => t + s.duracionMin(), 0);
  }

  // Lo que costarían por separado; null si alguno es "a consultar"
  precioPorSeparado(): number | null {
    let total = 0;
    for (const s of this.incluye) {
      const p = s.precio();
      if (p === null) return null;
      total += p;
    }
    return total;
  }

  // Cuánto se ahorra la clienta con el combo (0 si no hay ahorro o no se sabe)
  ahorro(): number {
    const separado = this.precioPorSeparado();
    return separado === null ? 0 : Math.max(0, separado - this.precioPropio);
  }
}
