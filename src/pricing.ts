import type { Tier, Variant, Product } from "@prisma/client";
import { requireThat } from "./core.js";
export function taxes(
  gross: number,
  rate: number,
  inclusive: boolean,
  local: boolean,
) {
  const tax = Math.round((gross * rate) / (inclusive ? 10000 + rate : 10000));
  const base = inclusive ? gross - tax : gross;
  return {
    base,
    cgst: local ? Math.floor(tax / 2) : 0,
    sgst: local ? Math.ceil(tax / 2) : 0,
    igst: local ? 0 : tax,
    total: base + tax,
  };
}
/** Contract scope wins, then SKU specificity, then highest applicable threshold and latest start. */
export function price(
  v: Variant,
  p: Product,
  tiers: Tier[],
  quantity: number,
  aggregate: number,
  businessId: string,
  segment: string | null,
) {
  const n = p.mix ? aggregate : quantity;
  requireThat(
    n >= p.moq &&
      n <= p.maximum &&
      (n - p.moq) % p.step === 0 &&
      quantity >= v.minimum,
    "MOQ",
  );
  const rank = (t: Tier) =>
    (t.businessId ? 4 : t.segment ? 2 : 0) + (t.variantId ? 1 : 0);
  const tier = tiers
    .filter(
      (t) =>
        t.productId === p.id &&
        (!t.variantId || t.variantId === v.id) &&
        (!t.businessId || t.businessId === businessId) &&
        (!t.segment || t.segment === segment) &&
        t.minimum <= n,
    )
    .sort(
      (a, b) =>
        rank(b) - rank(a) ||
        b.minimum - a.minimum ||
        +b.start - +a.start ||
        a.id.localeCompare(b.id),
    )[0];
  return tier?.price ?? v.price;
}
