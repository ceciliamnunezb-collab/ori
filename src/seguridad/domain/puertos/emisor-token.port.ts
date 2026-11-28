// src/seguridad/domain/puertos/emisor-token.port.ts
// El dominio no sabe que el token es un JWT.
export interface DatosToken {
  usuarioId: string;
  email: string;
}

export interface IEmisorToken {
  emitir(datos: DatosToken): Promise<string>;
  verificar(token: string): Promise<DatosToken | null>;
}

export const EMISOR_TOKEN = 'IEmisorToken';
