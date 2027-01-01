// Reglas del ABM de seguridad con un repositorio en memoria (sin base).
// Grupos de partida, como en la migración: Recepción ⊂ Profesional ⊂ Administrador.
import { AdministrarSeguridadService } from './administrar-seguridad.service';
import type {
  GrupoVista,
  IAdministracionSeguridadRepository,
  NuevoUsuario,
  PermisoVista,
  UsuarioVista,
} from '../domain/puertos/administracion-seguridad.port';
import type { IHasher } from '../domain/puertos/hasher.port';
import { Grupo } from '../domain/grupo';
import { Permiso } from '../domain/permiso';
import { Usuario } from '../domain/usuario';

const PERMISOS: PermisoVista[] = [
  { id: 'p-ver', codigo: 'TUR_VER', nombre: 'Ver agenda' },
  { id: 'p-tur', codigo: 'TUR_CREAR', nombre: 'Crear turno' },
  { id: 'p-cob', codigo: 'COB_CONSULTAR', nombre: 'Consultar cobros' },
  { id: 'p-usr', codigo: 'USR_VER', nombre: 'Ver usuarios' },
  { id: 'p-grp', codigo: 'GRP_VER', nombre: 'Ver grupos y permisos' },
  {
    id: 'p-seg',
    codigo: 'USR_ASIGNAR_GRUPOS',
    nombre: 'Asignar grupos a un usuario',
  },
];

class RepoEnMemoria implements IAdministracionSeguridadRepository {
  grupos = new Map<
    string,
    { nombre: string; permisos: string[]; hijos: string[]; usuarios: number }
  >([
    [
      'g-rec',
      {
        nombre: 'Recepción',
        permisos: ['p-ver', 'p-tur'],
        hijos: [],
        usuarios: 0,
      },
    ],
    [
      'g-pro',
      {
        nombre: 'Profesional',
        permisos: ['p-cob'],
        hijos: ['g-rec'],
        usuarios: 0,
      },
    ],
    [
      'g-adm',
      {
        nombre: 'Administrador',
        permisos: ['p-usr', 'p-grp', 'p-seg'],
        hijos: ['g-pro'],
        usuarios: 1,
      },
    ],
  ]);
  emails = new Set(['debi@ori.local', 'otro@ori.local']);
  dueñoEmail = new Map([
    ['debi@ori.local', 'u-debi'],
    ['otro@ori.local', 'u-otro'],
  ]);
  actualizados: { id: string; nombre: string; email: string }[] = [];
  usuariosCreados: NuevoUsuario[] = [];
  gruposDeUsuario = new Map<string, string[]>();
  clavesCambiadas: string[] = [];

