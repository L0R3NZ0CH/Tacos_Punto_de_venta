import type { CategoryCreateInput, CategoryUpdateInput, ProductCreateInput, ProductUpdateInput } from "@tacoos/shared";
import { generateId } from "@tacoos/shared";
import { schema, type TacoDb } from "@tacoos/db";
import { and, asc, eq, isNull } from "drizzle-orm";
import { AppError, notFound } from "../../lib/errors.js";

export async function listCategories(db: TacoDb, branchId: string, options: { includeInactive?: boolean } = {}) {
  const conditions = [eq(schema.categories.branchId, branchId), isNull(schema.categories.deletedAt)];
  if (!options.includeInactive) conditions.push(eq(schema.categories.active, true));

  return db
    .select()
    .from(schema.categories)
    .where(and(...conditions))
    .orderBy(asc(schema.categories.sortOrder));
}

export async function createCategory(db: TacoDb, branchId: string, input: CategoryCreateInput) {
  const id = generateId();
  await db.insert(schema.categories).values({ id, branchId, ...input });
  return getCategory(db, id);
}

export async function updateCategory(db: TacoDb, categoryId: string, input: CategoryUpdateInput) {
  await getCategory(db, categoryId);
  await db.update(schema.categories).set(input).where(eq(schema.categories.id, categoryId));
  return getCategory(db, categoryId);
}

async function getCategory(db: TacoDb, categoryId: string) {
  const rows = await db.select().from(schema.categories).where(eq(schema.categories.id, categoryId)).limit(1);
  const category = rows[0];
  if (!category) throw notFound("categoría");
  return category;
}

export async function listProducts(db: TacoDb, branchId: string, options: { includeInactive?: boolean } = {}) {
  const categories = await db.select({ id: schema.categories.id }).from(schema.categories).where(eq(schema.categories.branchId, branchId));
  const categoryIds = new Set(categories.map((c) => c.id));

  const rows = await db.select().from(schema.products).where(isNull(schema.products.deletedAt));
  return rows.filter((p) => categoryIds.has(p.categoryId) && (options.includeInactive || p.active));
}

export async function createProduct(db: TacoDb, input: ProductCreateInput) {
  const category = await db.select().from(schema.categories).where(eq(schema.categories.id, input.categoryId)).limit(1);
  if (category.length === 0) throw notFound("categoría");

  const id = generateId();
  await db.insert(schema.products).values({ id, ...input });
  return getProduct(db, id);
}

export async function updateProduct(db: TacoDb, productId: string, userId: string, input: ProductUpdateInput) {
  const product = await getProduct(db, productId);

  if (input.priceCents !== undefined && input.priceCents !== product.priceCents) {
    if (!input.priceChangeReason) {
      throw new AppError(400, "VALIDATION_ERROR", "Indica el motivo del cambio de precio.");
    }
    await db.insert(schema.priceHistory).values({
      id: generateId(),
      productId,
      oldPriceCents: product.priceCents,
      newPriceCents: input.priceCents,
      userId,
      reason: input.priceChangeReason,
    });
  }

  const { priceChangeReason: _priceChangeReason, ...updateFields } = input;
  await db.update(schema.products).set(updateFields).where(eq(schema.products.id, productId));
  return getProduct(db, productId);
}

async function getProduct(db: TacoDb, productId: string) {
  const rows = await db.select().from(schema.products).where(eq(schema.products.id, productId)).limit(1);
  const product = rows[0];
  if (!product) throw notFound("producto");
  return product;
}
