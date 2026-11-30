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
import { AdministrarSeguridadService } from '../application/administrar-seguridad.service';
import { RecuperarClaveService } from '../application/recuperar-clave.service';
import { exigirExito } from '../../comun/respuestas-http';
import { Publico, UsuarioActual } from './decoradores';
import { Usuario } from '../domain/usuario';

interface LoginBody {
  email: string;
  clave: string;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly login: LoginUseCase,
    private readonly seguridad: AdministrarSeguridadService,
    private readonly recuperacion: RecuperarClaveService,
  ) {}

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
        profesionalId: usuario.profesionalId, // para dar turnos en su agenda
        permisos: usuario.obtenerCodigos(),
      },
    };
  }

  // POST /auth/cambiar-clave — cada usuario cambia su propia clave (RN-34)
  @Post('cambiar-clave')
  @HttpCode(HttpStatus.OK)
  async cambiarClave(
    @Body() body: { claveActual: string; claveNueva: string },
    @UsuarioActual() usuario: Usuario,
  ) {
    exigirExito(
      await this.seguridad.cambiarClave(
        usuario,
        body.claveActual,
        body.claveNueva,
      ),
      'El usuario',
    );
    return { ok: true };
  }

  // POST /auth/recuperar-clave { "email": "..." } — RN-36: manda el enlace por mail
  @Publico()
  @Post('recuperar-clave')
  @HttpCode(HttpStatus.OK)
  async recuperarClave(@Body() body: { email: string }) {
    const r = await this.recuperacion.solicitar(body.email);
    return { ok: true, mensaje: r.valor };
  }

  // POST /auth/restablecer-clave { "token": "...", "claveNueva": "..." } — RN-36
  @Publico()
  @Post('restablecer-clave')
  @HttpCode(HttpStatus.OK)
  async restablecerClave(@Body() body: { token: string; claveNueva: string }) {
    exigirExito(
      await this.recuperacion.restablecer(body.token, body.claveNueva),
      'El enlace',
    );
    return { ok: true };
  }
}
