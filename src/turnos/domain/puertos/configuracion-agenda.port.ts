// src/turnos/domain/puertos/configuracion-agenda.port.ts
// Persistencia de la configuración de la agenda de un profesional.
import type {
  Franja,
  NuevoBloqueo,
} from '../configuracion/configuracion-agenda';

export interface Bloqueo extends NuevoBloqueo {
  id: string;
}

export interface ConfiguracionAgenda {
  maxSimultaneos: number;
  franjas: Franja[];
  bloqueos: Bloqueo[]; // vigentes: los que terminan hoy o después
}

export interface IConfiguracionAgendaRepository {
  obtener(
    profesionalId: string,
    hoy: string,
  ): Promise<ConfiguracionAgenda | null>;
  guardarMaxSimultaneos(profesionalId: string, max: number): Promise<void>;
  reemplazarFranjas(profesionalId: string, franjas: Franja[]): Promise<void>;
  agregarBloqueo(profesionalId: string, bloqueo: NuevoBloqueo): Promise<string>;
  eliminarBloqueo(profesionalId: string, id: string): Promise<boolean>;
}
