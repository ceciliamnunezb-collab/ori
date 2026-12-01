// src/negocio/domain/negocio.ts
// Datos del negocio que se muestran al pie de la app: nombre, contacto,
// dirección, horario y redes. Funciones puras: se prueban sin base.
import { normalizarTelefono } from '../../clientes/domain/telefono';

// Un lugar donde atiende; la aclaración dice cuándo (ej.: "Martes y jueves")
export interface Direccion {
  direccion: string;
  aclaracion: string | null;
}

export const MAX_DIRECCIONES = 5;

export interface DatosNegocio {
  nombreNegocio: string | null;
  direcciones: Direccion[];
  telefono: string | null;
  email: string | null;
  instagram: string | null;
  threads: string | null;
}

export interface FranjaHorario {
  diaSemana: number; // 0 = domingo
  horaInicio: string; // "09:00"
  horaFin: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const texto = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

// "https://instagram.com/debi.hair/" o "@debi.hair" -> "debi.hair"
export function usuarioInstagram(entrada: string): string {
  return entrada
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '');
}

// "https://www.threads.com/@debi.peluquera" o "@debi.peluquera" -> "debi.peluquera"
export function usuarioThreads(entrada: string): string {
  return entrada
    .trim()
    .replace(/^https?:\/\/(www\.)?threads\.(com|net)\//i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '');
}

export function validarNegocio(
  entrada: Partial<Record<keyof DatosNegocio, unknown>>,
): {
  datos: DatosNegocio;
  errores: string[];
} {
  const errores: string[] = [];
  const nombreNegocio = texto(entrada.nombreNegocio) || null;
  if (nombreNegocio && nombreNegocio.length > 80) {
    errores.push('El nombre del negocio puede tener hasta 80 caracteres.');
  }
  // Las filas vacías se ignoran (el formulario puede mandar una en blanco)
  const direcciones: Direccion[] = (
    Array.isArray(entrada.direcciones) ? (entrada.direcciones as unknown[]) : []
  )
    .map((d) => {
      const fila = (d ?? {}) as Record<string, unknown>;
      return {
        direccion: texto(fila.direccion),
        aclaracion: texto(fila.aclaracion) || null,
      };
    })
    .filter((d) => d.direccion || d.aclaracion);
  if (direcciones.length > MAX_DIRECCIONES) {
    errores.push(`Se pueden cargar hasta ${MAX_DIRECCIONES} direcciones.`);
  }
  direcciones.forEach((d, i) => {
    const n = direcciones.length > 1 ? ` ${i + 1}` : '';
    if (!d.direccion) {
      errores.push(`Falta la dirección${n} (tiene aclaración pero no calle).`);
    } else if (d.direccion.length > 150) {
      errores.push(`La dirección${n} puede tener hasta 150 caracteres.`);
    }
    if (d.aclaracion && d.aclaracion.length > 60) {
      errores.push(
        `La aclaración de la dirección${n} puede tener hasta 60 caracteres.`,
      );
    }
  });

  let telefono: string | null = null;
  if (texto(entrada.telefono)) {
    const t = normalizarTelefono(texto(entrada.telefono));
    if (t.ok) telefono = t.valor;
    else errores.push(t.error);
  }

  const email = texto(entrada.email).toLowerCase() || null;
  if (email && !EMAIL.test(email)) errores.push('El email no es válido.');

  const instagram = usuarioInstagram(texto(entrada.instagram)) || null;
  if (instagram && !/^[a-zA-Z0-9._]{1,30}$/.test(instagram)) {
    errores.push('El usuario de Instagram no es válido.');
  }

  const threads = usuarioThreads(texto(entrada.threads)) || null;
  if (threads && !/^[a-zA-Z0-9._]{1,30}$/.test(threads)) {
    errores.push('El usuario de Threads no es válido.');
  }

  return {
    errores,
    datos: {
      nombreNegocio,
      direcciones,
      telefono,
      email,
      instagram,
      threads,
    },
  };
}

const DIAS = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];
const ORDEN = [1, 2, 3, 4, 5, 6, 0]; // la semana empieza el lunes

// "09:00" -> "9", "13:30" -> "13:30"
const hora = (h: string) => {
  const [hh, mm] = h.split(':');
  return mm === '00' ? String(Number(hh)) : `${Number(hh)}:${mm}`;
};

// El horario de cada día de la semana (0 = domingo), para mostrar solo el de
// hoy. null si ese día no se atiende. Ej.: [null, "9 a 13 y 15 a 20 h", ...]
export function horarioPorDia(franjas: FranjaHorario[]): (string | null)[] {
  return [0, 1, 2, 3, 4, 5, 6].map((d) => {
    const delDia = franjas
      .filter((f) => f.diaSemana === d)
      .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
    return delDia.length
      ? `${delDia.map((f) => `${hora(f.horaInicio)} a ${hora(f.horaFin)}`).join(' y ')} h`
      : null;
  });
}

// Resume el horario para mostrarlo: agrupa los días seguidos con las mismas
// franjas. Ej.: "Lunes a viernes: 9 a 13 y 15 a 20 h" · "Sábado: 9 a 14 h"
export function resumirHorario(franjas: FranjaHorario[]): string[] {
  const porDia = new Map<number, string>();
  for (const d of ORDEN) {
    const delDia = franjas
      .filter((f) => f.diaSemana === d)
      .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
    if (delDia.length) {
      porDia.set(
        d,
        `${delDia.map((f) => `${hora(f.horaInicio)} a ${hora(f.horaFin)}`).join(' y ')} h`,
      );
    }
  }

  const grupos: { desde: number; hasta: number; texto: string }[] = [];
  ORDEN.forEach((d, i) => {
    const t = porDia.get(d);
    if (!t) return;
    const ultimo = grupos.at(-1);
    if (
      ultimo &&
      ultimo.texto === t &&
      ORDEN[ORDEN.indexOf(ultimo.hasta) + 1] === d &&
      i > 0
    ) {
      ultimo.hasta = d;
    } else {
      grupos.push({ desde: d, hasta: d, texto: t });
    }
  });

  const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return grupos.map((g) => {
    const dias =
      g.desde === g.hasta
        ? capital(DIAS[g.desde])
        : ORDEN.indexOf(g.hasta) - ORDEN.indexOf(g.desde) === 1
          ? `${capital(DIAS[g.desde])} y ${DIAS[g.hasta]}`
          : `${capital(DIAS[g.desde])} a ${DIAS[g.hasta]}`;
    return `${dias}: ${g.texto}`;
  });
}
