// src/seguridad/infrastructure/jwt-emisor-token.ts
// Adaptador del puerto IEmisorToken con JSON Web Token.
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DatosToken, IEmisorToken } from '../domain/puertos/emisor-token.port';

interface PayloadJwt {
  sub: string;
  email: string;
}

@Injectable()
export class JwtEmisorToken implements IEmisorToken {
  constructor(private readonly jwt: JwtService) {}

  emitir(datos: DatosToken): Promise<string> {
    const payload: PayloadJwt = { sub: datos.usuarioId, email: datos.email };
    return this.jwt.signAsync(payload);
  }

  async verificar(token: string): Promise<DatosToken | null> {
    try {
      const p = await this.jwt.verifyAsync<PayloadJwt>(token);
      return { usuarioId: p.sub, email: p.email };
    } catch {
      return null; // vencido, adulterado o mal formado
    }
  }
}
