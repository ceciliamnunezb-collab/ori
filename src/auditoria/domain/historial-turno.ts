// src/auditoria/domain/historial-turno.ts
// Convierte los registros que dejan los triggers (valores anteriores y nuevos
// en JSON) en una historia legible: eventos agrupados por operación, cada uno
// con quién, cuándo y qué cambió. Funciones puras: se prueban sin base.

export type Entidad = 'TURNO' | 'SERVICIO' | 'COBRO';
export type Operacion = 'ALTA' | 'MODIFICACION' | 'BAJA';
type Valores = Record<string, unknown> | null;

export interface RegistroAuditoria {
  id: string;
  turnoId: string;
  entidad: Entidad;
  operacion: Operacion;
  usuario: { id: string; nombre: string } | null; // null = sistema
  fecha: Date;
  transaccion: string;
  anteriores: Valores;
  nuevos: Valores;
  campos: string[];
}

export interface EventoTurno {
  turnoId: string;
  fecha: string; // ISO
  usuario: { id: string; nombre: string } | null;
  titulo: string;
  lineas: string[];
}

const ZONA = 'America/Argentina/Buenos_Aires';
const ESTADOS: Record<string, string> = {
  PENDIENTE: 'Pendiente',
  CONFIRMADO: 'Confirmado',
  CANCELADO: 'Cancelado',
  RECHAZADO: 'Rechazado',
  COMPLETADO: 'Completado',
  AUSENTE: 'No vino',
};
const TITULO_POR_ESTADO: Record<string, string> = {
  CONFIRMADO: 'Turno confirmado',
  CANCELADO: 'Turno cancelado',
  RECHAZADO: 'Turno rechazado',
  AUSENTE: 'Inasistencia registrada',
  COMPLETADO: 'Turno completado',
  PENDIENTE: 'Turno vuelto a pendiente',
};
const MEDIOS: Record<string, string> = {
  EFECTIVO: 'efectivo',
  TRANSFERENCIA: 'transferencia',
};

