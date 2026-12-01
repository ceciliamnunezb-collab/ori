// src/prisma/prisma.service.ts
import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  constructor() {
    // Prisma 7 + adapter-pg: hay que pasar un Pool de pg ya armado,
    // no el connection string pelado (si no, la password llega vacía).
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      // Las conexiones trabajan en UTC, igual que la aplicación, sin importar
      // la zona horaria del servidor de PostgreSQL. Si no, las fechas que
      // pone la base (now() en los triggers de auditoría) se leen corridas
      // tantas horas como la diferencia con UTC (3 en Argentina).
      options: '-c TimeZone=UTC',
    });

    const adapter = new PrismaPg(pool);
    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }
}