  listarPermisos() {
    return Promise.resolve(PERMISOS);
  }
  listarGrupos(): Promise<GrupoVista[]> {
    return Promise.resolve(
      [...this.grupos].map(([id, g]) => ({
        id,
        nombre: g.nombre,
        descripcion: null,
        permisos: g.permisos,
        subgrupos: g.hijos.map((h) => ({
          id: h,
          nombre: this.grupos.get(h)!.nombre,
        })),
        cantidadUsuarios: g.usuarios,
      })),
    );
  }
  cargarArbolDeGrupos() {
    const arbol = new Map(
      [...this.grupos].map(([id, g]) => [id, new Grupo(id, g.nombre)]),
    );
    for (const [id, g] of this.grupos) {
      for (const p of g.permisos) {
        const v = PERMISOS.find((x) => x.id === p)!;
        arbol.get(id)!.agregar(new Permiso(v.id, v.codigo, v.nombre));
      }
      for (const h of g.hijos) arbol.get(id)!.agregar(arbol.get(h)!);
    }
    return Promise.resolve(arbol);
  }
  existeGrupoConNombre(nombre: string, salvoId?: string) {
    return Promise.resolve(
      [...this.grupos].some(
        ([id, g]) =>
          id !== salvoId && g.nombre.toLowerCase() === nombre.toLowerCase(),
      ),
    );
  }
  crearGrupo(nombre: string) {
    this.grupos.set('g-nuevo', {
      nombre,
      permisos: [],
      hijos: [],
      usuarios: 0,
    });
    return Promise.resolve('g-nuevo');
  }
  actualizarGrupo() {
    return Promise.resolve();
  }
  eliminarGrupo(id: string) {
    this.grupos.delete(id);
    return Promise.resolve();
  }
  reemplazarPermisosDeGrupo(id: string, permisoIds: string[]) {
    this.grupos.get(id)!.permisos = permisoIds;
    return Promise.resolve();
  }
  reemplazarSubgrupos(id: string, hijoIds: string[]) {
    this.grupos.get(id)!.hijos = hijoIds;
    return Promise.resolve();
  }
  listarUsuarios(): Promise<UsuarioVista[]> {
    return Promise.resolve([]);
  }
  existeUsuario(id: string) {
    return Promise.resolve(id === 'u-debi' || id === 'u-otro');
  }
  existeEmail(email: string, salvoId?: string) {
    return Promise.resolve(
      this.emails.has(email) && this.dueñoEmail.get(email) !== salvoId,
    );
  }
  actualizarUsuario(id: string, nombre: string, email: string) {
    this.actualizados.push({ id, nombre, email });
    return Promise.resolve();
  }
  crearUsuario(datos: NuevoUsuario) {
    this.usuariosCreados.push(datos);
    return Promise.resolve('u-nuevo');
  }
  reemplazarGruposDeUsuario(id: string, grupoIds: string[]) {
    this.gruposDeUsuario.set(id, grupoIds);
    return Promise.resolve();
  }
  reemplazarPermisosDeUsuario() {
    return Promise.resolve();
  }
  cambiarActivo() {
    return Promise.resolve();
  }
  desbloquear() {
    return Promise.resolve();
  }
  cambiarClave(_id: string, hash: string) {
    this.clavesCambiadas.push(hash);
    return Promise.resolve();
  }
  comoLlamarte = new Map<string, string | null>();
  cambiarComoLlamarte(id: string, valor: string | null) {
    this.comoLlamarte.set(id, valor);
    return Promise.resolve();
  }
}

const hasher: IHasher = {
  hashear: (t) => Promise.resolve(`hash:${t}`),
  comparar: (t, h) => Promise.resolve(h === `hash:${t}`),
};

async function preparar() {
  const repo = new RepoEnMemoria();
  const servicio = new AdministrarSeguridadService(repo, hasher);
  const arbol = await repo.cargarArbolDeGrupos();
  // Debi: Administradora, con clave "Ori2026!"
  const debi = new Usuario(
    'u-debi',
    'Débora',
    'debi@ori.local',
    'hash:Ori2026!',
    true,
    false,
    0,
    'prof-1',
    [arbol.get('g-adm')!],
  );
  return { repo, servicio, debi };
}

