// Pruebas del login (RF-10.1) con dobles de los puertos: sin base ni bcrypt real.
import {
  CREDENCIALES_INVALIDAS,
  LoginUseCase,
  USUARIO_BLOQUEADO,
  USUARIO_INACTIVO,
} from './login.use-case';
import { Usuario } from '../domain/usuario';
import type { IUsuarioRepository } from '../domain/puertos/usuario-repository.port';
import type { IHasher } from '../domain/puertos/hasher.port';
import type {
  DatosToken,
  IEmisorToken,
} from '../domain/puertos/emisor-token.port';
import type {
  IRegistroSesiones,
  NuevoIngreso,
} from '../domain/puertos/registro-sesiones.port';

// Registro de sesiones en memoria: guarda cada intento
class RegistroFalso implements IRegistroSesiones {
  ingresos: (NuevoIngreso & { expira?: Date })[] = [];
  registrar(i: NuevoIngreso) {
    this.ingresos.push(i);
    return Promise.resolve();
  }
  fijarVencimiento(id: string, expira: Date) {
    const i = this.ingresos.find((x) => x.id === id);
    if (i) i.expira = expira;
    return Promise.resolve();
  }
  estaAbierta() {
    return Promise.resolve(true);
  }
  cerrar() {
    return Promise.resolve();
  }
}

class UsuarioRepoFalso implements IUsuarioRepository {
  guardados = 0;
  constructor(private readonly usuario: Usuario | null) {}
  buscarPorEmail(email: string) {
    return Promise.resolve(this.usuario?.email === email ? this.usuario : null);
  }
  buscarPorId() {
    return Promise.resolve(this.usuario);
  }
  guardarEstadoAcceso() {
    this.guardados++;
    return Promise.resolve();
  }
}

// La "clave correcta" es la que coincide con el hash, sin cifrar de verdad
const hasherFalso: IHasher = {
  hashear: (t) => Promise.resolve(`hash:${t}`),
  comparar: (t, h) => Promise.resolve(h === `hash:${t}`),
};

const emisorFalso: IEmisorToken = {
  emitir: (d: DatosToken) =>
    Promise.resolve({
      token: `token-de-${d.usuarioId}`,
      expira: new Date('2026-12-01T20:00:00Z'),
    }),
  verificar: () => Promise.resolve(null),
};

function debi(
  opciones: { activo?: boolean; bloqueado?: boolean; intentos?: number } = {},
) {
  return new Usuario(
    'u1',
    'Débora',
    'debi@ori.local',
    'hash:Clave123',
    opciones.activo ?? true,
    opciones.bloqueado ?? false,
    opciones.intentos ?? 0,
    null,
  );
}

function login(usuario: Usuario | null) {
  const repo = new UsuarioRepoFalso(usuario);
  const sesiones = new RegistroFalso();
  return {
    repo,
    sesiones,
    caso: new LoginUseCase(repo, hasherFalso, emisorFalso, sesiones),
  };
}

describe('LoginUseCase', () => {
  it('con email y clave correctos devuelve el token', async () => {
    const { caso } = login(debi());
    const r = await caso.ejecutar({
      email: 'debi@ori.local',
      clave: 'Clave123',
    });
    expect(r.exito).toBe(true);
    expect(r.valor?.token).toBe('token-de-u1');
  });

  it('ignora mayúsculas y espacios en el email', async () => {
    const { caso } = login(debi());
    const r = await caso.ejecutar({
      email: '  Debi@Ori.Local ',
      clave: 'Clave123',
    });
    expect(r.exito).toBe(true);
  });

  it('email inexistente y clave incorrecta dan el mismo mensaje', async () => {
    const { caso } = login(debi());
    const a = await caso.ejecutar({
      email: 'nadie@ori.local',
      clave: 'Clave123',
    });
    const b = await caso.ejecutar({ email: 'debi@ori.local', clave: 'otra' });
    expect(a.errores).toEqual([CREDENCIALES_INVALIDAS]);
    expect(b.errores).toEqual([CREDENCIALES_INVALIDAS]);
  });

  it('RN-32: el tercer intento fallido bloquea y lo guarda', async () => {
    const u = debi({ intentos: 2 });
    const { caso, repo } = login(u);
    const r = await caso.ejecutar({ email: 'debi@ori.local', clave: 'otra' });
    expect(r.errores).toContain(USUARIO_BLOQUEADO);
    expect(u.bloqueado).toBe(true);
    expect(repo.guardados).toBe(1);
  });

  it('RN-32: bloqueado no entra ni con la clave correcta', async () => {
    const { caso } = login(debi({ bloqueado: true }));
    const r = await caso.ejecutar({
      email: 'debi@ori.local',
      clave: 'Clave123',
    });
    expect(r.exito).toBe(false);
    expect(r.errores).toEqual([USUARIO_BLOQUEADO]);
  });

  it('un usuario dado de baja no entra', async () => {
    const { caso } = login(debi({ activo: false }));
    const r = await caso.ejecutar({
      email: 'debi@ori.local',
      clave: 'Clave123',
    });
    expect(r.errores).toEqual([USUARIO_INACTIVO]);
  });

  it('el ingreso correcto reinicia los intentos fallidos', async () => {
    const u = debi({ intentos: 2 });
    const { caso, repo } = login(u);
    await caso.ejecutar({ email: 'debi@ori.local', clave: 'Clave123' });
    expect(u.intentosFallidos).toBe(0);
    expect(repo.guardados).toBe(1);
  });

  describe('auditoría de ingresos', () => {
    const origen = { ip: '190.1.2.3', agente: 'Chrome' };

    it('registra el ingreso exitoso con su vencimiento, IP y navegador', async () => {
      const { caso, sesiones } = login(debi());
      await caso.ejecutar(
        { email: 'debi@ori.local', clave: 'Clave123' },
        origen,
      );
      expect(sesiones.ingresos).toEqual([
        expect.objectContaining({
          usuarioId: 'u1',
          emailIngresado: 'debi@ori.local',
          resultado: 'EXITOSO',
          ip: '190.1.2.3',
          agente: 'Chrome',
          expira: new Date('2026-12-01T20:00:00Z'),
        }),
      ]);
    });

    it.each([
      [
        'un email que no existe',
        null,
        'otra@ori.local',
        'Clave123',
        'USUARIO_INEXISTENTE',
      ],
      [
        'una clave incorrecta',
        debi(),
        'debi@ori.local',
        'mal',
        'CLAVE_INCORRECTA',
      ],
      [
        'un usuario bloqueado',
        debi({ bloqueado: true }),
        'debi@ori.local',
        'Clave123',
        'BLOQUEADO',
      ],
      [
        'un usuario dado de baja',
        debi({ activo: false }),
        'debi@ori.local',
        'Clave123',
        'INACTIVO',
      ],
    ])(
      'registra el intento con %s',
      async (_caso, usuario, email, clave, resultado) => {
        const { caso, sesiones } = login(usuario);
        const r = await caso.ejecutar({ email, clave }, origen);
        expect(r.exito).toBe(false);
        expect(sesiones.ingresos.map((i) => i.resultado)).toEqual([resultado]);
      },
    );
  });
});
