// src/seguridad/infrastructure/jwt-emisor-token.ts
// Adaptador del puerto IEmisorToken con JSON Web Token.
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  DatosToken,
  IEmisorToken,
  TokenEmitido,
} from '../domain/puertos/emisor-token.port';

interface PayloadJwt {
  sub: string;
  email: string;
  sid: string; // id de la sesión (auditoría)
  exp?: number;
}

@Injectable()
export class JwtEmisorToken implements IEmisorToken {
  constructor(private readonly jwt: JwtService) {}

  async emitir(datos: DatosToken): Promise<TokenEmitido> {
    const payload: PayloadJwt = {
      sub: datos.usuarioId,
      email: datos.email,
      sid: datos.sesionId,
    };
    const token = await this.jwt.signAsync(payload);
    const { exp } = this.jwt.decode<PayloadJwt>(token);
    return { token, expira: new Date((exp ?? 0) * 1000) };
  }

  async verificar(token: string): Promise<DatosToken | null> {
    try {
      const p = await this.jwt.verifyAsync<PayloadJwt>(token);
      if (!p.sid) return null; // token anterior a la auditoría de sesiones
      return { usuarioId: p.sub, email: p.email, sesionId: p.sid };
    } catch {
      return null; // vencido, adulterado o mal formado
    }
  }
}
