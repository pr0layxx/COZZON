import { spec } from "../dist/app.js";
import { writeFileSync } from "node:fs";
spec.paths["/webhooks/razorpay"] = {
  post: {
    summary: "Signed payment.captured webhook",
    parameters: ["x-razorpay-event-id", "x-razorpay-signature"].map((name) => ({
      name,
      in: "header",
      required: true,
      schema: { type: "string" },
    })),
    responses: {
      200: { description: "Applied or acknowledged" },
      401: { description: "Invalid signature" },
    },
  },
};
writeFileSync("docs/openapi.json", JSON.stringify(spec, null, 2) + "\n");
console.log(
  Object.values(spec.paths).reduce((n, p) => n + Object.keys(p).length, 0),
);
