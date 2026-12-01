import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TurnosModule } from './turnos/turnos.module';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { NotificacionesModule } from './notificaciones/notificaciones.module';
import { CobrosModule } from './cobros/cobros.module';
import { SeguridadModule } from './seguridad/seguridad.module';
import { ClientesModule } from './clientes/clientes.module';
import { ServiciosModule } from './servicios/servicios.module';
import { ReportesModule } from './reportes/reportes.module';
import { AuditoriaModule } from './auditoria/auditoria.module';
import { NegocioModule } from './negocio/negocio.module';
import { ReservasModule } from './reservas/reservas.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    TurnosModule,
    // Iteración 2: cierre del ciclo del turno
    NotificacionesModule,
    CobrosModule,
    // Seguridad: login y permisos (guard global sobre todos los endpoints)
    SeguridadModule,
    ClientesModule,
    ServiciosModule,
    ReportesModule,
    AuditoriaModule,
    NegocioModule,
    // Portal público: la clienta pide su turno sin cuenta
    ReservasModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
