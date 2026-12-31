// src/seguridad/application/administrar-seguridad.service.ts
// Casos de uso del ABM de seguridad: lo que Pablo pide poder hacer "desde el sistema".
//  - Grupos: crear, modificar, eliminar, asignarles permisos y subgrupos.
//  - Usuarios: crear, asignarles grupos, dar de baja/alta, desbloquear.
//  - Cambio de clave del propio usuario.
// Cada método devuelve null si lo pedido no existe (404) o un ResultadoOperacion.
import { Inject, Injectable } from '@nestjs/common';
import { ResultadoOperacion } from '../../turnos/application/resultado-operacion';
import type {
  GrupoVista,
  IAdministracionSeguridadRepository,
  PermisoVista,
  UsuarioVista,
} from '../domain/puertos/administracion-seguridad.port';
import { ADMINISTRACION_SEGURIDAD } from '../domain/puertos/administracion-seguridad.port';
import type { IHasher } from '../domain/puertos/hasher.port';
import { HASHER } from '../domain/puertos/hasher.port';
import { PoliticaClave } from '../domain/politica-clave';
import { CicloDeGruposError } from '../domain/ciclo-de-grupos.error';
import { MAX_COMO_LLAMARTE, Usuario } from '../domain/usuario';
import { Grupo } from '../domain/grupo';
import { Permiso } from '../domain/permiso';
import { dependenciasFaltantes } from '../domain/dependencias-permisos';

