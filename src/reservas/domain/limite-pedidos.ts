// src/reservas/domain/limite-pedidos.ts
// El portal es público: para que nadie llene la agenda de turnos falsos, cada
// dirección (IP) puede pedir pocos turnos por rato. Se lleva en memoria: si
// la API se reinicia, el conteo vuelve a cero (alcanza para el MVP).
export class LimiteDePedidos {
  private readonly pedidos = new Map<string, number[]>();

  constructor(
    private readonly maximo = 5,
    private readonly ventanaMs = 15 * 60_000,
  ) {}

  // true si todavía puede pedir; si puede, lo cuenta
  permitir(origen: string, ahora = Date.now()): boolean {
    const recientes = (this.pedidos.get(origen) ?? []).filter(
      (t) => ahora - t < this.ventanaMs,
    );
    if (recientes.length >= this.maximo) {
      this.pedidos.set(origen, recientes);
      return false;
    }
    recientes.push(ahora);
    this.pedidos.set(origen, recientes);
    return true;
  }
}
