// src/seguridad/domain/puertos/token-recuperacion.port.ts
// RN-36: tokens de recuperación de clave.

// Genera el token que viaja en el enlace y el hash que se guarda en la base
export interface IGeneradorToken {
  generar(): string;
  hashear(token: string): string;
}

export interface TokenVigente {
  id: string;
  usuarioId: string;
}

export interface ITokenRecuperacionRepository {
  // Un pedido nuevo deja sin efecto los enlaces anteriores del usuario
  invalidarPendientes(usuarioId: string, ahora: Date): Promise<void>;
  guardar(usuarioId: string, tokenHash: string, venceEn: Date): Promise<void>;
  buscarVigente(tokenHash: string, ahora: Date): Promise<TokenVigente | null>;
  // En una transacción: marca el token como usado, guarda la clave nueva,
  // desbloquea al usuario e invalida cualquier otro enlace pendiente
  restablecerClave(
    token: TokenVigente,
    passwordHash: string,
    ahora: Date,
  ): Promise<void>;
}

export const GENERADOR_TOKEN = 'IGeneradorToken';
export const TOKEN_RECUPERACION_REPOSITORY = 'ITokenRecuperacionRepository';
