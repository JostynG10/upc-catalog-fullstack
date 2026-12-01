import { Module } from '@nestjs/common';
import { LoadService } from './load.service';

@Module({
  providers: [LoadService],
  exports: [LoadService],
})
export class LoadModule {}
