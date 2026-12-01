// src/negocio/negocio.controller.ts
//   GET /negocio — datos del negocio para el pie (cualquier usuario con sesión)
//   PUT /negocio — los carga el Administrador (AGE_CONFIGURAR)
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Put,
} from '@nestjs/common';
import { NegocioService } from './application/negocio.service';
import { exigirExito } from '../comun/respuestas-http';
import {
  RequierePermiso,
  UsuarioActual,
} from '../seguridad/presentation/decoradores';
import type { Usuario } from '../seguridad/domain/usuario';

@Controller('negocio')
export class NegocioController {
  constructor(private readonly negocio: NegocioService) {}

  @Get()
  async consultar(@UsuarioActual() usuario: Usuario) {
    // Un usuario sin agenda asociada no tiene negocio que mostrar
    if (!usuario.profesionalId) return { ok: true, negocio: null };
    const negocio = exigirExito(
      await this.negocio.consultar(usuario.profesionalId),
      'El negocio',
    );
    return { ok: true, negocio };
  }

  @RequierePermiso('AGE_CONFIGURAR')
  @Put()
  async guardar(
    @UsuarioActual() usuario: Usuario,
    @Body() body: Record<string, unknown>,
  ) {
    if (!usuario.profesionalId) {
      throw new BadRequestException({
        ok: false,
        errores: ['Tu usuario no tiene una agenda de profesional asociada.'],
      });
    }
    const datos = exigirExito(
      await this.negocio.guardar(usuario.profesionalId, body),
      'El negocio',
    );
    return { ok: true, negocio: datos };
  }
}
