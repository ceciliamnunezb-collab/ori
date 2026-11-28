import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { Publico } from './seguridad/presentation/decoradores';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Publico() // chequeo de que la API está levantada
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
