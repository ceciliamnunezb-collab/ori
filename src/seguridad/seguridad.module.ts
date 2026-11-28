// src/seguridad/seguridad.module.ts
// Módulo de seguridad (RF-10): login con JWT + bcrypt y permisos con patrón Composite.
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './presentation/auth.controller';
import { SeguridadController } from './presentation/seguridad.controller';
import { AdministrarSeguridadService } from './application/administrar-seguridad.service';
import { ADMINISTRACION_SEGURIDAD } from './domain/puertos/administracion-seguridad.port';
import { PrismaAdministracionSeguridadRepository } from './infrastructure/prisma-administracion-seguridad.repository';
import { GuardPermisos } from './presentation/guard-permisos';
import { LoginUseCase } from './application/login.use-case';
import { USUARIO_REPOSITORY } from './domain/puertos/usuario-repository.port';
import { HASHER } from './domain/puertos/hasher.port';
import { EMISOR_TOKEN } from './domain/puertos/emisor-token.port';
import { PrismaUsuarioRepository } from './infrastructure/prisma-usuario.repository';
import { BcryptHasher } from './infrastructure/bcrypt-hasher';
import { JwtEmisorToken } from './infrastructure/jwt-emisor-token';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET');
        if (!secret) {
          throw new Error(
            'Falta JWT_SECRET en el archivo .env (ver .env.example).',
          );
        }
        return {
          secret,
          signOptions: {
            expiresIn: config.get<string>('JWT_EXPIRA', '8h') as `${number}h`,
          },
        };
      },
    }),
  ],
  controllers: [AuthController, SeguridadController],
  providers: [
    LoginUseCase,
    AdministrarSeguridadService,
    {
      provide: ADMINISTRACION_SEGURIDAD,
      useClass: PrismaAdministracionSeguridadRepository,
    },
    { provide: USUARIO_REPOSITORY, useClass: PrismaUsuarioRepository },
    { provide: HASHER, useClass: BcryptHasher },
    { provide: EMISOR_TOKEN, useClass: JwtEmisorToken },
    // Guard global: protege TODOS los endpoints salvo los marcados @Publico
    { provide: APP_GUARD, useClass: GuardPermisos },
  ],
  exports: [HASHER],
})
export class SeguridadModule {}
