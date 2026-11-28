// src/seguridad/presentation/decoradores.ts
// Marcas que lee el GuardPermisos en cada endpoint.
import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import { Usuario } from '../domain/usuario';

export const CLAVE_PUBLICO = 'seguridad:publico';
export const CLAVE_PERMISO = 'seguridad:permiso';

// El endpoint no requiere sesión (ej: login, portal de clientes RF-05.1)
export const Publico = () => SetMetadata(CLAVE_PUBLICO, true);

// El endpoint exige que el usuario tenga este permiso (por grupo o directo)
export const RequierePermiso = (codigo: string) =>
  SetMetadata(CLAVE_PERMISO, codigo);

// Inyecta en el controller el usuario que hizo el pedido
export const UsuarioActual = createParamDecorator(
  (_dato: unknown, ctx: ExecutionContext): Usuario =>
    ctx.switchToHttp().getRequest<{ usuario: Usuario }>().usuario,
);
