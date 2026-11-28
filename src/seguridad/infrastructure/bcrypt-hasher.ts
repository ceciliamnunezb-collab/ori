// src/seguridad/infrastructure/bcrypt-hasher.ts
// Adaptador del puerto IHasher con bcrypt (CA-11, RF-10.2).
// Se usa bcryptjs (JavaScript puro): mismo algoritmo, sin compilar nada en Windows.
import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { IHasher } from '../domain/puertos/hasher.port';

const COSTO = 10; // 2^10 rondas

@Injectable()
export class BcryptHasher implements IHasher {
  hashear(texto: string): Promise<string> {
    return bcrypt.hash(texto, COSTO);
  }

  async comparar(texto: string, hash: string): Promise<boolean> {
    try {
      return await bcrypt.compare(texto, hash);
    } catch {
      return false; // hash con formato inválido: la clave no coincide
    }
  }
}
