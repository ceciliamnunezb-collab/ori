// src/seguridad/seguridad.module.ts
// Módulo de seguridad (RF-10): login con JWT + bcrypt y permisos con patrón Composite.
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './presentation/auth.controller';
import {
  CONFIG_RECUPERACION,
  RecuperarClaveService,
} from './application/recuperar-clave.service';
import { ENVIO_MAIL } from './domain/puertos/envio-mail.port';
import {
  GENERADOR_TOKEN,
  TOKEN_RECUPERACION_REPOSITORY,
} from './domain/puertos/token-recuperacion.port';
import { CryptoGeneradorToken } from './infrastructure/crypto-generador-token';
import { PrismaTokenRecuperacionRepository } from './infrastructure/prisma-token-recuperacion.repository';
import { SmtpEnvioMail } from './infrastructure/smtp-envio-mail';
import { ConsolaEnvioMail } from './infrastructure/consola-envio-mail';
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
import { PrismaRegistroSesiones } from './infrastructure/prisma-registro-sesiones';
import { REGISTRO_SESIONES } from './domain/puertos/registro-sesiones.port';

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
    RecuperarClaveService,
    { provide: GENERADOR_TOKEN, useClass: CryptoGeneradorToken },
    {
      provide: TOKEN_RECUPERACION_REPOSITORY,
      useClass: PrismaTokenRecuperacionRepository,
    },
    {
      provide: CONFIG_RECUPERACION,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        urlFrontend: config.get<string>(
          'FRONTEND_URL',
          'http://localhost:5173',
        ),
      }),
    },
    // Con SMTP_HOST en el .env se envían mails reales; si no, se muestran en consola
    {
      provide: ENVIO_MAIL,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const host = config.get<string>('SMTP_HOST');
        if (!host) return new ConsolaEnvioMail();
        return new SmtpEnvioMail({
          host,
          puerto: Number(config.get<string>('SMTP_PORT', '587')),
          usuario: config.get<string>('SMTP_USER', ''),
          clave: config.get<string>('SMTP_PASS', ''),
          remitente: config.get<string>(
            'MAIL_REMITENTE',
            config.get<string>('SMTP_USER', ''),
          ),
        });
      },
    },
    {
      provide: ADMINISTRACION_SEGURIDAD,
      useClass: PrismaAdministracionSeguridadRepository,
    },
    { provide: USUARIO_REPOSITORY, useClass: PrismaUsuarioRepository },
    { provide: HASHER, useClass: BcryptHasher },
    { provide: EMISOR_TOKEN, useClass: JwtEmisorToken },
    { provide: REGISTRO_SESIONES, useClass: PrismaRegistroSesiones },
    // Guard global: protege TODOS los endpoints salvo los marcados @Publico
    { provide: APP_GUARD, useClass: GuardPermisos },
  ],
  exports: [HASHER],
})
export class SeguridadModule {}
