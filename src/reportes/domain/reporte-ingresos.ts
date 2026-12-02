// src/reportes/domain/reporte-ingresos.ts
// Reporte de ingresos: lo cobrado en un período, por servicio, por medio de
// pago y a lo largo del tiempo (RF-11.5). Funciones puras: se prueban sin base.

export type MedioPago = 'EFECTIVO' | 'TRANSFERENCIA';
export type Agrupacion = 'dia' | 'semana' | 'mes';

export interface CobroParaReporte {
  fechaHora: Date;
  importe: number;
  medioPago: MedioPago;
  transferenciaVerificada?: boolean; // false: la transferencia todavía no se vio acreditada
  clienta: string;
  servicios: { id: string; nombre: string; precioAplicado: number | null }[];
}

export interface FiltrosIngresos {
  desde: Date; // inclusive, medianoche local
  hasta: Date; // exclusive
  medioPago: MedioPago | null;
  servicioId: string | null;
  agrupar: Agrupacion;
}

export interface ReporteIngresos {
  total: number;
  cantidad: number; // cobros incluidos
  promedio: number; // por cobro
  porMedioPago: { medio: MedioPago; total: number; cantidad: number }[];
  porVerificar: { total: number; cantidad: number }; // transferencias sin verificar
  porServicio: {
    id: string;
    nombre: string;
    total: number;
    cantidad: number;
  }[];
  serie: { inicio: string; total: number }[]; // un punto por período, con ceros
  detalle: {
    fechaHora: string;
    clienta: string;
    servicios: string;
    medioPago: MedioPago;
    porVerificar: boolean;
    importe: number;
  }[];
}

const sinVerificar = (c: CobroParaReporte) =>
  c.medioPago === 'TRANSFERENCIA' && c.transferenciaVerificada === false;

const redondear = (n: number) => Math.round(n * 100) / 100;
const dos = (n: number) => String(n).padStart(2, '0');
const aIso = (d: Date) =>
  `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;

// Reparte el importe cobrado entre los servicios del turno, en proporción al
// precio de cada uno al cobrar; sin precios, en partes iguales. Así un
// descuento o un ajuste se reparte y la suma por servicio da el total.
export function repartirImporte(
  cobro: CobroParaReporte,
): { id: string; nombre: string; importe: number }[] {
  const s = cobro.servicios;
  if (!s.length) return [];
  const precios = s.map((x) => x.precioAplicado ?? 0);
  const suma = precios.reduce((a, b) => a + b, 0);
  return s.map((x, i) => ({
    id: x.id,
    nombre: x.nombre,
    importe:
      suma > 0 ? (cobro.importe * precios[i]) / suma : cobro.importe / s.length,
  }));
}

// Comienzo del período al que pertenece una fecha (semanas de lunes a domingo)
export function inicioDePeriodo(fecha: Date, agrupar: Agrupacion): Date {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  if (agrupar === 'semana') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (agrupar === 'mes') d.setDate(1);
  return d;
}

function siguiente(d: Date, agrupar: Agrupacion): Date {
  const n = new Date(d);
  if (agrupar === 'dia') n.setDate(n.getDate() + 1);
  if (agrupar === 'semana') n.setDate(n.getDate() + 7);
  if (agrupar === 'mes') n.setMonth(n.getMonth() + 1);
  return n;
}

export function armarReporteIngresos(
  cobros: CobroParaReporte[],
  f: FiltrosIngresos,
): ReporteIngresos {
  // Lo que aporta cada cobro según los filtros: con filtro de servicio,
  // solo la parte de ese servicio.
  const aportes = cobros
    .filter((c) => c.fechaHora >= f.desde && c.fechaHora < f.hasta)
    .filter((c) => !f.medioPago || c.medioPago === f.medioPago)
    .map((c) => {
      const partes = repartirImporte(c);
      const elegidas = f.servicioId
        ? partes.filter((p) => p.id === f.servicioId)
        : partes;
      const importe = f.servicioId
        ? elegidas.reduce((a, p) => a + p.importe, 0)
        : c.importe;
      return { cobro: c, partes: elegidas, importe };
    })
    .filter((a) => !f.servicioId || a.partes.length > 0);

  const total = aportes.reduce((a, x) => a + x.importe, 0);
  const pendientes = aportes.filter((a) => sinVerificar(a.cobro));

  const medios = new Map<MedioPago, { total: number; cantidad: number }>();
  const servicios = new Map<
    string,
    { nombre: string; total: number; cantidad: number }
  >();
  const porPeriodo = new Map<string, number>();
  for (const a of aportes) {
    const m = medios.get(a.cobro.medioPago) ?? { total: 0, cantidad: 0 };
    m.total += a.importe;
    m.cantidad += 1;
    medios.set(a.cobro.medioPago, m);

    for (const p of a.partes) {
      const s = servicios.get(p.id) ?? {
        nombre: p.nombre,
        total: 0,
        cantidad: 0,
      };
      s.total += p.importe;
      s.cantidad += 1;
      servicios.set(p.id, s);
    }

    const clave = aIso(inicioDePeriodo(a.cobro.fechaHora, f.agrupar));
    porPeriodo.set(clave, (porPeriodo.get(clave) ?? 0) + a.importe);
  }

  // Serie completa del período, con ceros donde no hubo cobros
  const serie: ReporteIngresos['serie'] = [];
  for (
    let d = inicioDePeriodo(f.desde, f.agrupar);
    d < f.hasta;
    d = siguiente(d, f.agrupar)
  ) {
    const clave = aIso(d);
    serie.push({ inicio: clave, total: redondear(porPeriodo.get(clave) ?? 0) });
  }

  return {
    total: redondear(total),
    cantidad: aportes.length,
    promedio: aportes.length ? redondear(total / aportes.length) : 0,
    porMedioPago: [...medios]
      .map(([medio, v]) => ({
        medio,
        total: redondear(v.total),
        cantidad: v.cantidad,
      }))
      .sort((a, b) => b.total - a.total),
    porVerificar: {
      total: redondear(pendientes.reduce((t, a) => t + a.importe, 0)),
      cantidad: pendientes.length,
    },
    porServicio: [...servicios]
      .map(([id, v]) => ({
        id,
        nombre: v.nombre,
        total: redondear(v.total),
        cantidad: v.cantidad,
      }))
      .sort((a, b) => b.total - a.total),
    serie,
    detalle: aportes
      .sort((a, b) => a.cobro.fechaHora.getTime() - b.cobro.fechaHora.getTime())
      .map((a) => ({
        fechaHora: a.cobro.fechaHora.toISOString(),
        clienta: a.cobro.clienta,
        servicios: a.cobro.servicios.map((s) => s.nombre).join(' + '),
        medioPago: a.cobro.medioPago,
        porVerificar: sinVerificar(a.cobro),
        importe: redondear(a.importe),
      })),
  };
}
