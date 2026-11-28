// src/seguridad/domain/politica-clave.ts
// RN-34: la clave tiene al menos 8 caracteres, con al menos una letra y un número.
export const LARGO_MINIMO_CLAVE = 8;

export class PoliticaClave {
  static validar(clave: string): string[] {
    const errores: string[] = [];
    if ((clave ?? '').length < LARGO_MINIMO_CLAVE) {
      errores.push(
        `La clave debe tener al menos ${LARGO_MINIMO_CLAVE} caracteres.`,
      );
    }
    if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(clave ?? '')) {
      errores.push('La clave debe tener al menos una letra.');
    }
    if (!/\d/.test(clave ?? '')) {
      errores.push('La clave debe tener al menos un número.');
    }
    return errores;
  }
}
