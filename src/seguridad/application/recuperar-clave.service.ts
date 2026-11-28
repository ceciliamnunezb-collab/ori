// src/seguridad/application/recuperar-clave.service.ts
// Recuperación de clave por mail (RN-36):
//  1. El usuario pide recuperar con su email -> se le manda un enlace con un token.
//  2. Con ese token elige una clave nueva.
// El token vence a los 30 minutos, sirve una sola vez y en la base se guarda solo su hash.
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ResultadoOperacion } from '../../turnos/application/resultado-operacion';
import type { IUsuarioRepository } from '../domain/puertos/usuario-repository.port';
import { USUARIO_REPOSITORY } from '../domain/puertos/usuario-repository.port';
import type { IHasher } from '../domain/puertos/hasher.port';
import { HASHER } from '../domain/puertos/hasher.port';
import type { IEnvioMail } from '../domain/puertos/envio-mail.port';
import { ENVIO_MAIL } from '../domain/puertos/envio-mail.port';
import type {
  IGeneradorToken,
  ITokenRecuperacionRepository,
} from '../domain/puertos/token-recuperacion.port';
import {
  GENERADOR_TOKEN,
  TOKEN_RECUPERACION_REPOSITORY,
} from '../domain/puertos/token-recuperacion.port';
import { PoliticaClave } from '../domain/politica-clave';

export const MINUTOS_VIGENCIA_ENLACE = 30;

export interface ConfigRecuperacion {
  urlFrontend: string; // a dónde apunta el enlace del mail
}
export const CONFIG_RECUPERACION = 'ConfigRecuperacion';

// Siempre la misma respuesta, exista o no el email: no se revela quién está registrado
export const MENSAJE_SOLICITUD =
  'Si el email está registrado, te enviamos un enlace para elegir una clave nueva.';
export const ENLACE_INVALIDO =
  'El enlace no es válido o ya venció. Pedí uno nuevo.';

@Injectable()
export class RecuperarClaveService {
  private readonly logger = new Logger('RecuperarClave');

  constructor(
    @Inject(USUARIO_REPOSITORY) private readonly usuarios: IUsuarioRepository,
    @Inject(TOKEN_RECUPERACION_REPOSITORY)
    private readonly tokens: ITokenRecuperacionRepository,
    @Inject(GENERADOR_TOKEN) private readonly generador: IGeneradorToken,
    @Inject(HASHER) private readonly hasher: IHasher,
    @Inject(ENVIO_MAIL) private readonly mail: IEnvioMail,
    @Inject(CONFIG_RECUPERACION) private readonly config: ConfigRecuperacion,
  ) {}

  async solicitar(
    email: string,
    ahora = new Date(),
  ): Promise<ResultadoOperacion<string>> {
    const usuario = await this.usuarios.buscarPorEmail(
      (email ?? '').trim().toLowerCase(),
    );
    // A un usuario dado de baja no se le manda nada, pero la respuesta es la misma
    if (!usuario || !usuario.activo)
      return ResultadoOperacion.ok(MENSAJE_SOLICITUD);

    await this.tokens.invalidarPendientes(usuario.id, ahora);
    const token = this.generador.generar();
    const venceEn = new Date(
      ahora.getTime() + MINUTOS_VIGENCIA_ENLACE * 60_000,
    );
    await this.tokens.guardar(
      usuario.id,
      this.generador.hashear(token),
      venceEn,
    );

    const enlace = `${this.config.urlFrontend}/restablecer-clave?token=${token}`;
    try {
      await this.mail.enviar({
        para: usuario.email,
        asunto: 'Ori · Recuperar tu clave',
        texto:
          `Hola ${usuario.nombre}:\n\n` +
          `Recibimos un pedido para cambiar tu clave de Ori. Para elegir una nueva, entrá a este enlace:\n\n` +
          `${enlace}\n\n` +
          `El enlace vence en ${MINUTOS_VIGENCIA_ENLACE} minutos y sirve una sola vez.\n` +
          `Si no lo pediste vos, ignorá este mail: tu clave actual sigue igual.\n\nOri`,
        html:
          `<p>Hola ${usuario.nombre}:</p>` +
          `<p>Recibimos un pedido para cambiar tu clave de Ori.</p>` +
          `<p><a href="${enlace}">Elegir una clave nueva</a></p>` +
          `<p>El enlace vence en ${MINUTOS_VIGENCIA_ENLACE} minutos y sirve una sola vez.<br>` +
          `Si no lo pediste vos, ignorá este mail: tu clave actual sigue igual.</p><p>Ori</p>`,
      });
    } catch (e) {
      // Se registra para quien opera el sistema; al usuario se le responde igual
      this.logger.error(
        `No se pudo enviar el mail de recuperación: ${String(e)}`,
      );
    }
    return ResultadoOperacion.ok(MENSAJE_SOLICITUD);
  }

  async restablecer(
    token: string,
    claveNueva: string,
    ahora = new Date(),
  ): Promise<ResultadoOperacion<true>> {
    const vigente = token
      ? await this.tokens.buscarVigente(this.generador.hashear(token), ahora)
      : null;
    if (!vigente) return ResultadoOperacion.fallo([ENLACE_INVALIDO]);

    const errores = PoliticaClave.validar(claveNueva); // RN-34
    if (errores.length) return ResultadoOperacion.fallo(errores);

    await this.tokens.restablecerClave(
      vigente,
      await this.hasher.hashear(claveNueva),
      ahora,
    );
    return ResultadoOperacion.ok(true);
  }
}
