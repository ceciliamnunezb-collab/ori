import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ContextoPedido } from './comun/contexto-pedido';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Contexto por pedido (quién opera), antes de guards y controladores
  app.use(ContextoPedido.middleware);
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
