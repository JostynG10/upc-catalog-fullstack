import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { AppConfigModule } from './config/app-config.module';
import { HealthModule } from './health/health.module';
import { LoadModule } from './load/load.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProductsModule } from './products/products.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    LoadModule,
    UsersModule,
    AuthModule,
    CategoriesModule,
    ProductsModule,
    HealthModule,
  ],
})
export class AppModule {}
