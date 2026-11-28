// src/seguridad/domain/puertos/envio-mail.port.ts
// El dominio no sabe cómo se manda el mail (SMTP, consola, otro proveedor).
export interface Mail {
  para: string;
  asunto: string;
  texto: string;
  html?: string;
}

export interface IEnvioMail {
  enviar(mail: Mail): Promise<void>;
}

export const ENVIO_MAIL = 'IEnvioMail';