// RN-35: nadie puede quitarse a sí mismo el acceso a la administración de usuarios,
// ni en forma directa (sus grupos o permisos) ni indirecta (editando un grupo del que depende)
// Ese acceso lo da el permiso atómico de asignar grupos a los usuarios.
export const PERMISO_ADMIN_USUARIOS = 'USR_ASIGNAR_GRUPOS';

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class AdministrarSeguridadService {
  constructor(
    @Inject(ADMINISTRACION_SEGURIDAD)
    private readonly repo: IAdministracionSeguridadRepository,
    @Inject(HASHER) private readonly hasher: IHasher,
  ) {}

  // ---------------- Consultas

  listarPermisos(): Promise<PermisoVista[]> {
    return this.repo.listarPermisos();
  }

  listarGrupos(): Promise<GrupoVista[]> {
    return this.repo.listarGrupos();
  }

  listarUsuarios(): Promise<UsuarioVista[]> {
    return this.repo.listarUsuarios();
  }

  // ---------------- Grupos

  async crearGrupo(
    nombre: string,
    descripcion?: string,
  ): Promise<ResultadoOperacion<{ id: string }>> {
    const limpio = (nombre ?? '').trim();
    if (!limpio) return ResultadoOperacion.fallo(['El nombre es obligatorio.']);
    if (await this.repo.existeGrupoConNombre(limpio)) {
      return ResultadoOperacion.fallo([`Ya existe un grupo "${limpio}".`]);
    }
    const id = await this.repo.crearGrupo(limpio, descripcion?.trim() || null);
    return ResultadoOperacion.ok({ id });
  }

  async modificarGrupo(
    id: string,
    nombre: string,
    descripcion?: string,
  ): Promise<ResultadoOperacion<true> | null> {
    if (!(await this.buscarGrupo(id))) return null;
    const limpio = (nombre ?? '').trim();
    if (!limpio) return ResultadoOperacion.fallo(['El nombre es obligatorio.']);
    if (await this.repo.existeGrupoConNombre(limpio, id)) {
      return ResultadoOperacion.fallo([`Ya existe un grupo "${limpio}".`]);
    }
    await this.repo.actualizarGrupo(id, limpio, descripcion?.trim() || null);
    return ResultadoOperacion.ok(true);
  }

  async eliminarGrupo(id: string): Promise<ResultadoOperacion<true> | null> {
    const grupo = await this.buscarGrupo(id);
    if (!grupo) return null;
    if (grupo.cantidadUsuarios > 0) {
      return ResultadoOperacion.fallo([
        `No se puede eliminar "${grupo.nombre}": tiene usuarios asignados.`,
      ]);
    }
    const grupos = await this.repo.listarGrupos();
    const padre = grupos.find((g) => g.subgrupos.some((s) => s.id === id));
    if (padre) {
      return ResultadoOperacion.fallo([
        `No se puede eliminar "${grupo.nombre}": forma parte del grupo "${padre.nombre}".`,
      ]);
    }
    await this.repo.eliminarGrupo(id);
    return ResultadoOperacion.ok(true);
  }

  async asignarPermisosAGrupo(
    id: string,
    codigos: string[],
    actor: Usuario,
  ): Promise<ResultadoOperacion<true> | null> {
    const arbol = await this.repo.cargarArbolDeGrupos();
    const grupo = arbol.get(id);
    if (!grupo) return null;
    const permisos = await this.resolverPermisos(codigos);
    if (!permisos.exito) return ResultadoOperacion.fallo(permisos.errores);

    // RN-35: se simula el cambio en el árbol antes de guardarlo
    const catalogo = await this.repo.listarPermisos();
    for (const actual of [...grupo.componentes]) {
      if (actual instanceof Permiso) grupo.quitar(actual);
    }
    for (const pid of permisos.valor!) {
      const p = catalogo.find((x) => x.id === pid)!;
      grupo.agregar(new Permiso(p.id, p.codigo, p.nombre));
    }
    if (!this.conservaAcceso(arbol, actor)) {
      return ResultadoOperacion.fallo([this.mensajeRn35()]);
    }
    const faltan = this.dependenciasSinCubrir(arbol, grupo, catalogo);
    if (faltan.length) return ResultadoOperacion.fallo(faltan);
    await this.repo.reemplazarPermisosDeGrupo(id, permisos.valor!);
    return ResultadoOperacion.ok(true);
  }

  // RN-33: se arma el árbol con los subgrupos nuevos; el Composite rechaza los ciclos
  async asignarSubgrupos(
    id: string,
    hijoIds: string[],
    actor: Usuario,
  ): Promise<ResultadoOperacion<true> | null> {
    const arbol = await this.repo.cargarArbolDeGrupos();
    const grupo = arbol.get(id);
    if (!grupo) return null;

    const ids = [...new Set(hijoIds ?? [])];
    const inexistentes = ids.filter((h) => !arbol.has(h));
    if (inexistentes.length) {
      return ResultadoOperacion.fallo([
        `No existen los grupos: ${inexistentes.join(', ')}.`,
      ]);
    }

    // Se quitan los subgrupos actuales y se prueban los nuevos
    for (const actual of [...grupo.componentes]) {
      if (actual instanceof Grupo) grupo.quitar(actual);
    }
    try {
      for (const h of ids) grupo.agregar(arbol.get(h)!);
    } catch (e) {
      if (e instanceof CicloDeGruposError) {
        return ResultadoOperacion.fallo([e.message]);
      }
      throw e;
    }
    if (!this.conservaAcceso(arbol, actor)) {
      return ResultadoOperacion.fallo([this.mensajeRn35()]);
    }
    // RN-40: sacar un grupo incluido puede dejar sin cubrir un permiso que dependía de él
    const faltan = this.dependenciasSinCubrir(
      arbol,
      grupo,
      await this.repo.listarPermisos(),
    );
    if (faltan.length) return ResultadoOperacion.fallo(faltan);

    await this.repo.reemplazarSubgrupos(id, ids);
    return ResultadoOperacion.ok(true);
  }

  // ---------------- Usuarios

  async crearUsuario(
    datos: {
      nombre: string;
      email: string;
      clave: string;
      grupoIds?: string[];
    },
    creador: Usuario,
  ): Promise<ResultadoOperacion<{ id: string }>> {
    const errores: string[] = [];
    const nombre = (datos.nombre ?? '').trim();
    const email = (datos.email ?? '').trim().toLowerCase();
    if (!nombre) errores.push('El nombre es obligatorio.');
    if (!EMAIL_VALIDO.test(email)) errores.push('El email no es válido.');
    else if (await this.repo.existeEmail(email)) {
      errores.push(`Ya existe un usuario con el email ${email}.`);
    }
    errores.push(...PoliticaClave.validar(datos.clave)); // RN-34

    const grupoIds = [...new Set(datos.grupoIds ?? [])];
    errores.push(...(await this.gruposInexistentes(grupoIds)));
    if (errores.length) return ResultadoOperacion.fallo(errores);

    const id = await this.repo.crearUsuario({
      nombre,
      email,
      passwordHash: await this.hasher.hashear(datos.clave),
      profesionalId: creador.profesionalId, // opera la misma agenda que quien lo crea
      grupoIds,
    });
    return ResultadoOperacion.ok({ id });
  }

  // Modificar los datos del usuario (nombre y email); la clave no se toca
  async modificarUsuario(
    id: string,
    datos: { nombre: string; email: string },
  ): Promise<ResultadoOperacion<true> | null> {
    if (!(await this.buscarUsuario(id))) return null;
    const errores: string[] = [];
    const nombre = (datos?.nombre ?? '').trim();
    const email = (datos?.email ?? '').trim().toLowerCase();
    if (!nombre) errores.push('El nombre es obligatorio.');
    if (!EMAIL_VALIDO.test(email)) errores.push('El email no es válido.');
    else if (await this.repo.existeEmail(email, id)) {
      errores.push(`Ya existe un usuario con el email ${email}.`);
    }
    if (errores.length) return ResultadoOperacion.fallo(errores);
    await this.repo.actualizarUsuario(id, nombre, email);
    return ResultadoOperacion.ok(true);
  }

  // Datos de un usuario para el ABM (null si no existe)
  async obtenerUsuario(id: string): Promise<UsuarioVista | null> {
    return (await this.repo.listarUsuarios()).find((u) => u.id === id) ?? null;
  }

  async asignarGruposAUsuario(
    id: string,
    grupoIds: string[],
    actor: Usuario,
  ): Promise<ResultadoOperacion<true> | null> {
    const usuario = await this.buscarUsuario(id);
    if (!usuario) return null;
    const ids = [...new Set(grupoIds ?? [])];
    const inexistentes = await this.gruposInexistentes(ids);
    if (inexistentes.length) return ResultadoOperacion.fallo(inexistentes);

    if (id === actor.id) {
      const arbol = await this.repo.cargarArbolDeGrupos();
      if (!this.conservaAcceso(arbol, actor, ids)) {
        return ResultadoOperacion.fallo([this.mensajeRn35()]);
      }
    }

    await this.repo.reemplazarGruposDeUsuario(id, ids);
    return ResultadoOperacion.ok(true);
  }

  async cambiarActivo(
    id: string,
    activo: boolean,
    actor: Usuario,
  ): Promise<ResultadoOperacion<true> | null> {
    if (!(await this.buscarUsuario(id))) return null;
    if (!activo && id === actor.id) {
      return ResultadoOperacion.fallo([
        'No podés darte de baja a vos misma/o.',
      ]);
    }
    await this.repo.cambiarActivo(id, activo);
    return ResultadoOperacion.ok(true);
  }

  async desbloquear(id: string): Promise<ResultadoOperacion<true> | null> {
    if (!(await this.buscarUsuario(id))) return null;
    await this.repo.desbloquear(id);
    return ResultadoOperacion.ok(true);
  }

  // El propio usuario cambia su clave: tiene que conocer la actual
  async cambiarClave(
    actor: Usuario,
    claveActual: string,
    claveNueva: string,
  ): Promise<ResultadoOperacion<true>> {
    if (!(await this.hasher.comparar(claveActual ?? '', actor.passwordHash))) {
      return ResultadoOperacion.fallo(['La clave actual no es correcta.']);
    }
    const errores = PoliticaClave.validar(claveNueva); // RN-34
    if (claveNueva === claveActual) {
      errores.push('La clave nueva tiene que ser distinta de la actual.');
    }
    if (errores.length) return ResultadoOperacion.fallo(errores);
    await this.repo.cambiarClave(
      actor.id,
      await this.hasher.hashear(claveNueva),
    );
    return ResultadoOperacion.ok(true);
  }

  // Cada usuario elige cómo quiere que la app lo salude. Vacío: el nombre.
  async cambiarComoLlamarte(
    actor: Usuario,
    entrada: unknown,
  ): Promise<ResultadoOperacion<string | null>> {
    const valor =
      (typeof entrada === 'string' ? entrada : '')
        .trim()
        .replace(/\s+/g, ' ') || null;
    if (valor && valor.length > MAX_COMO_LLAMARTE) {
      return ResultadoOperacion.fallo([
        `Puede tener hasta ${MAX_COMO_LLAMARTE} caracteres.`,
      ]);
    }
    await this.repo.cambiarComoLlamarte(actor.id, valor);
    return ResultadoOperacion.ok(valor);
  }

  // ---------------- Auxiliares

  private async buscarGrupo(id: string): Promise<GrupoVista | undefined> {
    return (await this.repo.listarGrupos()).find((g) => g.id === id);
  }

  private async buscarUsuario(id: string): Promise<boolean> {
    return this.repo.existeUsuario(id);
  }

  private async gruposInexistentes(ids: string[]): Promise<string[]> {
    if (!ids.length) return [];
    const existentes = new Set(
      (await this.repo.listarGrupos()).map((g) => g.id),
    );
    const faltan = ids.filter((g) => !existentes.has(g));
    return faltan.length
      ? [`No existen los grupos: ${faltan.join(', ')}.`]
      : [];
  }

  // Traduce códigos (TUR_CREAR) a ids, avisando los que no existen
  private async resolverPermisos(
    codigos: string[],
  ): Promise<ResultadoOperacion<string[]>> {
    const catalogo = await this.repo.listarPermisos();
    const porCodigo = new Map(catalogo.map((p) => [p.codigo, p.id]));
    const pedidos = [
      ...new Set((codigos ?? []).map((c) => c.trim().toUpperCase())),
    ];
    const faltan = pedidos.filter((c) => !porCodigo.has(c));
    if (faltan.length) {
      return ResultadoOperacion.fallo([
        `No existen los permisos: ${faltan.join(', ')}.`,
      ]);
    }
    return ResultadoOperacion.ok(pedidos.map((c) => porCodigo.get(c)!));
  }

  // RN-35: ¿el actor conserva USR_ASIGNAR_GRUPOS con este árbol de grupos?
  // Por defecto toma sus grupos y permisos directos actuales; se pueden pasar los nuevos.
  private conservaAcceso(
    arbol: Map<string, Grupo>,
    actor: Usuario,
    grupoIds: string[] = actor.grupos.map((g) => g.id),
    codigosDirectos: string[] = actor.permisosDirectos.map((p) => p.codigo),
  ): boolean {
    return (
      codigosDirectos.includes(PERMISO_ADMIN_USUARIOS) ||
      grupoIds.some((g) => arbol.get(g)?.tienePermiso(PERMISO_ADMIN_USUARIOS))
    );
  }

  private mensajeRn35(): string {
    return 'No podés quitarte a vos misma/o el permiso "Asignar grupos a un usuario": te quedarías sin acceso a la administración de usuarios.';
  }

  // RN-40: con el cambio ya simulado en el árbol, cada permiso propio tiene que tener
  // cubiertos los permisos que necesita (propios o heredados). Se revisa el grupo
  // editado y los que lo incluyen, que son los únicos a los que el cambio afecta.
  private dependenciasSinCubrir(
    arbol: Map<string, Grupo>,
    editado: Grupo,
    catalogo: PermisoVista[],
  ): string[] {
    const nombre = new Map(catalogo.map((p) => [p.codigo, p.nombre]));
    const n = (c: string) => `"${nombre.get(c) ?? c}"`;
    const afectados = [...arbol.values()].filter(
      (g) => g === editado || g.contiene(editado),
    );
    const errores: string[] = [];
    for (const grupo of afectados) {
      const propios = grupo.componentes
        .filter((c): c is Permiso => c instanceof Permiso)
        .map((p) => p.codigo);
      for (const { permiso, falta } of dependenciasFaltantes(propios, (c) =>
        grupo.tienePermiso(c),
      )) {
        // Si el que pierde algo es otro grupo (uno que incluye al editado),
        // se explica desde lo que se está tocando
        errores.push(
          grupo === editado
            ? `En el grupo "${grupo.nombre}", ${n(permiso)} necesita ${n(falta)}.`
            : `No se puede quitar ${n(falta)}: el grupo "${grupo.nombre}" lo necesita para ${n(permiso)}.`,
        );
      }
    }
    return errores;
  }
}
