// src/seguridad/infrastructure/crypto-generador-token.ts
// Token aleatorio de 256 bits (imposible de adivinar) y su hash SHA-256 para guardar.
// No se usa bcrypt acá: el token ya es aleatorio y largo, y hay que poder buscarlo por su hash.
import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import type { IGeneradorToken } from '../domain/puertos/token-recuperacion.port';

@Injectable()
export class CryptoGeneradorToken implements IGeneradorToken {
  generar(): string {
    return randomBytes(32).toString('hex');
  }

  hashear(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
