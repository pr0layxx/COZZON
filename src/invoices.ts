import PDFDocument from "pdfkit";
import { DateTime } from "luxon";
import { z } from "zod";
import { atomic, db, rules, requireThat, type Tx } from "./core.js";
import { member } from "./auth.js";
import { route, id, page, bounds } from "./http.js";

export async function issueInvoice(t: Tx, orderId: string) {
  const order = await t.order.findUniqueOrThrow({
    where: { id: orderId, paymentState: "PAID" },
  });
  const existing = await t.invoice.findFirst({
    where: { orderId, kind: "SALE" },
  });
  if (existing) return existing;
  const now = DateTime.now().setZone((await rules(t)).zone);
  const year = String(now.year - (now.month < 4 ? 1 : 0));
  const seq = await t.sequence.upsert({
    where: { year },
    create: { year, value: 1 },
    update: { value: { increment: 1 } },
  });
  const seller = {
    name: process.env.INVOICE_SELLER_NAME || "Cozzno",
    address: process.env.INVOICE_SELLER_ADDRESS || "",
    gstin: process.env.INVOICE_SELLER_GSTIN || "",
  };
  const original = order.snapshot;
  requireThat(
    original && typeof original === "object" && !Array.isArray(original),
    "INVALID_INVOICE_SNAPSHOT",
  );
  return t.invoice.create({
    data: {
      orderId,
      kind: "SALE",
      number: year + "/" + seq.value,
      snapshot: { ...original, seller },
    },
  });
}
const paise = z.number().int().nonnegative();
const snapshotSchema = z.object({
  business: z.string(),
  gstin: z.string().nullable().optional(),
  shipping: paise,
  total: paise,
  address: z.object({
    street: z.string(),
    city: z.string(),
    pin: z.string(),
    state: z.string(),
  }),
  seller: z
    .object({ name: z.string(), address: z.string(), gstin: z.string() })
    .optional(),
  items: z.array(
    z.object({
      quantity: z.number().int().positive(),
      snapshot: z.object({
        name: z.string(),
        sku: z.string(),
        size: z.string(),
        colour: z.string(),
        hsn: z.string(),
        unit: paise,
        rate: paise,
        base: paise,
        cgst: paise,
        sgst: paise,
        igst: paise,
        total: paise,
        discount: paise.optional(),
      }),
    }),
  ),
});
const money = (n: number) =>
  (n / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
type InvoiceData = {
  number: string;
  orderId: string;
  createdAt: Date;
  snapshot: unknown;
};
export async function renderInvoice(invoice: InvoiceData): Promise<Buffer> {
  const s = snapshotSchema.parse(invoice.snapshot);
  const seller = s.seller ?? { name: "Cozzno", gstin: "", address: "" };
  const doc = new PDFDocument({
    size: "A4",
    margin: 42,
    info: { Title: "Invoice " + invoice.number, Author: seller.name },
  });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  const wine = "#480001",
    grey = "#65655f",
    width = 511;
  const line = () => {
    doc.moveTo(42, doc.y).lineTo(553, doc.y).strokeColor("#d9d9d3").stroke();
    doc.moveDown(0.6);
  };
  const tableHeader = () => {
    const y = doc.y;
    doc
      .rect(42, y, width, 22)
      .fill(wine)
      .fillColor("#ffffff")
      .font("Helvetica-Bold")
      .fontSize(9);
    for (const [text, x, w] of [
      ["ITEM / HSN", 49, 246],
      ["QTY", 303, 39],
      ["TAXABLE", 350, 64],
      ["GST", 420, 60],
      ["TOTAL", 486, 60],
    ] as const)
      doc.text(text, x, y + 7, {
        width: w,
        align: x === 49 ? "left" : "right",
      });
    doc.y = y + 30;
  };
  doc
    .fillColor(wine)
    .font("Helvetica-Bold")
    .fontSize(28)
    .text(seller.name, 42, 42, { width });
  doc
    .fillColor("#030301")
    .font("Helvetica")
    .fontSize(18)
    .text("Purchase invoice");
  doc
    .fontSize(10)
    .moveDown(0.4)
    .text(
      "Invoice " +
        invoice.number +
        "     |     " +
        invoice.createdAt.toISOString().slice(0, 10) +
        "     |     PAID",
      { width },
    );
  doc
    .fillColor(grey)
    .fontSize(9)
    .text("Order reference: " + invoice.orderId, { width });
  doc
    .moveDown()
    .fillColor("#030301")
    .font("Helvetica-Bold")
    .fontSize(11)
    .text("Supplier");
  doc.font("Helvetica").fontSize(10).text(seller.name);
  if (seller.address) doc.text(seller.address, { width });
  if (seller.gstin) doc.text("GSTIN: " + seller.gstin);
  if (!seller.address || !seller.gstin)
    doc
      .fillColor(grey)
      .text("Supplier registration details pending configuration.")
      .fillColor("#030301");
  doc.moveDown().font("Helvetica-Bold").fontSize(11).text("Bill to / ship to");
  doc
    .font("Helvetica")
    .fontSize(10)
    .text(s.business, { width })
    .text(
      [
        s.address.street,
        s.address.city,
        s.address.pin,
        "State code " + s.address.state,
      ].join(", "),
      { width },
    );
  if (s.gstin) doc.text("GSTIN: " + s.gstin);
  doc.moveDown();
  tableHeader();
  for (const item of s.items) {
    const i = item.snapshot;
    const description =
      i.name +
      " - " +
      i.colour +
      " / " +
      i.size +
      "\nSKU " +
      i.sku +
      " | HSN " +
      i.hsn +
      " | INR " +
      money(i.unit) +
      "/pc";
    doc.font("Helvetica").fontSize(9);
    const height = Math.max(
      34,
      doc.heightOfString(description, { width: 246 }) + 12,
    );
    if (doc.y + height > 750) {
      doc.addPage();
      tableHeader();
    }
    const y = doc.y;
    doc.fillColor("#030301").text(description, 49, y, { width: 246 });
    for (const [text, x, w] of [
      [String(item.quantity), 303, 39],
      [money(i.base), 350, 64],
      [money(i.cgst + i.sgst + i.igst), 420, 60],
      [money(i.total), 486, 60],
    ] as const)
      doc.text(text, x, y, { width: w, align: "right" });
    doc.y = y + height;
    line();
  }
  if (doc.y + 164 > 755) doc.addPage();
  const sum = (key: "base" | "cgst" | "sgst" | "igst" | "discount") =>
    s.items.reduce((total, i) => total + (i.snapshot[key] ?? 0), 0);
  const totals = [
    ["Taxable subtotal", sum("base")],
    ["Discount included", sum("discount")],
    ["CGST", sum("cgst")],
    ["SGST", sum("sgst")],
    ["IGST", sum("igst")],
    ["Shipping", s.shipping],
  ] as const;
  for (const [label, n] of totals) {
    const y = doc.y;
    doc.fillColor(grey).fontSize(10).text(label, 300, y, { width: 154 });
    doc
      .fillColor("#030301")
      .text("INR " + money(n), 454, y, { width: 99, align: "right" });
    doc.y = y + 17;
  }
  const y = doc.y;
  doc
    .rect(300, y, 253, 32)
    .fill(wine)
    .fillColor("#ffffff")
    .font("Helvetica-Bold")
    .fontSize(12)
    .text("Total paid", 308, y + 10, { width: 100 })
    .text("INR " + money(s.total), 410, y + 10, { width: 135, align: "right" });
  doc.y = y + 43;
  doc
    .fillColor(grey)
    .font("Helvetica")
    .fontSize(9)
    .text(
      "Amounts reflect the original confirmed payment. Subsequent refunds and credit notes are separate records.",
      42,
      doc.y,
      { width },
    );
  doc.end();
  return done;
}
route("post", "/invoices/download", "user", { orderId: id }, async (q, u) => {
  const invoice = await atomic(async (t) => {
    const order = await t.order.findUniqueOrThrow({
      where: { id: q.orderId, paymentState: "PAID" },
    });
    await member(t, u, order.businessId);
    return issueInvoice(t, order.id);
  });
  const pdf = await renderInvoice(invoice);
  return {
    filename: "cozzno-invoice-" + invoice.number.replaceAll("/", "-") + ".pdf",
    base64: pdf.toString("base64"),
  };
});
route("get", "/invoices", "user", { businessId: id, ...page }, async (q, u) => {
  await member(db, u, q.businessId);
  return db.invoice.findMany({
    where: { order: { businessId: q.businessId } },
    ...bounds(q),
    orderBy: { createdAt: "desc" },
  });
});
