import { api } from "./api";
export type Variant = {
  id: string;
  sku: string;
  size: string;
  colour: string;
  price: number;
  minimum: number;
};
export type Product = {
  MediaproductRows?: { position: number; id: string }[];
  id: string;
  slug: string;
  name: string;
  categoryId: string;
  attributes: Record<string, string>;
  moq: number;
  maximum: number;
  step: number;
  mix: boolean;
  inclusive: boolean;
  VariantproductRows: Variant[];
};
export type Category = { id: string; name: string; slug: string };
export type Line = {
  variantId: string;
  quantity: number;
  name: string;
  size: string;
  colour: string;
  price: number;
  slug: string;
};
export type Counts = Record<string, number>;
export const photoOrder = [
  "boxy-tee",
  "pique-polo",
  "heavy-hoodie",
  "crew-sweat",
  "relaxed-joggers",
  "cotton-tee",
];
export function asset(product: Product | undefined, flat = false) {
  const media = product?.MediaproductRows;
  if (media?.length)
    return (
      "/media/" +
      (media.find((m) => m.position === Number(flat)) ?? media[0]).id
    );
  const slug = product?.slug ?? "";
  const i = photoOrder.indexOf(slug);
  return i < 0
    ? "/label-sm.webp"
    : "/" + (flat ? "flat" : "look") + i + ".webp";
}
export const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n / 100);
export const categoryName = (c: Category) =>
  c.slug === "tees" ? "T-shirts" : c.name;
export const unit = (p: Product) =>
  Math.min(...p.VariantproductRows.map((v) => v.price));
export const cartLines = (products: Product[], counts: Counts) =>
  products.flatMap((p) =>
    p.VariantproductRows.filter((v) => counts[v.id] > 0).map((v) => ({
      ...v,
      variantId: v.id,
      quantity: counts[v.id],
      name: p.name,
      slug: p.slug,
    })),
  );
export function validate(p: Product, counts: Counts) {
  const selected = p.VariantproductRows.filter((v) => counts[v.id] > 0);
  if (!selected.length) return "Select your sizes and quantities.";
  if (selected.some((v) => counts[v.id] < v.minimum))
    return "Check the minimum per size.";
  const list = selected.map((v) => counts[v.id]);
  for (const n of p.mix ? [list.reduce((a, b) => a + b, 0)] : list) {
    if (n < p.moq)
      return (
        "Add " +
        (p.moq - n) +
        " more " +
        (p.moq - n === 1 ? "piece" : "pieces") +
        " to meet the minimum" +
        (p.mix ? "." : " per variant.")
      );
    if (n > p.maximum) return "Maximum " + p.maximum + " pieces.";
    if ((n - p.moq) % p.step)
      return "Order in increments of " + p.step + " after the minimum.";
  }
  return "";
}
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export async function loadAll<T>(path: string) {
  const all: T[] = [];
  for (let page = 1; page <= 1000; page++) {
    const chunk = await api<T[]>(path + "?limit=50&page=" + page);
    all.push(...chunk);
    if (chunk.length < 50) break;
  }
  return all;
}
