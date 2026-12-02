// src/reportes/domain/reporte-ocupacion.ts
// Reporte de ocupación de la agenda: qué parte del tiempo de atención se usó
// con turnos, por día de la semana y por día (Proceso 2: gestión de agenda).
// Sirve para decidir dónde promocionar (días flojos) o sumar horarios
// (días llenos).
//  - Tiempo disponible de un día = minutos de sus franjas de atención
//    × turnos a la vez (maxSimultaneos). Un día bloqueado no tiene tiempo
//    disponible; un día sin franjas no se cuenta (no se atiende).
//  - Tiempo ocupado = minutos de los turnos confirmados, completados o
//    ausentes (el lugar estuvo reservado) que caen dentro de las franjas.
//    Los pendientes todavía no ocupan, igual que en la agenda.

export interface FranjaAtencion {
  diaSemana: number; // 0 = domingo
  horaInicio: string; // "09:00"
  horaFin: string; // "13:00"
}

export interface TurnoOcupacion {
  inicio: Date;
  duracionMin: number;
}

export interface DatosOcupacion {
  franjas: FranjaAtencion[];
  bloqueos: { desde: string; hasta: string }[]; // "2026-12-24"
  turnos: TurnoOcupacion[];
  maxSimultaneos: number;
}

export interface OcupacionDia {
  fecha: string; // "2026-12-04"
  diaSemana: number;
  bloqueado: boolean;
  turnos: number;
  disponibleMin: number;
  ocupadoMin: number;
  porcentaje: number;
}

export interface OcupacionDiaSemana {
  diaSemana: number;
  nombre: string;
  dias: number; // cuántos días de ese tipo hubo en el período (sin bloqueados)
  disponibleMin: number;
  ocupadoMin: number;
  porcentaje: number;
}

export interface ReporteOcupacion {
  disponibleMin: number;
  ocupadoMin: number;
  porcentaje: number;
  turnos: number;
  porDiaSemana: OcupacionDiaSemana[]; // de lunes a domingo, solo los que se atienden
  porDia: OcupacionDia[];
  // Días de la semana con más y menos ocupación (varios si empatan);
  // vacíos si no hay diferencia entre los días
  masOcupados: string[];
  menosOcupados: string[];
}

export const NOMBRES_DIA = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

const minutos = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const claveDia = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const porcentaje = (ocupado: number, disponible: number) =>
  disponible ? Math.round((ocupado / disponible) * 1000) / 10 : 0;

// Minutos de [a, b) que se superponen con [c, d)
const cruce = (a: number, b: number, c: number, d: number) =>
  Math.max(0, Math.min(b, d) - Math.max(a, c));

// desde incluido, hasta excluido (como el reporte de ingresos)
export function armarReporteOcupacion(
  datos: DatosOcupacion,
  desde: Date,
  hasta: Date,
): ReporteOcupacion {
  const max = Math.max(1, datos.maxSimultaneos);
  const bloqueado = (fecha: string) =>
    datos.bloqueos.some((b) => b.desde <= fecha && fecha <= b.hasta);

  const porDia: OcupacionDia[] = [];
  for (
    let d = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
    d < hasta;
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
  ) {
    const franjas = datos.franjas.filter((f) => f.diaSemana === d.getDay());
    if (!franjas.length) continue; // ese día no se atiende
    const fecha = claveDia(d);
    const esBloqueado = bloqueado(fecha);

    // Turnos que empiezan ese día, en minutos desde la medianoche
    const delDia = datos.turnos.filter((t) => claveDia(t.inicio) === fecha);
    let ocupado = 0;
    for (const t of delDia) {
      const ini = t.inicio.getHours() * 60 + t.inicio.getMinutes();
      const fin = ini + t.duracionMin;
      for (const f of franjas) {
        ocupado += cruce(ini, fin, minutos(f.horaInicio), minutos(f.horaFin));
      }
    }
    const disponible = esBloqueado
      ? 0
      : franjas.reduce(
          (t, f) => t + (minutos(f.horaFin) - minutos(f.horaInicio)),
          0,
        ) * max;
    // Si se dieron más turnos de los que entran (sobreturno), el día está al 100 %
    const ocupadoMin = Math.min(ocupado, disponible);
    porDia.push({
      fecha,
      diaSemana: d.getDay(),
      bloqueado: esBloqueado,
      turnos: delDia.length,
      disponibleMin: disponible,
      ocupadoMin,
      porcentaje: porcentaje(ocupadoMin, disponible),
    });
  }

  // Lunes primero, domingo al final
  const orden = [1, 2, 3, 4, 5, 6, 0];
  const porDiaSemana: OcupacionDiaSemana[] = orden
    .map((ds) => {
      const dias = porDia.filter((x) => x.diaSemana === ds && !x.bloqueado);
      const disponibleMin = dias.reduce((t, x) => t + x.disponibleMin, 0);
      const ocupadoMin = dias.reduce((t, x) => t + x.ocupadoMin, 0);
      return {
        diaSemana: ds,
        nombre: NOMBRES_DIA[ds],
        dias: dias.length,
        disponibleMin,
        ocupadoMin,
        porcentaje: porcentaje(ocupadoMin, disponibleMin),
      };
    })
    .filter((x) => x.dias > 0);

  const disponibleMin = porDia.reduce((t, x) => t + x.disponibleMin, 0);
  const ocupadoMin = porDia.reduce((t, x) => t + x.ocupadoMin, 0);
  const valores = porDiaSemana.map((x) => x.porcentaje);
  const maximo = Math.max(...valores);
  const minimo = Math.min(...valores);
  const distintos = porDiaSemana.length > 1 && maximo !== minimo;
  const con = (p: number) =>
    porDiaSemana.filter((x) => x.porcentaje === p).map((x) => x.nombre);

  return {
    disponibleMin,
    ocupadoMin,
    porcentaje: porcentaje(ocupadoMin, disponibleMin),
    turnos: porDia.reduce((t, x) => t + x.turnos, 0),
    porDiaSemana,
    porDia,
    masOcupados: distintos ? con(maximo) : [],
    menosOcupados: distintos ? con(minimo) : [],
  };
}
