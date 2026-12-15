import { it, expect } from "vitest";
import { taxes } from "../../src/pricing.js";
it.each([
  [100, 500, false, true, 105],
  [105, 500, true, true, 105],
  [10000, 1800, false, false, 11800],
  [1, 5000, false, false, 2],
  [1, 0, true, true, 1],
])("conserves rounding %i %i", (gross, rate, inclusive, local, total) => {
  const v = taxes(gross, rate, inclusive, local);
  expect(v.total).toBe(total);
  expect(v.cgst + v.sgst + v.igst + v.base).toBe(total);
  expect(local ? v.igst : v.cgst + v.sgst).toBe(0);
});
