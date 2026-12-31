// RN-40: dependencias entre permisos atómicos.
import {
  DEPENDENCIAS,
  dependenciasFaltantes,
  requiere,
} from './dependencias-permisos';

describe('Dependencias entre permisos (RN-40)', () => {
  it('cobrar necesita ver la agenda; ver la agenda no necesita nada', () => {
    expect(requiere('COB_REGISTRAR')).toEqual(['TUR_VER']);
    expect(requiere('TUR_VER')).toEqual([]);
  });

  it('informa cada permiso que falta, con el permiso que lo necesita', () => {
    const tiene = (c: string) => c === 'USR_VER';
    expect(
      dependenciasFaltantes(['USR_ASIGNAR_GRUPOS', 'CLI_ELIMINAR'], tiene),
    ).toEqual([
      { permiso: 'USR_ASIGNAR_GRUPOS', falta: 'GRP_VER' },
      { permiso: 'CLI_ELIMINAR', falta: 'CLI_VER' },
    ]);
  });

  it('no falta nada si el grupo tiene todo lo necesario', () => {
    expect(
      dependenciasFaltantes(['CLI_MODIFICAR', 'CLI_VER'], () => true),
    ).toEqual([]);
  });

  it('ningún permiso depende de sí mismo ni de uno que a su vez dependa de otro', () => {
    // Las dependencias tienen un solo nivel: siempre apuntan a un permiso "de ver"
    for (const [permiso, necesarios] of Object.entries(DEPENDENCIAS)) {
      expect(necesarios).not.toContain(permiso);
      for (const n of necesarios) expect(requiere(n)).toEqual([]);
    }
  });
});
