// src/reportes/domain/reporte-inactivos.ts
// Reporte de clientes inactivos: quiénes venían y hace tiempo que no vuelven,
// para escribirles y recuperarlos (Proceso 3: fidelización).
// Cruza clientes, turnos completados y turnos agendados:
//  - cuenta solo los que ya vinieron alguna vez (turno COMPLETADO);
//  - descarta a quien ya tiene un turno próximo (pendiente o confirmado);
//  - inactivo = su última visita fue hace `dias` días o más.
// "Habitual": marcado así en su ficha o con 3 visitas o más.

export interface ClienteConVisitas {
  id: string;
  nombre: string;
  telefono: string;
  esHabitual: boolean; // marcado a mano en la ficha
  visitas: { fecha: Date; servicios: string[] }[]; // turnos completados
  tieneTurnoProximo: boolean;
}

export interface FiltroInactivos {
  dias: number; // 30, 60, 90...
  soloHabituales: boolean;
}

export interface ClienteInactivo {
  id: string;
  nombre: string;
  telefono: string;
  habitual: boolean;
  visitas: number;
  ultimaVisita: Date;
  ultimoServicio: string;
  diasSinVenir: number;
}

export interface ReporteInactivos {
  inactivos: ClienteInactivo[]; // del que hace más que no viene al más reciente
  // Cuántos clientes hay en cada franja de días sin venir (para el gráfico)
  porRango: { rango: string; desde: number; cantidad: number }[];
  clientesConVisitas: number; // base: los que vinieron alguna vez (y cumplen el filtro)
  porcentaje: number; // inactivos sobre la base, 0 a 100
}

export const VISITAS_HABITUAL = 3;

const RANGOS = [
  { desde: 30, hasta: 59, rango: '30 a 59 días' },
  { desde: 60, hasta: 89, rango: '60 a 89 días' },
  { desde: 90, hasta: 179, rango: '3 a 6 meses' },
  { desde: 180, hasta: Infinity, rango: 'Más de 6 meses' },
];

const DIA_MS = 24 * 60 * 60 * 1000;

// Días enteros entre dos fechas, contados por fecha de calendario
function diasEntre(desde: Date, hasta: Date): number {
  const a = Date.UTC(desde.getFullYear(), desde.getMonth(), desde.getDate());
  const b = Date.UTC(hasta.getFullYear(), hasta.getMonth(), hasta.getDate());
  return Math.round((b - a) / DIA_MS);
}

export function armarReporteInactivos(
  clientes: ClienteConVisitas[],
  filtro: FiltroInactivos,
  ahora: Date,
): ReporteInactivos {
  const base = clientes
    .filter((c) => c.visitas.length > 0)
    .map((c) => {
      const ultima = c.visitas.reduce((a, b) => (b.fecha > a.fecha ? b : a));
      return {
        cliente: c,
        habitual: c.esHabitual || c.visitas.length >= VISITAS_HABITUAL,
        ultima,
        diasSinVenir: diasEntre(ultima.fecha, ahora),
      };
    })
    .filter((x) => !filtro.soloHabituales || x.habitual);

  const inactivos: ClienteInactivo[] = base
    .filter(
      (x) => !x.cliente.tieneTurnoProximo && x.diasSinVenir >= filtro.dias,
    )
    .sort((a, b) => b.diasSinVenir - a.diasSinVenir)
    .map((x) => ({
      id: x.cliente.id,
      nombre: x.cliente.nombre,
      telefono: x.cliente.telefono,
      habitual: x.habitual,
      visitas: x.cliente.visitas.length,
      ultimaVisita: x.ultima.fecha,
      ultimoServicio: x.ultima.servicios.join(' + ') || '—',
      diasSinVenir: x.diasSinVenir,
    }));

  // Solo las franjas que alcanzan al filtro (con 60 días, no se muestra "30 a 59")
  const porRango = RANGOS.filter((r) => r.hasta >= filtro.dias).map((r) => ({
    rango: r.rango,
    desde: r.desde,
    cantidad: inactivos.filter(
      (c) => c.diasSinVenir >= r.desde && c.diasSinVenir <= r.hasta,
    ).length,
  }));

  return {
    inactivos,
    porRango,
    clientesConVisitas: base.length,
    porcentaje: base.length
      ? Math.round((inactivos.length / base.length) * 100)
      : 0,
  };
}
