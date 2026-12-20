import { db, rules } from "./core.js";
import { bounds, page, id, route } from "./http.js";
import { directory, saved, removeSaved } from "./portal.repository.js";
import { consultationPolicy, stockGuide } from "./portal.service.js";
import { atomic } from "./core.js";
import { linkPhoto } from "./portal.repository.js";
import { z } from "zod";
route(
  "post",
  "/admin/products/photo",
  "catalog",
  { productId: id, assetId: id, position: z.int().min(0).max(1) },
  (q, u) => atomic((t) => linkPhoto(t, q.productId, q.assetId, u, q.position)),
);
const grants = {
  users: "*",
  roles: "*",
  businesses: "customers",
  rfqs: "sales",
  manufacturers: "procurement",
  purchases: "procurement",
  products: "catalog",
  customizations: "production",
} satisfies Record<keyof typeof directory, string>;
for (const key of Object.keys(directory) as (keyof typeof directory)[])
  route("get", "/admin/" + key, grants[key], page, async (q) =>
    directory[key](bounds(q)),
  );
route("get", "/admin/policy", "settings", {}, () => rules(db));
route("get", "/products/availability", "public", { productId: id }, (q) =>
  stockGuide(q.productId),
);
route("get", "/consultation-policy", "public", {}, consultationPolicy);
route("get", "/wishlist", "user", page, (q, u) => saved(u, bounds(q)));
route("post", "/wishlist/remove", "user", { productId: id }, (q, u) =>
  removeSaved(u, q.productId),
);
