// src/turnos/turnos.module.ts
import { Module } from '@nestjs/common';

import { CrearTurnoUseCase } from './application/crear-turno.use-case';
import {
  CancelarTurnoUseCase,
  ConfirmarTurnoUseCase,
  ReprogramarTurnoUseCase,
  RechazarTurnoUseCase,
  RegistrarInasistenciaUseCase,
  VALIDADOR_INASISTENCIA,
} from './application/transiciones-turno.use-case';
import { ValidadorTurno } from './domain/validaciones/validador-turno';

import { PrismaTurnoRepository } from './infrastructure/prisma-turno.repository';
import { PrismaDisponibilidadRepository } from './infrastructure/prisma-disponibilidad.repository';
import { PrismaServicioRepository } from './infrastructure/prisma-servicio.repository';

import { TurnosController } from './turnos.controller';
import { AgendaController } from './agenda.controller';
import { ConfiguracionAgendaController } from './configuracion-agenda.controller';
import { ConfigurarAgendaService } from './application/configurar-agenda.service';
import { PrismaConfiguracionAgendaRepository } from './infrastructure/prisma-configuracion-agenda.repository';
import { ConsultarAgendaUseCase } from './application/consultar-agenda.use-case';
import { RegistrarDetalleServicioUseCase } from './application/registrar-detalle-servicio.use-case';
import { PrismaConsultaAgenda } from './infrastructure/prisma-consulta-agenda';
import { ReglaFechaNoPasada } from './domain/validaciones/regla-fecha-no-pasada';
import { ReglaVentanaReserva } from './domain/validaciones/regla-ventana-reserva';
import { ReglaSuperposicion } from './domain/validaciones/regla-superposicion';
import { ITurnoRepository } from './domain/puertos/turno-repository.port';
import { ReglaDisponibilidad } from './domain/validaciones/regla-disponibilidad';
import { IDisponibilidadRepository } from './domain/puertos/disponibilidad-repository.port';
import { ValidadorCierre } from './domain/cierre/validador-cierre';
import { ReglaTurnoConfirmado } from './domain/cierre/regla-turno-confirmado';
import { ReglaHorarioAlcanzado } from './domain/cierre/regla-horario-alcanzado';

@Module({
  controllers: [
    TurnosController,
    AgendaController,
    ConfiguracionAgendaController,
  ],
  providers: [
    {
      provide: ValidadorTurno,
      useFactory: (
        repoTurno: ITurnoRepository,
        repoDisponibilidad: IDisponibilidadRepository,
      ) => {
        return new ValidadorTurno([
          new ReglaFechaNoPasada(),
          new ReglaVentanaReserva(30),
          new ReglaSuperposicion(repoTurno, repoDisponibilidad),
          new ReglaDisponibilidad(repoDisponibilidad),
        ]);
      },
      inject: ['ITurnoRepository', 'IDisponibilidadRepository'],
    },
    // Iteración 2: reglas para registrar la inasistencia (RN-26)
    {
      provide: VALIDADOR_INASISTENCIA,
      useFactory: () =>
        new ValidadorCierre([
          new ReglaTurnoConfirmado(),
          new ReglaHorarioAlcanzado(),
        ]),
    },
    CrearTurnoUseCase,
    ConfirmarTurnoUseCase,
    ReprogramarTurnoUseCase,
    CancelarTurnoUseCase,
    RechazarTurnoUseCase,
    RegistrarInasistenciaUseCase,
    ConsultarAgendaUseCase,
    RegistrarDetalleServicioUseCase,
    ConfigurarAgendaService,

    // Traducción interfaz -> clase concreta.
    // "cuando alguien pida 'ITurnoRepository', dale un PrismaTurnoRepository"
    {
      provide: 'ITurnoRepository',
      useClass: PrismaTurnoRepository,
    },
    {
      provide: 'IDisponibilidadRepository',
      useClass: PrismaDisponibilidadRepository,
    },
    {
      provide: 'IServicioRepository',
      useClass: PrismaServicioRepository,
    },
    // Lado de lectura de la agenda
    {
      provide: 'IConsultaAgenda',
      useClass: PrismaConsultaAgenda,
    },
    // Configuración de la agenda (horario, bloqueos, simultáneos)
    {
      provide: 'IConfiguracionAgendaRepository',
      useClass: PrismaConfiguracionAgendaRepository,
    },
  ],
  // Los módulos de la Iteración 2 trabajan sobre los mismos turnos
  // y el portal de reservas crea turnos con el mismo caso de uso
  exports: ['ITurnoRepository', CrearTurnoUseCase],
})
export class TurnosModule {}