// Las fechas sin zona que guarda la base están en UTC
export function fechaLegible(valor: unknown): string {
  if (typeof valor !== 'string') return '—';
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(valor) ? valor : `${valor}Z`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return valor;
  return d.toLocaleString('es-AR', {
    timeZone: ZONA,
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function pesos(valor: unknown): string {
  const n = Number(valor);
  if (valor === null || valor === undefined || Number.isNaN(n)) return '—';
  return `$ ${n.toLocaleString('es-AR', { maximumFractionDigits: 2 })}`;
}

// Valor genérico para campos sin descripción propia
const valor = (v: unknown): string => {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return `${v}`;
  return JSON.stringify(v);
};

const minutos = (v: unknown) => `${Number(v)} min`;
const texto = (v: unknown) =>
  typeof v === 'string' && v.trim() ? `«${v}»` : '(vacío)';
const estado = (v: unknown) => ESTADOS[String(v)] ?? String(v);

// Qué dice un registro, en una o más líneas
export function describirRegistro(
  r: RegistroAuditoria,
  servicios: Map<string, string>,
): string[] {
  const a = r.anteriores ?? {};
  const n = r.nuevos ?? {};
  const valores = r.operacion === 'BAJA' ? a : n;

  if (r.entidad === 'TURNO') {
    if (r.operacion === 'ALTA') {
      const lineas = [
        `Turno para el ${fechaLegible(n.fecha_hora)}, ${minutos(n.duracion_min)}, en estado ${estado(n.estado)}`,
      ];
      if (n.observaciones)
        lineas.push(`Observaciones: ${texto(n.observaciones)}`);
      return lineas;
    }
    if (r.operacion === 'BAJA') return ['Se eliminó el turno'];
    return r.campos.map((c) => {
      switch (c) {
        case 'estado':
          return `Estado: ${estado(a.estado)} → ${estado(n.estado)}`;
        case 'fecha_hora':
          return `Fecha: ${fechaLegible(a.fecha_hora)} → ${fechaLegible(n.fecha_hora)}`;
        case 'duracion_min':
          return `Duración: ${minutos(a.duracion_min)} → ${minutos(n.duracion_min)}`;
        case 'observaciones':
          return `Observaciones: ${texto(a.observaciones)} → ${texto(n.observaciones)}`;
        case 'detalle_servicio':
          return `Detalle del servicio: ${texto(n.detalle_servicio)}`;
        case 'requiere_seguimiento':
          return n.requiere_seguimiento
            ? 'Quedó marcado para hacerle seguimiento'
            : 'Se quitó el seguimiento';
        case 'google_event_id':
          return 'Se sincronizó con Google Calendar';
        default:
          return `${c}: ${valor(a[c])} → ${valor(n[c])}`;
      }
    });
  }

  if (r.entidad === 'SERVICIO') {
    const nombre =
      servicios.get(String(valores.servicio_id)) ?? 'servicio eliminado';
    if (r.operacion === 'ALTA') {
      return [`Servicio: ${nombre}, ${minutos(n.duracion_aplicada_min)}`];
    }
    if (r.operacion === 'BAJA') return [`Se quitó el servicio ${nombre}`];
    return r.campos.map((c) =>
      c === 'precio_aplicado'
        ? `Precio de ${nombre}: ${pesos(n.precio_aplicado)}`
        : c === 'duracion_aplicada_min'
          ? `Duración de ${nombre}: ${minutos(a.duracion_aplicada_min)} → ${minutos(n.duracion_aplicada_min)}`
          : `${nombre}, ${c}: ${valor(a[c])} → ${valor(n[c])}`,
    );
  }

  // COBRO
  if (r.operacion === 'ALTA') {
    const lineas = [
      `Cobro de ${pesos(n.importe)} en ${MEDIOS[String(n.medio_pago)] ?? String(n.medio_pago)}`,
    ];
    if (
      n.importe_sugerido !== null &&
      n.importe_sugerido !== undefined &&
      Number(n.importe_sugerido) !== Number(n.importe)
    ) {
      lineas.push(`Importe sugerido: ${pesos(n.importe_sugerido)}`);
    }
    if (n.medio_pago === 'TRANSFERENCIA') {
      lineas.push(
        n.transferencia_verificada
          ? 'Transferencia verificada'
          : 'Transferencia sin verificar',
      );
    }
    return lineas;
  }
  if (r.operacion === 'BAJA') return ['Se anuló el cobro'];
  return r.campos.map((c) =>
    c === 'importe'
      ? `Importe del cobro: ${pesos(a.importe)} → ${pesos(n.importe)}`
      : c === 'transferencia_verificada'
        ? n.transferencia_verificada
          ? 'Transferencia verificada'
          : 'Transferencia marcada sin verificar'
        : `Cobro, ${c}: ${valor(a[c])} → ${valor(n[c])}`,
  );
}

// El título resume la operación completa
function titular(registros: RegistroAuditoria[]): string {
  const turno = registros.find((r) => r.entidad === 'TURNO');
  if (turno?.operacion === 'ALTA') return 'Turno dado';
  if (turno?.operacion === 'BAJA') return 'Turno eliminado';
  if (registros.some((r) => r.entidad === 'COBRO' && r.operacion === 'ALTA')) {
    return 'Cobro registrado';
  }
  if (turno?.campos.includes('estado')) {
    return (
      TITULO_POR_ESTADO[String(turno.nuevos?.estado)] ?? 'Turno modificado'
    );
  }
  if (turno?.campos.includes('fecha_hora')) return 'Turno reprogramado';
  if (turno?.campos.length === 1 && turno.campos[0] === 'detalle_servicio') {
    return 'Detalle del servicio anotado';
  }
  return 'Turno modificado';
}

const ORDEN: Record<Entidad, number> = { TURNO: 0, SERVICIO: 1, COBRO: 2 };

// Agrupa los registros de una misma operación (misma transacción y turno) en
// un evento, del más antiguo al más nuevo.
export function agruparEventos(
  registros: RegistroAuditoria[],
  servicios: Map<string, string>,
): EventoTurno[] {
  const grupos = new Map<string, RegistroAuditoria[]>();
  for (const r of registros) {
    const clave = `${r.transaccion}|${r.turnoId}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), r]);
  }
  return [...grupos.values()]
    .map((grupo) => {
      const ordenados = [...grupo].sort(
        (x, y) =>
          ORDEN[x.entidad] - ORDEN[y.entidad] || Number(x.id) - Number(y.id),
      );
      const primero = ordenados[0];
      return {
        turnoId: primero.turnoId,
        fecha: primero.fecha.toISOString(),
        usuario: ordenados.find((r) => r.usuario)?.usuario ?? null,
        titulo: titular(ordenados),
        lineas: ordenados.flatMap((r) => describirRegistro(r, servicios)),
      };
    })
    .sort((x, y) => x.fecha.localeCompare(y.fecha));
}
