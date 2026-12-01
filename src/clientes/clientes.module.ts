// src/clientes/clientes.module.ts
import { Module } from '@nestjs/common';
import { ClientesController } from './clientes.controller';
import { AdministrarClientesService } from './application/administrar-clientes.service';
import { PrismaClienteRepository } from './infrastructure/prisma-cliente.repository';
import { CLIENTE_REPOSITORY } from './domain/cliente-repository.port';

@Module({
  controllers: [ClientesController],
  providers: [
    AdministrarClientesService,
    { provide: CLIENTE_REPOSITORY, useClass: PrismaClienteRepository },
  ],
})
export class ClientesModule {}