describe('ABM de grupos', () => {
  it('crea un grupo y rechaza un nombre repetido (sin importar mayúsculas)', async () => {
    const { servicio } = await preparar();
    expect((await servicio.crearGrupo('Masajista')).exito).toBe(true);
    const r = await servicio.crearGrupo('masajista');
    expect(r.errores).toEqual(['Ya existe un grupo "masajista".']);
  });

  it('asigna permisos por código y avisa los que no existen', async () => {
    const { servicio, repo, debi } = await preparar();
    expect(
      (
        await servicio.asignarPermisosAGrupo(
          'g-rec',
          ['tur_ver', 'tur_crear', 'COB_CONSULTAR'],
          debi,
        )
      )?.exito,
    ).toBe(true);
    expect(repo.grupos.get('g-rec')!.permisos).toEqual([
      'p-ver',
      'p-tur',
      'p-cob',
    ]);
    const r = await servicio.asignarPermisosAGrupo(
      'g-rec',
      ['NO_EXISTE'],
      debi,
    );
    expect(r?.errores).toEqual(['No existen los permisos: NO_EXISTE.']);
  });

  it('RN-33: rechaza un subgrupo que formaría un ciclo y no guarda nada', async () => {
    const { servicio, repo, debi } = await preparar();
    const r = await servicio.asignarSubgrupos('g-rec', ['g-adm'], debi);
    expect(r?.exito).toBe(false);
    expect(r?.errores[0]).toContain('se formaría un ciclo');
    expect(repo.grupos.get('g-rec')!.hijos).toEqual([]);
  });

  it('RN-33: permite reorganizar subgrupos válidos', async () => {
    const { servicio, repo, debi } = await preparar();
    expect(
      (await servicio.asignarSubgrupos('g-adm', ['g-rec'], debi))?.exito,
    ).toBe(true);
    expect(repo.grupos.get('g-adm')!.hijos).toEqual(['g-rec']);
  });

  it('RN-35: no puede quitarle "Asignar grupos" al grupo del que depende su acceso', async () => {
    const { servicio, repo, debi } = await preparar();
    const r = await servicio.asignarPermisosAGrupo(
      'g-adm',
      ['TUR_CREAR'],
      debi,
    );
    expect(r?.errores[0]).toContain('Asignar grupos a un usuario');
    expect(repo.grupos.get('g-adm')!.permisos).toEqual([
      'p-usr',
      'p-grp',
      'p-seg',
    ]);
  });

  it('RN-35: tampoco esquivándolo por los subgrupos', async () => {
    const { servicio, repo, debi } = await preparar();
    // Debi está en Administrador; si Administrador pasa a contener solo a Recepción y
    // le sacamos el permiso por permisos, se rechaza. Con subgrupos: Recepción
    // gana un subgrupo, pero Administrador conserva su permiso propio -> se permite.
    expect((await servicio.asignarSubgrupos('g-rec', [], debi))?.exito).toBe(
      true,
    );
    await servicio.asignarPermisosAGrupo(
      'g-rec',
      ['TUR_VER', 'TUR_CREAR', 'USR_VER', 'GRP_VER', 'USR_ASIGNAR_GRUPOS'],
      debi,
    );
    repo.grupos.get('g-adm')!.permisos = [];
    // Ahora Debi depende de Recepción (Administrador > Profesional > Recepción)
    const r = await servicio.asignarSubgrupos('g-pro', [], debi);
    expect(r?.errores[0]).toContain('Asignar grupos a un usuario');
    expect(repo.grupos.get('g-pro')!.hijos).toEqual(['g-rec']);
  });

  it('RN-40: rechaza un permiso sin el permiso que necesita y no guarda nada', async () => {
    const { servicio, repo, debi } = await preparar();
    const r = await servicio.asignarPermisosAGrupo(
      'g-rec',
      ['TUR_CREAR'],
      debi,
    );
    expect(r?.errores).toEqual([
      'En el grupo "Recepción", "Crear turno" necesita "Ver agenda".',
    ]);
    expect(repo.grupos.get('g-rec')!.permisos).toEqual(['p-ver', 'p-tur']);
  });

  it('RN-40: alcanza con que el permiso necesario venga de un grupo incluido', async () => {
    const { servicio, repo, debi } = await preparar();
    // Profesional incluye a Recepción, que tiene "Ver agenda"
    const r = await servicio.asignarPermisosAGrupo(
      'g-pro',
      ['TUR_CREAR', 'COB_CONSULTAR'],
      debi,
    );
    expect(r?.exito).toBe(true);
    expect(repo.grupos.get('g-pro')!.permisos).toEqual(['p-tur', 'p-cob']);
  });

  it('RN-40: no deja sacar el grupo incluido que cubría un permiso necesario', async () => {
    const { servicio, repo, debi } = await preparar();
    repo.grupos.get('g-pro')!.permisos = ['p-tur']; // "Crear turno", sin "Ver agenda" propio
    const r = await servicio.asignarSubgrupos('g-pro', [], debi);
    expect(r?.errores).toEqual([
      'En el grupo "Profesional", "Crear turno" necesita "Ver agenda".',
    ]);
    expect(repo.grupos.get('g-pro')!.hijos).toEqual(['g-rec']);
  });

  it('RN-40: avisa desde el grupo editado cuando el que pierde algo es un grupo que lo incluye', async () => {
    const { servicio, repo, debi } = await preparar();
    repo.grupos.get('g-pro')!.permisos = ['p-tur']; // Profesional usa "Ver agenda" de Recepción
    const r = await servicio.asignarPermisosAGrupo('g-rec', [], debi);
    expect(r?.errores).toEqual([
      'No se puede quitar "Ver agenda": el grupo "Profesional" lo necesita para "Crear turno".',
    ]);
    expect(repo.grupos.get('g-rec')!.permisos).toEqual(['p-ver', 'p-tur']);
  });

  it('no elimina un grupo con usuarios ni uno que está dentro de otro', async () => {
    const { servicio } = await preparar();
    expect((await servicio.eliminarGrupo('g-adm'))?.errores[0]).toContain(
      'tiene usuarios asignados',
    );
    expect((await servicio.eliminarGrupo('g-rec'))?.errores[0]).toContain(
      'forma parte del grupo "Profesional"',
    );
  });

  it('un grupo inexistente devuelve null (404)', async () => {
    const { servicio } = await preparar();
    expect(await servicio.eliminarGrupo('no-existe')).toBeNull();
  });
});

