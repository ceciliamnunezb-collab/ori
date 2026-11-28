// src/seguridad/infrastructure/smtp-envio-mail.ts
// Adaptador real: manda el mail por SMTP (por ejemplo, Gmail con contraseña de aplicación).
import { Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import type { IEnvioMail, Mail } from '../domain/puertos/envio-mail.port';

export interface ConfigSmtp {
  host: string;
  puerto: number;
  usuario: string;
  clave: string;
  remitente: string; // ej: "Ori <ori.turnos.demo@gmail.com>"
}

export class SmtpEnvioMail implements IEnvioMail {
  private readonly transporte: Transporter;
  private readonly logger = new Logger('Mail');

  constructor(private readonly config: ConfigSmtp) {
    this.transporte = createTransport({
      host: config.host,
      port: config.puerto,
      secure: config.puerto === 465, // 465 = SSL directo; 587 = STARTTLS
      auth: { user: config.usuario, pass: config.clave },
    });
  }

  async enviar(mail: Mail): Promise<void> {
    await this.transporte.sendMail({
      from: this.config.remitente,
      to: mail.para,
      subject: mail.asunto,
      text: mail.texto,
      html: mail.html,
    });
    this.logger.log(`Mail enviado a ${mail.para}: ${mail.asunto}`);
  }
}
