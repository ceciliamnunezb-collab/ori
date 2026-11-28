// src/seguridad/domain/puertos/hasher.port.ts
// El dominio no sabe que se usa bcrypt: solo que las claves se comparan contra un hash.
export interface IHasher {
  hashear(texto: string): Promise<string>;
  comparar(texto: string, hash: string): Promise<boolean>;
}

export const HASHER = 'IHasher';