describe('ABM de usuarios', () => {
  it('crea el usuario con la clave cifrada y la agenda de quien lo crea', async () => {
    const { servicio, repo, debi } = await preparar();
    const r = await servicio.crearUsuario(
      {
        nombre: 'Sofi',
        email: ' Sofi@Ori.Local ',
        clave: 'Sofi2026',
        grupoIds: ['g-rec'],
      },
      debi,
    );
    expect(r.exito).toBe(true);
    expect(repo.usuariosCreados[0]).toEqual({
      nombre: 'Sofi',
      email: 'sofi@ori.local',
      passwordHash: 'hash:Sofi2026',
      profesionalId: 'prof-1',
      grupoIds: ['g-rec'],
    });
  });

  it('rechaza email repetido, clave débil (RN-34) y grupos inexistentes, todo junto', async () => {
    const { servicio, debi } = await preparar();
    const r = await servicio.crearUsuario(
      {
        nombre: 'X',
        email: 'debi@ori.local',
        clave: 'corta',
        grupoIds: ['g-nada'],
      },
      debi,
    );
    expect(r.errores).toEqual([
      'Ya existe un usuario con el email debi@ori.local.',
      'La clave debe tener al menos 8 caracteres.',
      'La clave debe tener al menos un número.',
      'No existen los grupos: g-nada.',
    ]);
  });

  it('RN-35: no puede quitarse a sí misma el acceso a usuarios', async () => {
    const { servicio, debi, repo } = await preparar();
    const r = await servicio.asignarGruposAUsuario('u-debi', ['g-pro'], debi);
    expect(r?.errores[0]).toContain('Asignar grupos a un usuario');
    expect(repo.gruposDeUsuario.has('u-debi')).toBe(false);
  });

  it('RN-35: a otro usuario sí le puede cambiar los grupos', async () => {
    const { servicio, debi } = await preparar();
    expect(
      (await servicio.asignarGruposAUsuario('u-otro', ['g-rec'], debi))?.exito,
    ).toBe(true);
  });

  it('no puede darse de baja a sí misma', async () => {
    const { servicio, debi } = await preparar();
    expect((await servicio.cambiarActivo('u-debi', false, debi))?.exito).toBe(
      false,
    );
    expect((await servicio.cambiarActivo('u-otro', false, debi))?.exito).toBe(
      true,
    );
  });
});

