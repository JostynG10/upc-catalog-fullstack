import { readFile } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { parseProductosCsv } from './csv-parser';
import { LoadPlan, planLoad } from './load-planner';

/** Raíz del proyecto api/ (funciona desde src/load y desde dist/load). */
const API_ROOT = join(__dirname, '..', '..');

const BCRYPT_ROUNDS = 10;

/** Usuarios semilla (HU-01 #6). La contraseña se guarda con hash bcrypt (D2). */
const SEED_USERS: { username: string; password: string; role: Role }[] = [
  { username: 'admin@prueba.local', password: 'Admin123!', role: Role.admin },
  {
    username: 'manager@prueba.local',
    password: 'Manager123!',
    role: Role.manager,
  },
];

export interface LoadRejection {
  lineNumber: number;
  sourceId: string | null;
  status: 'rejected' | 'duplicate';
  reason: string;
}

export interface LoadSummary {
  categories: number;
  subcategories: number;
  products: number;
  rejected: number;
  duplicates: number;
  sourceRows: number;
  users: number;
  rejections: LoadRejection[];
}

/**
 * Carga inicial del CSV (HU-01). Idempotente: categorías y subcategorías se insertan solo si
 * no existen; un producto se crea solo la PRIMERA vez que se carga su línea del CSV (B-01),
 * así que la recarga no pisa ni duplica productos editados ni revive los borrados.
 * raw_productos se actualiza por número de línea. Todo ocurre en una transacción.
 */
@Injectable()
export class LoadService {
  private readonly logger = new Logger(LoadService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async run(): Promise<LoadSummary> {
    const csvPath = this.resolveCsvPath();
    this.logger.log(`Leyendo ${csvPath}`);
    const sourceRows = parseProductosCsv(await readFile(csvPath));
    const plan = planLoad(sourceRows);

    await this.prisma.$transaction(
      async (tx) => {
        await this.persistCatalog(tx, plan);
        await this.persistRawRows(tx, plan);
        await this.seedUsers(tx);
      },
      { timeout: 60_000 },
    );

    return this.summarize(plan);
  }

  /** Línea de resumen con el formato acordado (criterio HU-01 #4). */
  static formatSummary(summary: LoadSummary): string {
    return (
      `Carga finalizada: categorías=${summary.categories}, subcategorías=${summary.subcategories}, ` +
      `productos=${summary.products}, rechazados=${summary.rejected}, duplicados=${summary.duplicates}, ` +
      `filas_origen=${summary.sourceRows}`
    );
  }

  private resolveCsvPath(): string {
    const configured = this.config.getOrThrow<string>('CSV_PATH');
    return isAbsolute(configured) ? configured : resolve(API_ROOT, configured);
  }

  private async persistCatalog(
    tx: Prisma.TransactionClient,
    plan: LoadPlan,
  ): Promise<void> {
    for (const code of plan.categories) {
      await tx.category.upsert({
        where: { code },
        create: { code },
        update: {},
      });
    }
    for (const [code, categoryCode] of plan.subcategories) {
      await tx.subcategory.upsert({
        where: { code },
        create: { code, categoryCode },
        update: {},
      });
    }
  }

  private async persistRawRows(
    tx: Prisma.TransactionClient,
    plan: LoadPlan,
  ): Promise<void> {
    // B-01: la identidad estable de una fila del CSV es su línea, no su UPC (que es editable).
    // Si la línea ya se cargó en una ejecución anterior, NO se vuelve a crear el producto:
    // se respetan los UPC editados y los productos borrados desde la API (productId = null).
    const previouslyLoaded = new Map(
      (
        await tx.rawProducto.findMany({
          where: { loadStatus: 'loaded' },
          select: { lineNumber: true, productId: true },
        })
      ).map((raw) => [raw.lineNumber, raw.productId]),
    );

    for (const row of plan.rows) {
      let productId: number | null = null;
      if (row.product && previouslyLoaded.has(row.lineNumber)) {
        productId = previouslyLoaded.get(row.lineNumber) ?? null;
      } else if (row.product) {
        // La categoría no se guarda en el producto: se deriva de su subcategoría.
        const product = row.product;
        const saved = await tx.product.upsert({
          where: { upcCode: product.upcCode },
          create: {
            upcCode: product.upcCode,
            upcDescription: product.upcDescription,
            subcategoryCode: product.subcategoryCode,
            dateAdded: product.dateAdded,
            updatedDate: product.updatedDate,
            addedBy: product.addedBy,
            modifiedBy: product.modifiedBy,
            sourceId: product.sourceId,
          },
          update: {},
          select: { id: true },
        });
        productId = saved.id;
      }

      const [
        sourceId,
        upcDescription,
        upcCode,
        categoryCode,
        subCategoryCode,
        dateAdded,
        updatedDate,
        addedBy,
        modifiedBy,
      ] = row.fields;
      const data = {
        rawLine: row.rawLine,
        sourceId: sourceId ?? null,
        upcDescription: upcDescription ?? null,
        upcCode: upcCode ?? null,
        categoryCode: categoryCode ?? null,
        subCategoryCode: subCategoryCode ?? null,
        dateAdded: dateAdded ?? null,
        updatedDate: updatedDate ?? null,
        addedBy: addedBy ?? null,
        modifiedBy: modifiedBy ?? null,
        loadStatus: row.status,
        rejectReason: row.reason,
        productId,
      };
      await tx.rawProducto.upsert({
        where: { lineNumber: row.lineNumber },
        create: { lineNumber: row.lineNumber, ...data },
        update: data,
      });
    }
  }

  /** Crea los usuarios si no existen. No restablece contraseñas que soporte ya cambió. */
  private async seedUsers(tx: Prisma.TransactionClient): Promise<void> {
    for (const user of SEED_USERS) {
      const exists = await tx.user.findUnique({
        where: { username: user.username },
        select: { id: true },
      });
      if (exists) continue;
      await tx.user.create({
        data: {
          username: user.username,
          role: user.role,
          passwordHash: await bcrypt.hash(user.password, BCRYPT_ROUNDS),
        },
      });
    }
  }

  private summarize(plan: LoadPlan): LoadSummary {
    const rejections: LoadRejection[] = plan.rows
      .filter((row) => row.status !== 'loaded')
      .map((row) => ({
        lineNumber: row.lineNumber,
        sourceId: row.fields[0] ?? null,
        status: row.status as 'rejected' | 'duplicate',
        reason: row.reason ?? '',
      }));

    return {
      categories: plan.categories.length,
      subcategories: plan.subcategories.size,
      products: plan.rows.filter((row) => row.status === 'loaded').length,
      rejected: plan.rows.filter((row) => row.status === 'rejected').length,
      duplicates: plan.rows.filter((row) => row.status === 'duplicate').length,
      sourceRows: plan.rows.length,
      users: SEED_USERS.length,
      rejections,
    };
  }
}
