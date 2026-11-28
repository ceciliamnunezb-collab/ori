// src/seguridad/infrastructure/consola-envio-mail.ts
// Adaptador de desarrollo: si no hay SMTP configurado, el mail se muestra en la
// consola de la API en lugar de enviarse. Permite probar el flujo completo sin cuenta de correo.
import { Logger } from '@nestjs/common';
import type { IEnvioMail, Mail } from '../domain/puertos/envio-mail.port';

export class ConsolaEnvioMail implements IEnvioMail {
  private readonly logger = new Logger('Mail (consola)');

  enviar(mail: Mail): Promise<void> {
    this.logger.warn(
      `SMTP sin configurar: el mail NO se envió. Contenido:\n` +
        `  Para: ${mail.para}\n  Asunto: ${mail.asunto}\n\n${mail.texto}\n`,
    );
    return Promise.resolve();
  }
}
