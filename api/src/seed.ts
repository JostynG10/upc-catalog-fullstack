/**
 * CLI de carga inicial (HU-01, D14): `npm run seed`.
 * Levanta un contexto de Nest sin servidor HTTP y ejecuta LoadService.
 */
import { Logger, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppConfigModule } from './config/app-config.module';
import { LoadModule } from './load/load.module';
import { LoadService } from './load/load.service';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [AppConfigModule, PrismaModule, LoadModule],
})
class SeedModule {}

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(SeedModule, {
    logger: ['error', 'warn', 'log'],
  });
  const logger = new Logger('Seed');
  try {
    const summary = await app.get(LoadService).run();

    logger.log(`Filas no cargadas al catálogo (${summary.rejections.length}):`);
    for (const r of summary.rejections) {
      logger.log(
        `  línea ${r.lineNumber} (Id ${r.sourceId}) [${r.status}] ${r.reason}`,
      );
    }
    logger.log(`Usuarios semilla verificados: ${summary.users}`);
    // Línea de resumen en stdout, en texto plano (criterio HU-01 #4).
    console.log(LoadService.formatSummary(summary));
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  new Logger('Seed').error(
    error instanceof Error ? error.message : String(error),
  );
  process.exit(1);
});
