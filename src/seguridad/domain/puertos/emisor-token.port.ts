// src/seguridad/domain/puertos/emisor-token.port.ts
// El dominio no sabe que el token es un JWT.
export interface DatosToken {
  usuarioId: string;
  email: string;
  sesionId: string; // auditoría: la sesión a la que pertenece el token
}

export interface TokenEmitido {
  token: string;
  expira: Date;
}

export interface IEmisorToken {
  emitir(datos: DatosToken): Promise<TokenEmitido>;
  verificar(token: string): Promise<DatosToken | null>;
}

export const EMISOR_TOKEN = 'IEmisorToken';
