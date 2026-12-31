// src/seguridad/domain/dependencias-permisos.ts
// RN-40: algunos permisos atómicos solo sirven junto con otro. Por ejemplo,
// "Registrar cobro" no se puede usar sin "Ver agenda", porque el cobro se hace
// desde la agenda. Un grupo no puede tener un permiso sin los que este necesita
// (ya sea como propios o heredados de un grupo que incluye).

export const DEPENDENCIAS: Readonly<Record<string, readonly string[]>> = {
  // Todo lo que se hace sobre un turno se hace desde la agenda
  TUR_CREAR: ['TUR_VER'],
  TUR_CONFIRMAR: ['TUR_VER'],
  TUR_RECHAZAR: ['TUR_VER'],
  TUR_REPROGRAMAR: ['TUR_VER'],
  TUR_CANCELAR: ['TUR_VER'],
  TUR_INASISTENCIA: ['TUR_VER'],
  COB_REGISTRAR: ['TUR_VER'],
  COB_VERIFICAR_TRANSFERENCIA: ['TUR_VER'],

  AGE_HORARIO: ['AGE_VER'],
  AGE_SIMULTANEOS: ['AGE_VER'],
  AGE_BLOQUEO_CREAR: ['AGE_VER'],
  AGE_BLOQUEO_ELIMINAR: ['AGE_VER'],

  CLI_VER_FICHA: ['CLI_VER'],
  CLI_CREAR: ['CLI_VER'],
  CLI_MODIFICAR: ['CLI_VER'],
  CLI_ELIMINAR: ['CLI_VER'],

  SRV_CREAR: ['SRV_VER'],
  SRV_MODIFICAR: ['SRV_VER'],
  SRV_ELIMINAR: ['SRV_VER'],

  NOT_ENVIAR: ['NOT_VER'],
  NOT_GENERAR: ['NOT_VER'],

  // Para elegir los grupos de un usuario hay que poder ver la lista de grupos
  USR_CREAR: ['USR_VER', 'GRP_VER'],
  USR_MODIFICAR: ['USR_VER'],
  USR_ASIGNAR_GRUPOS: ['USR_VER', 'GRP_VER'],
  USR_RESETEAR_CLAVE: ['USR_VER'],
  USR_DESBLOQUEAR: ['USR_VER'],
  USR_BAJA: ['USR_VER'],
  USR_REACTIVAR: ['USR_VER'],

  GRP_CREAR: ['GRP_VER'],
  GRP_MODIFICAR: ['GRP_VER'],
  GRP_ASIGNAR_PERMISOS: ['GRP_VER'],
  GRP_ASIGNAR_SUBGRUPOS: ['GRP_VER'],
  GRP_ELIMINAR: ['GRP_VER'],
};

export const requiere = (codigo: string): readonly string[] =>
  DEPENDENCIAS[codigo] ?? [];

export interface DependenciaFaltante {
  permiso: string;
  falta: string;
}

// Devuelve los permisos que faltan para que los códigos dados se puedan usar.
// `tiene` dice si el grupo cuenta con un permiso (propio o heredado).
export function dependenciasFaltantes(
  codigos: readonly string[],
  tiene: (codigo: string) => boolean,
): DependenciaFaltante[] {
  const faltantes: DependenciaFaltante[] = [];
  for (const permiso of codigos) {
    for (const falta of requiere(permiso)) {
      if (!tiene(falta)) faltantes.push({ permiso, falta });
    }
  }
  return faltantes;
}
