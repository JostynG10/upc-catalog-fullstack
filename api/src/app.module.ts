import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { AppConfigModule } from './config/app-config.module';
import { LoadModule } from './load/load.module';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [AppConfigModule, PrismaModule, LoadModule, UsersModule, AuthModule],
})
export class AppModule {}
