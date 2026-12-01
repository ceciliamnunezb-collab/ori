// src/auditoria/domain/historial-cliente.ts
// Historia de los datos de una clienta: de los registros del trigger a
// eventos legibles (quién, cuándo, qué dato cambió y qué valor tenía).
import type { Operacion } from './historial-turno';

type Valores = Record<string, unknown> | null;

export interface RegistroCliente {
  id: string;
  clienteId: string;
  operacion: Operacion;
  usuario: { id: string; nombre: string } | null;
  fecha: Date;
  anteriores: Valores;
  nuevos: Valores;
  campos: string[];
}

export interface EventoCliente {
  clienteId: string;
  fecha: string;
  usuario: { id: string; nombre: string } | null;
  titulo: string;
  lineas: string[];
}

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

// +5493415551234 -> 341 555-1234
export function telefonoLegible(v: unknown): string {
  if (typeof v !== 'string' || !v) return '(vacío)';
  const m = /^\+549(\d{3})(\d{3})(\d{4})$/.exec(v);
  return m ? `${m[1]} ${m[2]}-${m[3]}` : v;
}

function cumple(dia: unknown, mes: unknown): string {
  const d = Number(dia);
  const m = Number(mes);
  return dia == null || mes == null || !d || !m
    ? '(sin cargar)'
    : `${d} de ${MESES[m - 1]}`;
}

const texto = (v: unknown) =>
  typeof v === 'string' && v.trim() ? v : '(vacío)';
const siNo = (v: unknown) => (v ? 'sí' : 'no');

export function describirCambioCliente(r: RegistroCliente): string[] {
  const a = r.anteriores ?? {};
  const n = r.nuevos ?? {};

  if (r.operacion === 'ALTA') {
    const lineas = [
      `${texto(n.nombre)}, teléfono ${telefonoLegible(n.telefono)}`,
    ];
    if (n.email) lineas.push(`Email: ${texto(n.email)}`);
    if (n.cumple_dia != null)
      lineas.push(`Cumpleaños: ${cumple(n.cumple_dia, n.cumple_mes)}`);
    return lineas;
  }
  if (r.operacion === 'BAJA') {
    return [
      `Se eliminó: ${texto(a.nombre)}, teléfono ${telefonoLegible(a.telefono)}`,
    ];
  }

  const lineas: string[] = [];
  // El cumpleaños son dos columnas: se describe una sola vez
  if (r.campos.includes('cumple_dia') || r.campos.includes('cumple_mes')) {
    const anterior = cumple(
      'cumple_dia' in a ? a.cumple_dia : n.cumple_dia,
      'cumple_mes' in a ? a.cumple_mes : n.cumple_mes,
    );
    lineas.push(
      `Cumpleaños: ${anterior} → ${cumple(n.cumple_dia ?? null, n.cumple_mes ?? null)}`,
    );
  }
  for (const c of r.campos) {
    switch (c) {
      case 'nombre':
        lineas.push(`Nombre: ${texto(a.nombre)} → ${texto(n.nombre)}`);
        break;
      case 'telefono':
        lineas.push(
          `Teléfono: ${telefonoLegible(a.telefono)} → ${telefonoLegible(n.telefono)}`,
        );
        break;
      case 'email':
        lineas.push(`Email: ${texto(a.email)} → ${texto(n.email)}`);
        break;
      case 'es_habitual':
        lineas.push(
          `Clienta habitual: ${siNo(a.es_habitual)} → ${siNo(n.es_habitual)}`,
        );
        break;
      case 'acepta_promociones':
        lineas.push(
          `Acepta promociones: ${siNo(a.acepta_promociones)} → ${siNo(n.acepta_promociones)}`,
        );
        break;
      case 'cumple_dia':
      case 'cumple_mes':
        break; // ya descripto arriba
      default:
        lineas.push(`Dato ${c} modificado`);
    }
  }
  return lineas;
}

const TITULOS: Record<Operacion, string> = {
  ALTA: 'Clienta cargada',
  MODIFICACION: 'Datos modificados',
  BAJA: 'Clienta eliminada',
};

export function eventosCliente(registros: RegistroCliente[]): EventoCliente[] {
  return registros.map((r) => ({
    clienteId: r.clienteId,
    fecha: r.fecha.toISOString(),
    usuario: r.usuario,
    titulo: TITULOS[r.operacion],
    lineas: describirCambioCliente(r),
  }));
}
