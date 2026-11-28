// Pruebas del patrón Composite y de las reglas RN-32 y RN-33.
// Los valores esperados salen de la definición de grupos de la especificación:
// Asistente ⊂ Profesional ⊂ Administrador.
import { Permiso } from './permiso';
import { Grupo } from './grupo';
import { Usuario } from './usuario';
import { CicloDeGruposError } from './ciclo-de-grupos.error';

const crear = new Permiso('p1', 'TUR_CREAR', 'Crear turno');
const cancelar = new Permiso('p2', 'TUR_CANCELAR', 'Cancelar turno');
const usuarios = new Permiso('p3', 'SEG_USUARIOS', 'Gestionar usuarios');
const cobros = new Permiso('p4', 'COB_CONSULTAR', 'Consultar cobros');

function arbol() {
  const asistente = new Grupo('g1', 'Asistente');
  asistente.agregar(crear);
  const profesional = new Grupo('g2', 'Profesional');
  profesional.agregar(asistente);
  profesional.agregar(cancelar);
  const admin = new Grupo('g3', 'Administrador');
  admin.agregar(profesional);
  admin.agregar(usuarios);
  return { asistente, profesional, admin };
}

function usuario(grupos: Grupo[], directos: Permiso[] = []) {
  return new Usuario(
    'u1',
    'Débora',
    'debi@ori.local',
    'hash',
    true,
    false,
    0,
    null,
    grupos,
    directos,
  );
}

describe('Composite de permisos', () => {
  it('la hoja solo otorga su propio código', () => {
    expect(crear.tienePermiso('TUR_CREAR')).toBe(true);
    expect(crear.tienePermiso('TUR_CANCELAR')).toBe(false);
  });

  it('un grupo otorga los permisos de sus subgrupos en cualquier nivel', () => {
    const { asistente, admin } = arbol();
    expect(admin.tienePermiso('TUR_CREAR')).toBe(true); // Admin > Profesional > Asistente
    expect(asistente.tienePermiso('TUR_CANCELAR')).toBe(false); // no hereda hacia arriba
    expect([...admin.obtenerCodigos()].sort()).toEqual([
      'SEG_USUARIOS',
      'TUR_CANCELAR',
      'TUR_CREAR',
    ]);
  });

  it('el usuario suma permisos de sus grupos y permisos directos', () => {
    const { asistente } = arbol();
    const u = usuario([asistente], [cobros]);
    expect(u.tienePermiso('TUR_CREAR')).toBe(true); // por grupo
    expect(u.tienePermiso('COB_CONSULTAR')).toBe(true); // directo
    expect(u.tienePermiso('TUR_CANCELAR')).toBe(false);
    expect(u.obtenerCodigos()).toEqual(['COB_CONSULTAR', 'TUR_CREAR']);
  });

  it('un usuario sin grupos ni permisos no puede hacer nada', () => {
    expect(usuario([]).tienePermiso('TUR_CREAR')).toBe(false);
  });
});

describe('RN-33: grupos sin ciclos', () => {
  it('un grupo no puede contenerse a sí mismo', () => {
    const { asistente } = arbol();
    expect(() => asistente.agregar(asistente)).toThrow(CicloDeGruposError);
  });

  it('tampoco en forma indirecta (Asistente dentro de Administrador ya contiene a Asistente)', () => {
    const { asistente, admin } = arbol();
    expect(() => asistente.agregar(admin)).toThrow(CicloDeGruposError);
  });

  it('agregar dos veces el mismo componente no lo duplica', () => {
    const g = new Grupo('g9', 'Prueba');
    g.agregar(crear);
    g.agregar(crear);
    expect(g.componentes).toHaveLength(1);
  });
});

describe('RN-32: bloqueo por intentos fallidos', () => {
  it('se bloquea recién al tercer intento fallido', () => {
    const u = usuario([]);
    u.registrarIntentoFallido();
    u.registrarIntentoFallido();
    expect(u.bloqueado).toBe(false);
    u.registrarIntentoFallido();
    expect(u.bloqueado).toBe(true);
    expect(u.puedeIngresar()).toBe(false);
  });

  it('un ingreso correcto reinicia el contador', () => {
    const u = usuario([]);
    u.registrarIntentoFallido();
    u.registrarIntentoFallido();
    u.registrarIngresoExitoso();
    u.registrarIntentoFallido();
    expect(u.intentosFallidos).toBe(1);
    expect(u.bloqueado).toBe(false);
  });

  it('el desbloqueo deja el contador en cero', () => {
    const u = usuario([]);
    for (let i = 0; i < 3; i++) u.registrarIntentoFallido();
    u.desbloquear();
    expect(u.puedeIngresar()).toBe(true);
    expect(u.intentosFallidos).toBe(0);
  });
});
