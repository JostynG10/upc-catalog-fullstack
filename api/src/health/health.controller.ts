import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { toIsoUtcSeconds } from '../common/utils/date.util';
import { PrismaService } from '../prisma/prisma.service';

const DB_CHECK_TIMEOUT_MS = 2_000;

export interface HealthResponse {
  status: 'ok' | 'error';
  api: 'up';
  database: 'up' | 'down';
  timestamp: string;
}

/**
 * HU-E2: estado de la API y de la conexión a la base de datos. Público para que lo use
 * un healthcheck (docker compose, balanceador). 200 si todo está bien, 503 si la BD no responde.
 */
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async check(
    @Res({ passthrough: true }) res: Response,
  ): Promise<HealthResponse> {
    const databaseUp = await this.pingDatabase();
    res.status(databaseUp ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return {
      status: databaseUp ? 'ok' : 'error',
      api: 'up',
      database: databaseUp ? 'up' : 'down',
      timestamp: toIsoUtcSeconds(new Date()),
    };
  }

  /** SELECT 1 con tiempo límite, para que el healthcheck no se quede colgado. */
  private async pingDatabase(): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), DB_CHECK_TIMEOUT_MS);
    });
    const ping = this.prisma.$queryRaw`SELECT 1`.then(
      () => true,
      () => false,
    );
    try {
      return await Promise.race([ping, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}
