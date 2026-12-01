// src/seguridad/presentation/seguridad.controller.ts
// ABM de seguridad. Todo cuelga de /seguridad y exige SEG_GRUPOS o SEG_USUARIOS.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { AdministrarSeguridadService } from '../application/administrar-seguridad.service';
import { RecuperarClaveService } from '../application/recuperar-clave.service';
import { RequierePermiso, UsuarioActual } from './decoradores';
import { Usuario } from '../domain/usuario';
import { exigirExito } from '../../comun/respuestas-http';
import { ResultadoOperacion } from '../../turnos/application/resultado-operacion';

interface GrupoBody {
  nombre: string;
  descripcion?: string;
}

interface UsuarioBody {
  nombre: string;
  email: string;
  clave: string;
  grupoIds?: string[];
}

@Controller('seguridad')
export class SeguridadController {
  constructor(
    private readonly seguridad: AdministrarSeguridadService,
    private readonly recuperar: RecuperarClaveService,
  ) {}

  // ---------------- Permisos (catálogo, solo lectura)

  @RequierePermiso('SEG_GRUPOS')
  @Get('permisos')
  async permisos() {
    return { ok: true, permisos: await this.seguridad.listarPermisos() };
  }

  // ---------------- Grupos

  @RequierePermiso('SEG_GRUPOS')
  @Get('grupos')
  async grupos() {
    return { ok: true, grupos: await this.seguridad.listarGrupos() };
  }

  @RequierePermiso('SEG_GRUPOS')
  @Post('grupos')
  @HttpCode(HttpStatus.CREATED)
  async crearGrupo(@Body() body: GrupoBody) {
    const { id } = exigirExito(
      await this.seguridad.crearGrupo(body.nombre, body.descripcion),
      'El grupo',
    );
    return { ok: true, id };
  }

  @RequierePermiso('SEG_GRUPOS')
  @Put('grupos/:id')
  async modificarGrupo(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: GrupoBody,
  ) {
    exigirExito(
      await this.seguridad.modificarGrupo(id, body.nombre, body.descripcion),
      'El grupo',
    );
    return { ok: true };
  }

  @RequierePermiso('SEG_GRUPOS')
  @Delete('grupos/:id')
  async eliminarGrupo(@Param('id', ParseUUIDPipe) id: string) {
    exigirExito(await this.seguridad.eliminarGrupo(id), 'El grupo');
    return { ok: true };
  }

  // { "permisos": ["TUR_CREAR", "TUR_CONFIRMAR"] } — reemplaza los permisos propios del grupo
  @RequierePermiso('SEG_GRUPOS')
  @Put('grupos/:id/permisos')
  async permisosDeGrupo(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { permisos: string[] },
    @UsuarioActual() actor: Usuario,
  ) {
    exigirExito(
      await this.seguridad.asignarPermisosAGrupo(
        id,
        body.permisos ?? [],
        actor,
      ),
      'El grupo',
    );
    return { ok: true };
  }

  // { "subgrupos": ["<id de grupo>"] } — reemplaza los grupos que contiene (RN-33)
  @RequierePermiso('SEG_GRUPOS')
  @Put('grupos/:id/subgrupos')
  async subgrupos(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { subgrupos: string[] },
    @UsuarioActual() actor: Usuario,
  ) {
    exigirExito(
      await this.seguridad.asignarSubgrupos(id, body.subgrupos ?? [], actor),
      'El grupo',
    );
    return { ok: true };
  }

  // ---------------- Usuarios

  @RequierePermiso('SEG_USUARIOS')
  @Get('usuarios')
  async usuarios() {
    return { ok: true, usuarios: await this.seguridad.listarUsuarios() };
  }

  @RequierePermiso('SEG_USUARIOS')
  @Post('usuarios')
  @HttpCode(HttpStatus.CREATED)
  async crearUsuario(
    @Body() body: UsuarioBody,
    @UsuarioActual() actor: Usuario,
  ) {
    const { id } = exigirExito(
      await this.seguridad.crearUsuario(body, actor),
      'El usuario',
    );
    return { ok: true, id };
  }

  // { "nombre": "...", "email": "..." } — modificar usuario
  @RequierePermiso('SEG_USUARIOS')
  @Put('usuarios/:id')
  async modificarUsuario(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { nombre: string; email: string },
  ) {
    exigirExito(await this.seguridad.modificarUsuario(id, body), 'El usuario');
    return { ok: true };
  }

  // Resetear clave: el usuario recibe por mail el enlace para elegir una
  // nueva (mismo circuito que "Olvidé mi clave", RN-36). Quien administra
  // nunca ve ni define la clave de otra persona.
  @RequierePermiso('SEG_USUARIOS')
  @Post('usuarios/:id/resetear-clave')
  @HttpCode(HttpStatus.OK)
  async resetearClave(@Param('id', ParseUUIDPipe) id: string) {
    const usuario = await this.seguridad.obtenerUsuario(id);
    if (usuario?.activo) await this.recuperar.solicitar(usuario.email);
    exigirExito(
      !usuario
        ? null
        : usuario.activo
          ? ResultadoOperacion.ok(true)
          : ResultadoOperacion.fallo([
              'El usuario está dado de baja: dalo de alta antes de resetear la clave.',
            ]),
      'El usuario',
    );
    return {
      ok: true,
      mensaje: `Le enviamos a ${usuario!.email} un enlace para elegir una clave nueva.`,
    };
  }

  // { "grupoIds": ["<id de grupo>"] } — reemplaza los grupos del usuario
  @RequierePermiso('SEG_USUARIOS')
  @Put('usuarios/:id/grupos')
  async gruposDeUsuario(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { grupoIds: string[] },
    @UsuarioActual() actor: Usuario,
  ) {
    exigirExito(
      await this.seguridad.asignarGruposAUsuario(
        id,
        body.grupoIds ?? [],
        actor,
      ),
      'El usuario',
    );
    return { ok: true };
  }

  // { "permisos": ["COB_CONSULTAR"] } — reemplaza los permisos asignados en forma directa
  @RequierePermiso('SEG_USUARIOS')
  @Put('usuarios/:id/permisos')
  async permisosDeUsuario(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { permisos: string[] },
    @UsuarioActual() actor: Usuario,
  ) {
    exigirExito(
      await this.seguridad.asignarPermisosAUsuario(
        id,
        body.permisos ?? [],
        actor,
      ),
      'El usuario',
    );
    return { ok: true };
  }

  @RequierePermiso('SEG_USUARIOS')
  @Post('usuarios/:id/desbloquear')
  @HttpCode(HttpStatus.OK)
  async desbloquear(@Param('id', ParseUUIDPipe) id: string) {
    exigirExito(await this.seguridad.desbloquear(id), 'El usuario');
    return { ok: true };
  }

  @RequierePermiso('SEG_USUARIOS')
  @Post('usuarios/:id/baja')
  @HttpCode(HttpStatus.OK)
  async baja(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioActual() actor: Usuario,
  ) {
    exigirExito(
      await this.seguridad.cambiarActivo(id, false, actor),
      'El usuario',
    );
    return { ok: true };
  }

  @RequierePermiso('SEG_USUARIOS')
  @Post('usuarios/:id/alta')
  @HttpCode(HttpStatus.OK)
  async alta(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioActual() actor: Usuario,
  ) {
    exigirExito(
      await this.seguridad.cambiarActivo(id, true, actor),
      'El usuario',
    );
    return { ok: true };
  }
}
