// src/comun/contexto-pedido.ts
// Datos del pedido HTTP en curso, disponibles en cualquier capa sin pasarlos
// de mano en mano (AsyncLocalStorage). Lo usa la auditoría: los repositorios
// dejan en cada fila qué usuario la modificó, y los triggers lo registran.
import { AsyncLocalStorage } from 'node:async_hooks';

interface DatosPedido {
  usuarioId: string | null;
}

const almacen = new AsyncLocalStorage<DatosPedido>();

export const ContextoPedido = {
  // Middleware de Express: cada pedido corre con su propio contexto
  middleware(_req: unknown, _res: unknown, siguiente: () => void) {
    almacen.run({ usuarioId: null }, siguiente);
  },

  // Lo llama el guard de seguridad cuando identifica al usuario
  establecerUsuario(usuarioId: string) {
    const datos = almacen.getStore();
    if (datos) datos.usuarioId = usuarioId;
  },

  // null fuera de un pedido (tareas programadas) o sin sesión: "sistema"
  usuarioId(): string | null {
    return almacen.getStore()?.usuarioId ?? null;
  },
};
