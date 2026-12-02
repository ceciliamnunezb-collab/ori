// src/servicios/domain/servicio.ts
// Validación de los datos de un servicio del catálogo (ABM de servicios).

export type VisibilidadPrecio = 'PUBLICO' | 'OCULTO' | 'A_CONSULTAR';
const VISIBILIDADES: VisibilidadPrecio[] = ['PUBLICO', 'OCULTO', 'A_CONSULTAR'];

export interface DatosServicio {
  nombre: string;
  descripcion: string | null; // qué es o qué incluye; se muestra como detalle
  categoria: string | null; // nombre; se crea si no existe
  duracionMin: number;
  precio: number | null; // null: "a consultar" (RN-05)
  visibilidadPrecio: VisibilidadPrecio;
  diasSeguimiento: number | null; // RN-07: null = sin seguimiento
  activo: boolean; // RN-12: solo los activos se ofrecen
  esCombo: boolean; // Composite: agrupa otros servicios con precio propio
  incluye: string[]; // si es combo: ids de los servicios que incluye, en orden
  vigenteDesde: string | null; // "2026-12-01"; opcional
  vigenteHasta: string | null;
}

export interface ServicioIncluido {
  id: string;
  nombre: string;
  descripcion: string | null;
  duracionMin: number;
  precio: number | null;
}

export interface ServicioVista extends Omit<DatosServicio, 'incluye'> {
  id: string;
  cantidadTurnos: number;
  incluye: ServicioIncluido[];
  enCombos: string[]; // nombres de los combos que lo incluyen
}

// Solo se aceptan textos (o números, para el teléfono); lo demás cuenta como vacío
const texto = (v: unknown): string =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';

const entero = (v: unknown) =>
  typeof v === 'number' && Number.isInteger(v) ? v : NaN;

export function validarServicio(
  entrada: Partial<Record<keyof DatosServicio, unknown>>,
): {
  datos: DatosServicio;
  errores: string[];
} {
  const errores: string[] = [];
  const nombre = texto(entrada.nombre).trim();
  if (!nombre) errores.push('El nombre es obligatorio.');
  if (nombre.length > 60)
    errores.push('El nombre puede tener hasta 60 caracteres.');

  const descripcion = texto(entrada.descripcion).trim() || null;
  if (descripcion && descripcion.length > 500) {
    errores.push('La descripción puede tener hasta 500 caracteres.');
  }

  const categoria = texto(entrada.categoria).trim() || null;
  if (categoria && categoria.length > 40) {
    errores.push('La categoría puede tener hasta 40 caracteres.');
  }

  // RN-14: la duración de los servicios arma la del turno; de a 5 minutos
  const duracionMin = entero(entrada.duracionMin);
  if (!(duracionMin >= 5 && duracionMin <= 600 && duracionMin % 5 === 0)) {
    errores.push('La duración tiene que ser de 5 a 600 minutos, de a 5.');
  }

  const precio =
    entrada.precio === null ||
    entrada.precio === undefined ||
    entrada.precio === ''
      ? null
      : Number(entrada.precio);
  if (precio !== null && !(Number.isFinite(precio) && precio > 0)) {
    errores.push(
      'El precio tiene que ser mayor a cero, o quedar vacío si es a consultar.',
    );
  }

  let visibilidadPrecio = (entrada.visibilidadPrecio ??
    'PUBLICO') as VisibilidadPrecio;
  if (!VISIBILIDADES.includes(visibilidadPrecio)) {
    errores.push('La forma de mostrar el precio no es válida.');
  }
  // RN-05: sin precio cargado, el servicio se muestra "a consultar"
  if (precio === null) visibilidadPrecio = 'A_CONSULTAR';

  const diasSeguimiento =
    entrada.diasSeguimiento === null ||
    entrada.diasSeguimiento === undefined ||
    entrada.diasSeguimiento === ''
      ? null
      : entero(Number(entrada.diasSeguimiento));
  if (
    diasSeguimiento !== null &&
    !(diasSeguimiento >= 1 && diasSeguimiento <= 365)
  ) {
    errores.push(
      'Los días de seguimiento tienen que ser de 1 a 365, o quedar vacíos.',
    );
  }

  // Combos: al menos dos servicios distintos y precio propio
  const esCombo = entrada.esCombo === true;
  const incluye = Array.isArray(entrada.incluye)
    ? entrada.incluye.filter((x): x is string => typeof x === 'string')
    : [];
  if (esCombo) {
    if (new Set(incluye).size !== incluye.length) {
      errores.push('Un servicio no se puede repetir en el combo.');
    } else if (incluye.length < 2) {
      errores.push('El combo tiene que incluir al menos dos servicios.');
    }
    if (precio === null) {
      errores.push('El combo tiene que tener precio.');
    }
  }

  const vigenteDesde = fechaOpcional(entrada.vigenteDesde);
  const vigenteHasta = fechaOpcional(entrada.vigenteHasta);
  if (vigenteDesde === undefined || vigenteHasta === undefined) {
    errores.push('La vigencia tiene que ser una fecha válida.');
  } else if (vigenteDesde && vigenteHasta && vigenteDesde > vigenteHasta) {
    errores.push('La vigencia termina antes de empezar.');
  }

  return {
    errores,
    datos: {
      nombre,
      descripcion,
      categoria,
      duracionMin,
      precio,
      visibilidadPrecio,
      diasSeguimiento,
      activo: entrada.activo !== false,
      esCombo,
      incluye: esCombo ? incluye : [],
      vigenteDesde: vigenteDesde ?? null,
      vigenteHasta: vigenteHasta ?? null,
    },
  };
}

// "2026-12-31" -> igual; vacío -> null; cualquier otra cosa -> undefined (error)
function fechaOpcional(v: unknown): string | null | undefined {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return undefined;
  const d = new Date(`${v}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v
    ? undefined
    : v;
}

// ¿Se ofrece en esta fecha? (sin vigencia, siempre)
export function vigenteEn(
  s: { vigenteDesde: string | null; vigenteHasta: string | null },
  fecha: string,
): boolean {
  return (
    (!s.vigenteDesde || s.vigenteDesde <= fecha) &&
    (!s.vigenteHasta || s.vigenteHasta >= fecha)
  );
}
