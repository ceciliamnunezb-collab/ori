// src/servicios/servicios.controller.ts
// ABM del catálogo de servicios del profesional del usuario: /servicios.
// Cada acción exige su permiso atómico: SRV_VER, SRV_CREAR, SRV_MODIFICAR y SRV_ELIMINAR.
import {
  BadRequestException,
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
import { AdministrarServiciosService } from './application/administrar-servicios.service';
import { exigirExito } from '../comun/respuestas-http';
import {
  RequierePermiso,
  UsuarioActual,
} from '../seguridad/presentation/decoradores';
import type { Usuario } from '../seguridad/domain/usuario';

type Body_ = Record<string, unknown>;

@Controller('servicios')
export class ServiciosController {
  constructor(private readonly servicios: AdministrarServiciosService) {}

  @RequierePermiso('SRV_VER')
  @Get()
  async listar(@UsuarioActual() usuario: Usuario) {
    const [servicios, categorias] = await Promise.all([
      this.servicios.listar(profesionalDe(usuario)),
      this.servicios.categorias(),
    ]);
    return { ok: true, servicios, categorias };
  }

  @RequierePermiso('SRV_CREAR')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async crear(@UsuarioActual() usuario: Usuario, @Body() body: Body_) {
    const { id } = exigirExito(
      await this.servicios.crear(profesionalDe(usuario), body),
      'El servicio',
    );
    return { ok: true, id };
  }

  @RequierePermiso('SRV_MODIFICAR')
  @Put(':id')
  async modificar(
    @UsuarioActual() usuario: Usuario,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: Body_,
  ) {
    exigirExito(
      await this.servicios.modificar(profesionalDe(usuario), id, body),
      'El servicio',
    );
    return { ok: true };
  }

  @RequierePermiso('SRV_ELIMINAR')
  @Delete(':id')
  async eliminar(
    @UsuarioActual() usuario: Usuario,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    exigirExito(
      await this.servicios.eliminar(profesionalDe(usuario), id),
      'El servicio',
    );
    return { ok: true };
  }
}

function profesionalDe(usuario: Usuario): string {
  if (!usuario.profesionalId) {
    throw new BadRequestException({
      ok: false,
      errores: ['Tu usuario no tiene una agenda de profesional asociada.'],
    });
  }
  return usuario.profesionalId;
}
