import { listingDetails } from "./portal.repository.js";
import { db, rules } from "./core.js";
export async function stockGuide(productId: string) {
  const { VariantproductRows, TierproductRows } =
    await listingDetails(productId);
  return {
    tiers: TierproductRows,
    availability: VariantproductRows.map((v) => ({
      variantId: v.id,
      available: Math.max(
        0,
        ...v.StockvariantRows.map((s) => s.physical - s.reserved - s.damaged),
      ),
    })),
  };
}
export async function consultationPolicy() {
  const { duration, zone } = await rules(db);
  return { duration, zone };
}
