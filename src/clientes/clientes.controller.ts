// src/clientes/clientes.controller.ts
// ABM de clientes: /clientes. Exige CLI_GESTIONAR (lo tiene Recepción y,
// por herencia, Profesional y Administrador).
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
import { RequierePermiso } from '../seguridad/presentation/decoradores';

type Body_ = Record<string, unknown>;

@Controller('clientes')
export class ClientesController {
  constructor(private readonly clientes: AdministrarClientesService) {}

  @RequierePermiso('CLI_GESTIONAR')
  @Get()
  async listar() {
    return { ok: true, clientes: await this.clientes.listar() };
  }

  @RequierePermiso('CLI_GESTIONAR')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async crear(@Body() body: Body_) {
    const { id } = exigirExito(await this.clientes.crear(body), 'La clienta');
    return { ok: true, id };
  }

  @RequierePermiso('CLI_GESTIONAR')
  @Put(':id')
  async modificar(@Param('id', ParseUUIDPipe) id: string, @Body() body: Body_) {
    exigirExito(await this.clientes.modificar(id, body), 'La clienta');
    return { ok: true };
  }

  @RequierePermiso('CLI_GESTIONAR')
  @Delete(':id')
  async eliminar(@Param('id', ParseUUIDPipe) id: string) {
    exigirExito(await this.clientes.eliminar(id), 'La clienta');
    return { ok: true };
  }
}