describe('Modificar usuario', () => {
  it('guarda nombre y email normalizados', async () => {
    const { servicio, repo } = await preparar();
    const r = await servicio.modificarUsuario('u-otro', {
      nombre: '  Sofi Paz ',
      email: ' Sofi@Ori.Local ',
    });
    expect(r?.exito).toBe(true);
    expect(repo.actualizados).toEqual([
      { id: 'u-otro', nombre: 'Sofi Paz', email: 'sofi@ori.local' },
    ]);
  });

  it('puede conservar su propio email', async () => {
    const { servicio } = await preparar();
    const r = await servicio.modificarUsuario('u-otro', {
      nombre: 'Otro',
      email: 'otro@ori.local',
    });
    expect(r?.exito).toBe(true);
  });

  it('no puede usar el email de otro usuario', async () => {
    const { servicio, repo } = await preparar();
    const r = await servicio.modificarUsuario('u-otro', {
      nombre: 'Otro',
      email: 'debi@ori.local',
    });
    expect(r?.errores).toEqual([
      'Ya existe un usuario con el email debi@ori.local.',
    ]);
    expect(repo.actualizados).toEqual([]);
  });

  it('exige nombre y email válido; null si no existe', async () => {
    const { servicio } = await preparar();
    const r = await servicio.modificarUsuario('u-otro', {
      nombre: ' ',
      email: 'sin-arroba',
    });
    expect(r?.errores).toEqual([
      'El nombre es obligatorio.',
      'El email no es válido.',
    ]);
    expect(
      await servicio.modificarUsuario('nadie', { nombre: 'x', email: 'x@x.x' }),
    ).toBeNull();
  });
});

describe('Cambio de clave', () => {
  it('exige la clave actual correcta', async () => {
    const { servicio, debi } = await preparar();
    const r = await servicio.cambiarClave(debi, 'otra', 'Nueva2026');
    expect(r.errores).toEqual(['La clave actual no es correcta.']);
  });

  it('la nueva cumple RN-34 y es distinta de la actual', async () => {
    const { servicio, debi } = await preparar();
    expect(
      (await servicio.cambiarClave(debi, 'Ori2026!', 'Ori2026!')).errores,
    ).toEqual(['La clave nueva tiene que ser distinta de la actual.']);
    expect((await servicio.cambiarClave(debi, 'Ori2026!', 'debil')).exito).toBe(
      false,
    );
  });

  it('guarda la nueva clave cifrada', async () => {
    const { servicio, debi, repo } = await preparar();
    expect(
      (await servicio.cambiarClave(debi, 'Ori2026!', 'Nueva2026')).exito,
    ).toBe(true);
    expect(repo.clavesCambiadas).toEqual(['hash:Nueva2026']);
  });
});

describe('Cómo te llamamos', () => {
  it('guarda el nombre elegido, sin espacios de más', async () => {
    const { servicio, debi, repo } = await preparar();
    const r = await servicio.cambiarComoLlamarte(debi, '  Debi  ');
    expect(r.valor).toBe('Debi');
    expect(repo.comoLlamarte.get('u-debi')).toBe('Debi');
  });

  it('vacío vuelve a usar el nombre', async () => {
    const { servicio, debi, repo } = await preparar();
    expect((await servicio.cambiarComoLlamarte(debi, '   ')).valor).toBeNull();
    expect(repo.comoLlamarte.get('u-debi')).toBeNull();
  });

  it('no acepta nombres muy largos', async () => {
    const { servicio, debi } = await preparar();
    const r = await servicio.cambiarComoLlamarte(debi, 'x'.repeat(31));
    expect(r.exito).toBe(false);
  });

  it('sin nombre elegido, saluda con el primer nombre', () => {
    const u = new Usuario(
      'u',
      'Débora Rinaldo',
      'd@x',
      'h',
      true,
      false,
      0,
      null,
    );
    expect(u.nombreParaSaludar).toBe('Débora');
    const v = new Usuario(
      'u',
      'Débora Rinaldo',
      'd@x',
      'h',
      true,
      false,
      0,
      null,
      [],
      [],
      'Debi',
    );
    expect(v.nombreParaSaludar).toBe('Debi');
  });
});
