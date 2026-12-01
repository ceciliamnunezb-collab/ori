// src/seguridad/application/login.use-case.ts
// RF-10.1: autentica al usuario con email y clave y le emite un token.
import { Inject, Injectable } from '@nestjs/common';
import { ResultadoOperacion } from '../../turnos/application/resultado-operacion';
import type { IUsuarioRepository } from '../domain/puertos/usuario-repository.port';
import { USUARIO_REPOSITORY } from '../domain/puertos/usuario-repository.port';
import type { IHasher } from '../domain/puertos/hasher.port';
import { HASHER } from '../domain/puertos/hasher.port';
import type { IEmisorToken } from '../domain/puertos/emisor-token.port';
import { EMISOR_TOKEN } from '../domain/puertos/emisor-token.port';
import {
  REGISTRO_SESIONES,
  type IRegistroSesiones,
  type OrigenPedido,
  type ResultadoIngreso,
} from '../domain/puertos/registro-sesiones.port';
import { randomUUID } from 'node:crypto';

export interface LoginCommand {
  email: string;
  clave: string;
}

export interface SesionIniciada {
  token: string;
  usuario: {
    id: string;
    nombre: string;
    comoLlamarte: string | null;
    nombreParaSaludar: string;
    email: string;
    profesionalId: string | null;
    permisos: string[];
  };
}

// Mismo mensaje si el email no existe o si la clave es incorrecta:
// así no se revela qué emails están registrados.
export const CREDENCIALES_INVALIDAS = 'Email o clave incorrectos.';
export const USUARIO_BLOQUEADO =
  'El usuario está bloqueado por intentos fallidos. Pedile al administrador que lo desbloquee.';
export const USUARIO_INACTIVO = 'El usuario está dado de baja.';

@Injectable()
export class LoginUseCase {
  constructor(
    @Inject(USUARIO_REPOSITORY) private readonly usuarios: IUsuarioRepository,
    @Inject(HASHER) private readonly hasher: IHasher,
    @Inject(EMISOR_TOKEN) private readonly tokens: IEmisorToken,
    @Inject(REGISTRO_SESIONES) private readonly sesiones: IRegistroSesiones,
  ) {}

  // Cada intento queda registrado (auditoría de ingresos), salga bien o mal
  async ejecutar(
    cmd: LoginCommand,
    origen: OrigenPedido = { ip: null, agente: null },
  ): Promise<ResultadoOperacion<SesionIniciada>> {
    const email = (cmd.email ?? '').trim().toLowerCase();
    const sesionId = randomUUID();
    const registrar = (resultado: ResultadoIngreso, usuarioId: string | null) =>
      this.sesiones.registrar({
        id: sesionId,
        usuarioId,
        emailIngresado: email,
        resultado,
        ...origen,
      });

    const usuario = await this.usuarios.buscarPorEmail(email);
    if (!usuario) {
      await registrar('USUARIO_INEXISTENTE', null);
      return ResultadoOperacion.fallo([CREDENCIALES_INVALIDAS]);
    }

    // Un usuario bloqueado no entra ni con la clave correcta (RN-32)
    if (usuario.bloqueado) {
      await registrar('BLOQUEADO', usuario.id);
      return ResultadoOperacion.fallo([USUARIO_BLOQUEADO]);
    }
    if (!usuario.activo) {
      await registrar('INACTIVO', usuario.id);
      return ResultadoOperacion.fallo([USUARIO_INACTIVO]);
    }

    const claveCorrecta = await this.hasher.comparar(
      cmd.clave ?? '',
      usuario.passwordHash,
    );

    if (!claveCorrecta) {
      usuario.registrarIntentoFallido();
      await this.usuarios.guardarEstadoAcceso(usuario);
      await registrar('CLAVE_INCORRECTA', usuario.id);
      return ResultadoOperacion.fallo(
        usuario.bloqueado
          ? [CREDENCIALES_INVALIDAS, USUARIO_BLOQUEADO]
          : [CREDENCIALES_INVALIDAS],
      );
    }

    if (usuario.intentosFallidos > 0) {
      usuario.registrarIngresoExitoso();
      await this.usuarios.guardarEstadoAcceso(usuario);
    }

    await registrar('EXITOSO', usuario.id);
    const { token, expira } = await this.tokens.emitir({
      usuarioId: usuario.id,
      email: usuario.email,
      sesionId,
    });
    await this.sesiones.fijarVencimiento(sesionId, expira);
    return ResultadoOperacion.ok({
      token,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        comoLlamarte: usuario.comoLlamarte,
        nombreParaSaludar: usuario.nombreParaSaludar,
        email: usuario.email,
        profesionalId: usuario.profesionalId,
        permisos: usuario.obtenerCodigos(),
      },
    });
  }
}
