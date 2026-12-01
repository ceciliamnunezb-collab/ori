// src/seguridad/presentation/auth.controller.ts
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Put,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { LoginUseCase } from '../application/login.use-case';
import { AdministrarSeguridadService } from '../application/administrar-seguridad.service';
import { RecuperarClaveService } from '../application/recuperar-clave.service';
import { exigirExito } from '../../comun/respuestas-http';
import { Publico, UsuarioActual } from './decoradores';
import { Usuario } from '../domain/usuario';
import {
  REGISTRO_SESIONES,
  type IRegistroSesiones,
} from '../domain/puertos/registro-sesiones.port';
import { Inject } from '@nestjs/common';

interface PedidoConOrigen {
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
  sesionId?: string;
}

const encabezado = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? null;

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
    @Inject(REGISTRO_SESIONES) private readonly sesiones: IRegistroSesiones,
  ) {}

  // POST /auth/login — RF-10.1
  @Publico()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async iniciarSesion(@Body() body: LoginBody, @Req() pedido: PedidoConOrigen) {
    const r = await this.login.ejecutar(
      { email: body.email, clave: body.clave },
      {
        ip:
          encabezado(pedido.headers['x-forwarded-for'])?.split(',')[0].trim() ??
          pedido.ip ??
          null,
        agente: encabezado(pedido.headers['user-agent']),
      },
    );
    if (!r.exito) {
      throw new UnauthorizedException({ ok: false, errores: r.errores });
    }
    return { ok: true, ...r.valor };
  }

  // POST /auth/salir — cierra la sesión: el token deja de servir y queda
  // registrado el cierre (auditoría)
  @Post('salir')
  @HttpCode(HttpStatus.OK)
  async salir(@Req() pedido: PedidoConOrigen) {
    if (pedido.sesionId) await this.sesiones.cerrar(pedido.sesionId);
    return { ok: true };
  }

  // GET /auth/yo — quién soy y qué puedo hacer (lo usará el frontend para armar el menú)
  @Get('yo')
  yo(@UsuarioActual() usuario: Usuario) {
    return {
      ok: true,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        comoLlamarte: usuario.comoLlamarte,
        nombreParaSaludar: usuario.nombreParaSaludar,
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

  // PUT /auth/como-llamarte { "comoLlamarte": "Debi" } — cada usuario elige
  // cómo quiere que la app lo salude; vacío vuelve a usar su nombre
  @Put('como-llamarte')
  async comoLlamarte(
    @Body() body: { comoLlamarte?: unknown },
    @UsuarioActual() usuario: Usuario,
  ) {
    const comoLlamarte = exigirExito(
      await this.seguridad.cambiarComoLlamarte(usuario, body?.comoLlamarte),
      'El usuario',
    );
    return { ok: true, comoLlamarte };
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
