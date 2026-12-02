// src/turnos/domain/validaciones/regla-disponibilidad.ts
import { ReglaValidacion } from './regla-validacion';
import { Turno } from '../turno.entity';
import { Resultado } from './resultado';
import { IDisponibilidadRepository } from '../puertos/disponibilidad-repository.port';

export class ReglaDisponibilidad implements ReglaValidacion {
  constructor(private readonly repo: IDisponibilidadRepository) {}

  async validar(turno: Turno): Promise<Resultado> {
    const fecha = turno.getFechaHora;
    const profesionalId = turno.getProfesionalId;

    // 1. ¿Hay un bloqueo en esa fecha? (vacaciones, feriado)
    const bloqueos = await this.repo.buscarBloqueos(profesionalId, fecha);
    if (bloqueos.length > 0) {
      const motivo = bloqueos[0].motivo;
      return Resultado.error(
        motivo
          ? `El profesional no atiende esa fecha: ${motivo}.`
          : 'El profesional no atiende esa fecha.',
      );
    }

    // 2. ¿Atiende ese día de la semana?
    const diaSemana = fecha.getDay(); // 0=domingo ... 6=sábado
    const franjas = await this.repo.buscarFranjas(profesionalId, diaSemana);
    if (franjas.length === 0) {
      return Resultado.error('El profesional no atiende ese día.');
    }

    // 3. ¿El turno entra completo en alguna franja? Empieza después de que
    //    abre y termina antes de que cierra (RN-13). Un turno de 2 h a las
    //    14:30 no entra en la franja de 9 a 15 aunque empiece dentro de ella.
    const inicio = fecha.getHours() * 60 + fecha.getMinutes();
    const fin = inicio + turno.getDuracionMin;
    const entraEnAlgunaFranja = franjas.some(
      (f) =>
        inicio >= this.minutos(f.horaInicio) && fin <= this.minutos(f.horaFin),
    );

    if (!entraEnAlgunaFranja) {
      return Resultado.error(
        'El turno no entra completo en el horario de atención.',
      );
    }

    return Resultado.ok();
  }

  // "14:30" -> 870
  private minutos(hora: string): number {
    const [h, m] = hora.split(':').map(Number);
    return h * 60 + (m || 0);
  }
}
