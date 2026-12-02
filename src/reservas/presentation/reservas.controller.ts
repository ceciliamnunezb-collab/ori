// src/reservas/presentation/reservas.controller.ts
// Portal de reservas: endpoints PÚBLICOS (sin sesión).
//   GET  /publico/portal                         negocio, servicios activos y ventana
//   GET  /publico/disponibilidad?servicioIds=a,b  días con sus horarios libres
//   POST /publico/turnos                         la clienta pide el turno (nace PENDIENTE)
// No devuelven datos de otras clientas ni de los turnos: solo qué horarios
// quedan libres.
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { Publico } from '../../seguridad/presentation/decoradores';
import { exigirExito } from '../../comun/respuestas-http';
import { leerServicioIds } from '../domain/pedido';
import { PortalReservasService } from '../application/portal-reservas.service';
import { LimiteDePedidos } from '../domain/limite-pedidos';

interface PedidoHttp {
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
}

const origen = (p: PedidoHttp) => {
  const reenviado = p.headers['x-forwarded-for'];
  const primero = Array.isArray(reenviado) ? reenviado[0] : reenviado;
  return primero?.split(',')[0].trim() || p.ip || 'desconocido';
};

@Controller('publico')
export class ReservasController {
  private readonly limite = new LimiteDePedidos();

  constructor(private readonly portal: PortalReservasService) {}

  @Publico()
  @Get('portal')
  async datos() {
    return {
      ok: true,
      ...exigirExito(await this.portal.portal(), 'El portal'),
    };
  }

  @Publico()
  @Get('disponibilidad')
  async disponibilidad(
    @Query('servicioIds') servicioIds?: string,
    @Query('servicioId') servicioId?: string,
  ) {
    const dias = exigirExito(
      await this.portal.disponibilidad(
        leerServicioIds({ servicioIds, servicioId }),
      ),
      'El servicio',
    );
    return { ok: true, dias };
  }

  @Publico()
  @Post('turnos')
  @HttpCode(HttpStatus.CREATED)
  async pedir(
    @Body() body: Record<string, unknown>,
    @Req() pedido: PedidoHttp,
  ) {
    // Campo trampa: invisible para las personas; si viene lleno, es un robot.
    // Se responde como si nada, sin crear el turno.
    if (typeof body?.sitio === 'string' && body.sitio.trim() !== '') {
      return { ok: true, turno: null };
    }
    if (!this.limite.permitir(origen(pedido))) {
      throw new HttpException(
        {
          ok: false,
          errores: [
            'Recibimos muchos pedidos seguidos. Esperá unos minutos y probá de nuevo.',
          ],
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const turno = exigirExito(await this.portal.pedir(body ?? {}), 'El turno');
    return { ok: true, turno };
  }
}
