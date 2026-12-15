import { z } from "zod";
import { route, pin, qty, str } from "./http.js";
import { requireThat } from "./core.js";
import { local } from "./config.js";
export interface ShippingProvider {
  rates(
    from: string,
    to: string,
    grams: number,
  ): Promise<{ courier: string; paise: number }[]>;
}
const shiprocket: ShippingProvider = {
  async rates(from, to, grams) {
    const token = process.env.SHIPROCKET_TOKEN;
    if (local && !token) return [{ courier: "Local pickup", paise: 0 }];
    requireThat(token, "SHIPPING_DISABLED", 503);
    const url = new URL(
      "https://apiv2.shiprocket.in/v1/external/courier/serviceability/",
    );
    url.search = new URLSearchParams({
      pickup_postcode: from,
      delivery_postcode: to,
      weight: String(grams / 1000),
      cod: "0",
    }).toString();
    const result = await fetch(url, {
      signal: AbortSignal.timeout(6000),
      headers: { Authorization: "Bearer " + token },
    });
    requireThat(result.ok, "SHIPPING_UNAVAILABLE", 503);
    const { data } = z
      .object({
        data: z.object({
          available_courier_companies: z.array(
            z.object({
              courier_name: str,
              rate: z.coerce.number().nonnegative(),
            }),
          ),
        }),
      })
      .parse(await result.json());
    return data.available_courier_companies.map((c) => ({
      courier: c.courier_name,
      paise: Math.round(c.rate * 100),
    }));
  },
};
route(
  "get",
  "/shipping/rates",
  "user",
  { from: pin, to: pin, grams: z.coerce.number().pipe(qty) },
  (q) => shiprocket.rates(q.from, q.to, q.grams),
);
