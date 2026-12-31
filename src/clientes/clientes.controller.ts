// src/clientes/clientes.controller.ts
// ABM de clientes: /clientes. Cada acción exige su permiso atómico:
// CLI_VER (lista), CLI_VER_FICHA (historial), CLI_CREAR, CLI_MODIFICAR y CLI_ELIMINAR.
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
import { AdministrarClientesService } from './application/administrar-clientes.service';
import { exigirExito } from '../comun/respuestas-http';
import {
  RequierePermiso,
  UsuarioActual,
} from '../seguridad/presentation/decoradores';
import type { Usuario } from '../seguridad/domain/usuario';

type Body_ = Record<string, unknown>;

@Controller('clientes')
export class ClientesController {
  constructor(private readonly clientes: AdministrarClientesService) {}

  @RequierePermiso('CLI_VER')
  @Get()
  async listar() {
    return { ok: true, clientes: await this.clientes.listar() };
  }

  // GET /clientes/:id/historial — ficha: sus turnos y qué se le hizo.
  // Los importes cobrados se muestran solo a quien puede consultar cobros.
  @RequierePermiso('CLI_VER_FICHA')
  @Get(':id/historial')
  async historial(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioActual() usuario: Usuario,
  ) {
    const visitas = exigirExito(
      await this.clientes.historial(id),
      'La clienta',
    );
    const veCobros = usuario.tienePermiso('COB_CONSULTAR');
    return {
      ok: true,
      visitas: veCobros
        ? visitas
        : visitas.map((v) => ({
            ...v,
            cobro: v.cobro
              ? { importe: null, medioPago: v.cobro.medioPago }
              : null,
          })),
    };
  }

  @RequierePermiso('CLI_CREAR')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async crear(@Body() body: Body_) {
    const { id } = exigirExito(await this.clientes.crear(body), 'La clienta');
    return { ok: true, id };
  }

  @RequierePermiso('CLI_MODIFICAR')
  @Put(':id')
  async modificar(@Param('id', ParseUUIDPipe) id: string, @Body() body: Body_) {
    exigirExito(await this.clientes.modificar(id, body), 'La clienta');
    return { ok: true };
  }

  @RequierePermiso('CLI_ELIMINAR')
  @Delete(':id')
  async eliminar(@Param('id', ParseUUIDPipe) id: string) {
    exigirExito(await this.clientes.eliminar(id), 'La clienta');
    return { ok: true };
  }
}
