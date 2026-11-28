// src/seguridad/presentation/auth.controller.ts
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { LoginUseCase } from '../application/login.use-case';
import { Publico, UsuarioActual } from './decoradores';
import { Usuario } from '../domain/usuario';

interface LoginBody {
  email: string;
  clave: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly login: LoginUseCase) {}

  // POST /auth/login — RF-10.1
  @Publico()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async iniciarSesion(@Body() body: LoginBody) {
    const r = await this.login.ejecutar({
      email: body.email,
      clave: body.clave,
    });
    if (!r.exito) {
      throw new UnauthorizedException({ ok: false, errores: r.errores });
    }
    return { ok: true, ...r.valor };
  }

  // GET /auth/yo — quién soy y qué puedo hacer (lo usará el frontend para armar el menú)
  @Get('yo')
  yo(@UsuarioActual() usuario: Usuario) {
    return {
      ok: true,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        permisos: usuario.obtenerCodigos(),
      },
    };
  }
}
