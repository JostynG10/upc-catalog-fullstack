import { Controller, NotFoundException, Post } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Public } from '../auth/decorators/public.decorator';
import { LoadService, LoadSummary } from './load.service';

/**
 * D14: la carga principal es por CLI (`npm run seed`). Este endpoint existe para quien prefiera
 * ejecutarla por HTTP, pero solo responde con ENABLE_LOAD_ENDPOINT=true. El enunciado pide que
 * no exija token para facilitar la instalación; por eso queda apagado por defecto.
 */
@Controller('load')
export class LoadController {
  constructor(
    private readonly loadService: LoadService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post()
  async run(): Promise<LoadSummary & { summary: string }> {
    if (!this.config.get<boolean>('ENABLE_LOAD_ENDPOINT')) {
      throw new NotFoundException(
        'El endpoint de carga está deshabilitado. Ejecute la carga con "npm run seed" o active ENABLE_LOAD_ENDPOINT=true',
      );
    }
    const result = await this.loadService.run();
    return { ...result, summary: LoadService.formatSummary(result) };
  }
}
