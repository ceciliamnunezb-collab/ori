// RN-36: recuperación de clave por mail, con dobles de los puertos.
import {
  ENLACE_INVALIDO,
  MENSAJE_SOLICITUD,
  RecuperarClaveService,
} from './recuperar-clave.service';
import { Usuario } from '../domain/usuario';
import type { IUsuarioRepository } from '../domain/puertos/usuario-repository.port';
import type { IHasher } from '../domain/puertos/hasher.port';
import type { IEnvioMail, Mail } from '../domain/puertos/envio-mail.port';
import type {
  IGeneradorToken,
  ITokenRecuperacionRepository,
  TokenVigente,
} from '../domain/puertos/token-recuperacion.port';

const AHORA = new Date('2026-11-28T18:00:00Z');
const minutos = (n: number) => new Date(AHORA.getTime() + n * 60_000);

interface FilaToken {
  id: string;
  usuarioId: string;
  tokenHash: string;
  venceEn: Date;
  usadoEn: Date | null;
}

class TokensEnMemoria implements ITokenRecuperacionRepository {
  filas: FilaToken[] = [];
  claveGuardada: string | null = null;
  invalidarPendientes(usuarioId: string, ahora: Date) {
    this.filas
      .filter((f) => f.usuarioId === usuarioId && !f.usadoEn)
      .forEach((f) => (f.usadoEn = ahora));
    return Promise.resolve();
  }
  guardar(usuarioId: string, tokenHash: string, venceEn: Date) {
    this.filas.push({
      id: `t${this.filas.length + 1}`,
      usuarioId,
      tokenHash,
      venceEn,
      usadoEn: null,
    });
    return Promise.resolve();
  }
  buscarVigente(tokenHash: string, ahora: Date): Promise<TokenVigente | null> {
    const f = this.filas.find(
      (x) => x.tokenHash === tokenHash && !x.usadoEn && x.venceEn > ahora,
    );
    return Promise.resolve(f ? { id: f.id, usuarioId: f.usuarioId } : null);
  }
  restablecerClave(token: TokenVigente, passwordHash: string, ahora: Date) {
    this.claveGuardada = passwordHash;
    return this.invalidarPendientes(token.usuarioId, ahora);
  }
}

class MailFalso implements IEnvioMail {
  enviados: Mail[] = [];
  enviar(mail: Mail) {
    this.enviados.push(mail);
    return Promise.resolve();
  }
}

function preparar(activo = true) {
  const debi = new Usuario(
    'u1',
    'Débora',
    'debi@ori.local',
    'hash:vieja',
    activo,
    false,
    0,
    null,
  );
  const usuarios: IUsuarioRepository = {
    buscarPorEmail: (e) => Promise.resolve(e === debi.email ? debi : null),
    buscarPorId: () => Promise.resolve(debi),
    guardarEstadoAcceso: () => Promise.resolve(),
  };
  let n = 0;
  const generador: IGeneradorToken = {
    generar: () => `token${++n}`,
    hashear: (t) => `sha:${t}`,
  };
  const hasher: IHasher = {
    hashear: (t) => Promise.resolve(`hash:${t}`),
    comparar: (t, h) => Promise.resolve(h === `hash:${t}`),
  };
  const tokens = new TokensEnMemoria();
  const mail = new MailFalso();
  const servicio = new RecuperarClaveService(
    usuarios,
    tokens,
    generador,
    hasher,
    mail,
    {
      urlFrontend: 'http://localhost:5173',
    },
  );
  return { servicio, tokens, mail };
}

describe('RN-36: recuperación de clave', () => {
  it('manda el enlace por mail y guarda solo el hash del token', async () => {
    const { servicio, tokens, mail } = preparar();
    const r = await servicio.solicitar(' Debi@Ori.Local ', AHORA);
    expect(r.valor).toBe(MENSAJE_SOLICITUD);
    expect(mail.enviados[0].para).toBe('debi@ori.local');
    expect(mail.enviados[0].texto).toContain(
      'http://localhost:5173/restablecer-clave?token=token1',
    );
    expect(tokens.filas[0].tokenHash).toBe('sha:token1');
    expect(tokens.filas[0].venceEn).toEqual(minutos(30));
  });

  it('un email que no existe recibe la misma respuesta y no se manda nada', async () => {
    const { servicio, mail } = preparar();
    expect((await servicio.solicitar('nadie@ori.local', AHORA)).valor).toBe(
      MENSAJE_SOLICITUD,
    );
    expect(mail.enviados).toHaveLength(0);
  });

  it('a un usuario dado de baja no se le manda el enlace', async () => {
    const { servicio, mail } = preparar(false);
    await servicio.solicitar('debi@ori.local', AHORA);
    expect(mail.enviados).toHaveLength(0);
  });

  it('con el token vigente se guarda la clave nueva cifrada', async () => {
    const { servicio, tokens } = preparar();
    await servicio.solicitar('debi@ori.local', AHORA);
    const r = await servicio.restablecer('token1', 'Nueva2026', minutos(10));
    expect(r.exito).toBe(true);
    expect(tokens.claveGuardada).toBe('hash:Nueva2026');
  });

  it('el token sirve una sola vez', async () => {
    const { servicio } = preparar();
    await servicio.solicitar('debi@ori.local', AHORA);
    await servicio.restablecer('token1', 'Nueva2026', minutos(10));
    const r = await servicio.restablecer('token1', 'Otra2026x', minutos(11));
    expect(r.errores).toEqual([ENLACE_INVALIDO]);
  });

  it('valores límite del vencimiento: a los 29 minutos sirve, a los 30 ya no', async () => {
    const a = preparar();
    await a.servicio.solicitar('debi@ori.local', AHORA);
    expect(
      (await a.servicio.restablecer('token1', 'Nueva2026', minutos(29))).exito,
    ).toBe(true);
    const b = preparar();
    await b.servicio.solicitar('debi@ori.local', AHORA);
    expect(
      (await b.servicio.restablecer('token1', 'Nueva2026', minutos(30)))
        .errores,
    ).toEqual([ENLACE_INVALIDO]);
  });

  it('pedir un enlace nuevo invalida el anterior', async () => {
    const { servicio } = preparar();
    await servicio.solicitar('debi@ori.local', AHORA);
    await servicio.solicitar('debi@ori.local', minutos(1));
    expect(
      (await servicio.restablecer('token1', 'Nueva2026', minutos(2))).exito,
    ).toBe(false);
    expect(
      (await servicio.restablecer('token2', 'Nueva2026', minutos(2))).exito,
    ).toBe(true);
  });

  it('la clave nueva cumple RN-34 y el token no se gasta si es débil', async () => {
    const { servicio } = preparar();
    await servicio.solicitar('debi@ori.local', AHORA);
    expect(
      (await servicio.restablecer('token1', 'corta', minutos(5))).exito,
    ).toBe(false);
    expect(
      (await servicio.restablecer('token1', 'Nueva2026', minutos(6))).exito,
    ).toBe(true);
  });

  it('un token inventado o vacío no sirve', async () => {
    const { servicio } = preparar();
    expect(
      (await servicio.restablecer('inventado', 'Nueva2026', AHORA)).errores,
    ).toEqual([ENLACE_INVALIDO]);
    expect(
      (await servicio.restablecer('', 'Nueva2026', AHORA)).errores,
    ).toEqual([ENLACE_INVALIDO]);
  });
});
