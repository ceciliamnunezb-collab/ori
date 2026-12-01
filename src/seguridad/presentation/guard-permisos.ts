// src/seguridad/presentation/guard-permisos.ts
// Se ejecuta antes de cada endpoint (registrado como guard global):
//  1. Si el endpoint es @Publico, deja pasar.
//  2. Exige un token válido      -> si no, 401 (no autenticado).
//  3. Relee el usuario de la base -> si está bloqueado o de baja, 401.
//  4. Si el endpoint pide un permiso y el usuario no lo tiene -> 403 (no autorizado).
// Los permisos se consultan en la base en cada pedido: si el administrador
// quita un permiso, el cambio aplica en el momento, sin esperar a que venza el token.
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CLAVE_PERMISO, CLAVE_PUBLICO } from './decoradores';
import type { IEmisorToken } from '../domain/puertos/emisor-token.port';
import { EMISOR_TOKEN } from '../domain/puertos/emisor-token.port';
import type { IUsuarioRepository } from '../domain/puertos/usuario-repository.port';
import { USUARIO_REPOSITORY } from '../domain/puertos/usuario-repository.port';
import { Usuario } from '../domain/usuario';
import {
  REGISTRO_SESIONES,
  type IRegistroSesiones,
} from '../domain/puertos/registro-sesiones.port';
import { ContextoPedido } from '../../comun/contexto-pedido';

interface PedidoHttp {
  headers: Record<string, string | undefined>;
  usuario?: Usuario;
  sesionId?: string;
}

@Injectable()
export class GuardPermisos implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(EMISOR_TOKEN) private readonly tokens: IEmisorToken,
    @Inject(USUARIO_REPOSITORY) private readonly usuarios: IUsuarioRepository,
    @Inject(REGISTRO_SESIONES) private readonly sesiones: IRegistroSesiones,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const objetivos = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(CLAVE_PUBLICO, objetivos)) {
      return true;
    }

    const pedido = ctx.switchToHttp().getRequest<PedidoHttp>();
    const [tipo, token] = (pedido.headers['authorization'] ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) {
      throw new UnauthorizedException({
        ok: false,
        errores: ['Tenés que iniciar sesión.'],
      });
    }

    const datos = await this.tokens.verificar(token);
    // Un token de una sesión cerrada (Salir) ya no sirve, aunque no haya vencido
    if (!datos || !(await this.sesiones.estaAbierta(datos.sesionId))) {
      throw new UnauthorizedException({
        ok: false,
        errores: ['La sesión venció o no es válida. Volvé a iniciar sesión.'],
      });
    }

    const usuario = await this.usuarios.buscarPorId(datos.usuarioId);
    if (!usuario || !usuario.puedeIngresar()) {
      throw new UnauthorizedException({
        ok: false,
        errores: ['El usuario no puede ingresar al sistema.'],
      });
    }
    pedido.usuario = usuario;
    pedido.sesionId = datos.sesionId;
    ContextoPedido.establecerUsuario(usuario.id); // para la auditoría

    const permiso = this.reflector.getAllAndOverride<string | undefined>(
      CLAVE_PERMISO,
      objetivos,
    );
    if (permiso && !usuario.tienePermiso(permiso)) {
      throw new ForbiddenException({
        ok: false,
        errores: [`No tenés permiso para esta acción (${permiso}).`],
      });
    }
    return true;
  }
}
