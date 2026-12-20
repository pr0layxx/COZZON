import { db, type Tx } from "./core.js";
export const publicPhoto = (id: string) =>
  db.media.findUniqueOrThrow({
    where: { id, product: { status: "ACTIVE" } },
    select: { asset: { select: { key: true } } },
  });
export async function linkPhoto(
  t: Tx,
  productId: string,
  assetId: string,
  userId: string,
  position: number,
) {
  await t.asset.findUniqueOrThrow({
    where: { id: assetId, userId, mime: "image/webp" },
  });
  await t.product.findUniqueOrThrow({ where: { id: productId } });
  await t.media.deleteMany({ where: { productId, position } });
  return t.media.create({
    data: { productId, position, assetId },
    select: { id: true, position: true },
  });
}
type Window = { skip: number; take: number };
const newest = [{ createdAt: "desc" as const }, { id: "asc" as const }];
export const directory = {
  users: (window: Window) =>
    db.user.findMany({
      ...window,
      orderBy: newest,
      select: {
        id: true,
        name: true,
        email: true,
        staff: true,
        active: true,
        roleId: true,
      },
    }),
  roles: (window: Window) => db.role.findMany({ ...window, orderBy: newest }),
  businesses: (window: Window) =>
    db.business.findMany({
      ...window,
      orderBy: newest,
      select: { id: true, name: true, segment: true, approved: true },
    }),
  rfqs: (window: Window) => db.rfq.findMany({ ...window, orderBy: newest }),
  manufacturers: (window: Window) =>
    db.manufacturer.findMany({ ...window, orderBy: newest }),
  purchases: (window: Window) =>
    db.purchase.findMany({
      ...window,
      orderBy: newest,
      include: { PurchaseItempurchaseRows: true },
    }),
  products: (window: Window) =>
    db.product.findMany({
      ...window,
      orderBy: newest,
      include: {
        VariantproductRows: {
          select: {
            id: true,
            sku: true,
            size: true,
            colour: true,
            active: true,
            minimum: true,
            price: true,
          },
        },
      },
    }),
  customizations: (window: Window) =>
    db.customization.findMany({ ...window, orderBy: newest }),
};
export const saved = (userId: string, window: Window) =>
  db.interest.findMany({
    where: { userId, kind: "WISHLIST", product: { status: "ACTIVE" } },
    select: { productId: true },
    orderBy: newest,
    ...window,
  });
export const removeSaved = (userId: string, productId: string) =>
  db.interest.deleteMany({ where: { userId, productId, kind: "WISHLIST" } });
export async function listingDetails(productId: string) {
  const now = new Date();
  return db.product.findUniqueOrThrow({
    where: { id: productId, status: "ACTIVE" },
    select: {
      TierproductRows: {
        where: {
          segment: null,
          businessId: null,
          start: { lte: now },
          OR: [{ end: null }, { end: { gt: now } }],
        },
        orderBy: [{ minimum: "asc" }, { start: "desc" }],
        take: 100,
        select: { minimum: true, price: true, variantId: true },
      },
      VariantproductRows: {
        where: { active: true },
        select: {
          id: true,
          StockvariantRows: {
            select: { physical: true, reserved: true, damaged: true },
          },
        },
      },
    },
  });
}
