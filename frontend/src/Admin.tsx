import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Boxes,
  CalendarDays,
  ChartColumn,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Copy,
  Factory,
  Headphones,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Shirt,
  X,
} from "lucide-react";
import { api, ApiError, type Me } from "./api";
import "./admin.css";

type Profile = Pick<Me, "id" | "staff" | "name" | "role">;
type RecordData = Record<string, unknown>;
type Defaults = Record<string, string>;
type Lookup =
  | "warehouse"
  | "category"
  | "variant"
  | "product"
  | "business"
  | "manufacturer"
  | "role"
  | "user"
  | "staff";
type Choice = { id: string; label: string };
type Options = Record<Lookup, Choice[]>;
type Field = {
  key: string;
  label: string;
  kind?:
    | "id"
    | "number"
    | "date"
    | "money"
    | "percent"
    | "toggle"
    | "minutes"
    | "rule"
    | "choice";
  optional?: boolean;
  initial?: string;
  source?: Lookup;
  values?: string[];
  min?: number;
  max?: number;
  pattern?: string;
  hint?: string;
};
type Tool = {
  title: string;
  permission: string;
  fields: Field[];
  repeat?: { key: string; label: string; fields: Field[] };
  help?: string;
  confirm?: boolean;
};
const ref = (
  key: string,
  label: string,
  source?: Lookup,
  optional = false,
): Field => ({ key, label, source, optional, kind: "id" });
const text = (
  key: string,
  label: string,
  optional = false,
  pattern?: string,
  hint?: string,
): Field => ({ key, label, optional, pattern, hint });
const amount = (
  key: string,
  label: string,
  min = 0.01,
  max = 1000000,
): Field => ({ key, label: label + " (₹)", kind: "money", min, max });
const int = (
  key: string,
  label: string,
  min = 1,
  max = 10000,
  initial?: string,
): Field => ({ key, label, kind: "number", min, max, initial });
const toggle = (key: string, label: string, checked = false): Field => ({
  key,
  label,
  kind: "toggle",
  initial: checked ? "true" : "false",
});
const dateInput = (key: string, label: string, optional = false): Field => ({
  key,
  label,
  kind: "date",
  optional,
});
const choice = (
  key: string,
  label: string,
  values: string[],
  initial?: string,
): Field => ({ key, label, kind: "choice", values, initial });
const stages = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "PROPOSED",
  "FOLLOW_UP",
  "WON",
  "LOST",
];
const permissions = [
  "customers",
  "sales",
  "schedule",
  "catalog",
  "pricing",
  "inventory",
  "procurement",
  "purchasing",
  "shipping",
  "support",
  "finance",
  "analytics",
  "production",
  "monitoring",
  "settings",
];
const warehouse = ref("warehouseId", "Warehouse", "warehouse");
const product = ref("productId", "Product", "product");
const variant = ref("variantId", "Variant", "variant");
const business = ref("businessId", "Business", "business");
const agent = ref("agentId", "Staff member", "staff");
const quantity = int("quantity", "Units");
const cost = amount("cost", "Unit cost");
const price = amount("price", "Unit price");
const start = dateInput("start", "Starts");
const end = dateInput("end", "Ends");
const claim = ref("claimId", "Claim ID");
const appointment = ref("appointmentId", "Consultation ID");
const slug = text(
  "slug",
  "Web address slug",
  false,
  "[a-z0-9\\-]{1,150}",
  "Lowercase letters, digits and hyphens",
);
const hsn = text("hsn", "HSN code", false, "[0-9]{4,8}", "4–8 digits");
const tools: Record<string, Tool> = {
  orders: {
    title: "Create manual order",
    permission: "sales",
    fields: [
      business,
      ref("addressId", "Shipping address ID"),
      warehouse,
      ref("leadId", "Lead ID", undefined, true),
      text("coupon", "Coupon", true),
    ],
    repeat: { key: "lines", label: "Order line", fields: [variant, quantity] },
    help: "Places a pending order and reserves inventory. Contract prices and tax are calculated on the server.",
    confirm: true,
  },
  shipments: {
    title: "Record dispatch",
    permission: "shipping",
    fields: [
      ref("orderId", "Order ID"),
      ref("itemId", "Order item ID"),
      quantity,
      text("carrier", "Courier"),
      text("awb", "Air waybill number"),
      int("grams", "Weight (g)"),
      int("length", "Length (cm)"),
      int("width", "Width (cm)"),
      int("height", "Height (cm)"),
    ],
    help: "Use a confirmed, paid or no-charge order. Record one item per shipment using the carrier’s issued waybill.",
    confirm: true,
  },
  delivery: {
    title: "Confirm delivery",
    permission: "shipping",
    fields: [
      ref("shipmentId", "Shipment ID"),
      text("reference", "Delivery reference"),
    ],
    confirm: true,
  },
  invoices: {
    title: "Issue sale record",
    permission: "finance",
    fields: [ref("orderId", "Paid order ID")],
    help: "Creates a numbered snapshot for accounting review. Statutory invoice checks are pending.",
    confirm: true,
  },
  claims: {
    title: "Review claim",
    permission: "support",
    fields: [claim, choice("approve", "Decision", ["APPROVE", "REJECT"])],
    confirm: true,
  },
  refunds: {
    title: "Refund claim",
    permission: "finance",
    fields: [claim],
    confirm: true,
    help: "Requests the calculated refund for all approved units in this claim. Check the original payment first. If the result is uncertain, reconcile it before taking further action.",
  },
  replacements: {
    title: "Send replacement",
    permission: "support",
    fields: [claim, warehouse],
    confirm: true,
    help: "Allocates replacement stock at no charge. This closes the approved claim.",
  },
  activities: {
    title: "Log activity",
    permission: "sales",
    fields: [
      ref("leadId", "Lead ID"),
      choice("stage", "Stage", stages),
      text("note", "Call notes"),
      { ...agent, optional: true },
      dateInput("followUp", "Follow-up", true),
    ],
  },
  appointments: {
    title: "Close consultation",
    permission: "sales",
    fields: [
      appointment,
      choice("status", "Outcome", ["COMPLETED", "NO_SHOW", "CANCELLED"]),
      text("notes", "Consultation notes"),
    ],
    confirm: true,
  },
  "appointments/reassign": {
    title: "Reassign booking",
    permission: "schedule",
    fields: [appointment, agent],
    help: "The new executive must be available at the same time.",
  },
  schedules: {
    title: "Add working hours",
    permission: "schedule",
    fields: [
      agent,
      choice("weekday", "Weekly on", [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ]),
      { key: "startMinute", label: "Shift starts", kind: "minutes" },
      { key: "endMinute", label: "Shift ends", kind: "minutes" },
    ],
    help: "Times use your configured business time zone. Use your own staff ID or another active team member’s ID.",
  },
  leave: {
    title: "Record leave",
    permission: "schedule",
    fields: [agent, start, end],
    help: "Reassign bookings within this period before adding leave.",
  },
  quotes: {
    title: "Send quotation",
    permission: "sales",
    fields: [
      ref("rfqId", "Request ID"),
      dateInput("expires", "Expires"),
      text("terms", "Commercial terms"),
    ],
    repeat: {
      key: "lines",
      label: "Quotation line",
      fields: [variant, quantity, price],
    },
    help: "A new version replaces the previous open offer.",
    confirm: true,
  },
  categories: {
    title: "Add category",
    permission: "catalog",
    fields: [
      text("name", "Category name"),
      slug,
      ref("parentId", "Parent category", "category", true),
    ],
  },
  products: {
    title: "Create product",
    permission: "catalog",
    fields: [
      text("name", "Product name"),
      slug,
      ref("categoryId", "Category", "category"),
      hsn,
      text("fabric", "Fabric", true),
      text("gsm", "GSM", true),
      text("fit", "Fit", true),
      int("moq", "Minimum order"),
      int("maximum", "Maximum order", 1, 10000, "10000"),
      int("step", "Order increment", 1, 10000, "1"),
      toggle("mix", "Combine variants for MOQ", true),
      toggle("inclusive", "Prices include tax"),
    ],
    repeat: {
      key: "variants",
      label: "Variant",
      fields: [
        text("sku", "SKU"),
        text("size", "Size"),
        text("colour", "Colour"),
        price,
        cost,
        int("minimum", "Variant minimum", 1, 10000, "1"),
      ],
    },
    help: "Saved as a draft. Keep the product and variant IDs for setup, then activate the product when the stock and tax rules are ready.",
  },
  "products/status": {
    title: "Change availability",
    permission: "catalog",
    fields: [
      product,
      choice("status", "Visibility", ["DRAFT", "ACTIVE", "ARCHIVED"]),
    ],
    confirm: true,
  },
  tiers: {
    title: "Add price tier",
    permission: "pricing",
    fields: [
      product,
      { ...variant, optional: true },
      { ...business, optional: true },
      text("segment", "Business segment", true),
      int("minimum", "From quantity"),
      price,
      start,
      { ...end, optional: true },
    ],
  },
  coupons: {
    title: "Create coupon",
    permission: "pricing",
    fields: [
      text("code", "Coupon code"),
      amount("minimum", "Minimum spend"),
      int("remaining", "Redemptions"),
      choice("percent", "Discount type", [
        "Fixed amount (₹)",
        "Percentage (%)",
      ]),
      {
        key: "discount",
        label: "Discount value",
        kind: "money",
        min: 0.01,
        max: 1000000,
      },
      start,
      end,
      { ...business, optional: true },
    ],
    help: "Enter the discount in rupees or percentage points, depending on the selected type.",
  },
  tax: {
    title: "Set GST rate",
    permission: "finance",
    fields: [
      hsn,
      { key: "rate", label: "GST (%)", kind: "percent", min: 0, max: 100 },
      start,
    ],
    confirm: true,
  },
  warehouses: {
    title: "Add warehouse",
    permission: "inventory",
    fields: [
      text("name", "Warehouse name"),
      text("state", "State code", false, "[0-9]{2}", "Two digits"),
      text("pin", "PIN code", false, "[1-9][0-9]{5}", "Six digits"),
    ],
  },
  stock: {
    title: "Adjust stock",
    permission: "inventory",
    fields: [
      warehouse,
      variant,
      int("delta", "Units to add or remove", -1000000, 1000000),
      text("reason", "Reason"),
    ],
    help: "Use a negative number to remove units. This is a change to stock, not a new balance.",
    confirm: true,
  },
  transfers: {
    title: "Transfer units",
    permission: "inventory",
    fields: [
      ref("from", "From warehouse", "warehouse"),
      ref("to", "To warehouse", "warehouse"),
      variant,
      quantity,
    ],
    confirm: true,
  },
  manufacturers: {
    title: "Add manufacturer",
    permission: "procurement",
    fields: [
      text("name", "Manufacturer name"),
      text("contact", "Contact details"),
    ],
  },
  purchases: {
    title: "Create purchase",
    permission: "procurement",
    fields: [
      warehouse,
      ref("manufacturerId", "Manufacturer", "manufacturer"),
      dateInput("expected", "Expected delivery"),
    ],
    repeat: {
      key: "lines",
      label: "Purchase line",
      fields: [variant, quantity, cost],
    },
  },
  "purchases/approve": {
    title: "Approve purchase",
    permission: "purchasing",
    fields: [ref("purchaseId", "Purchase ID")],
    confirm: true,
  },
  receipts: {
    title: "Receive stock",
    permission: "inventory",
    fields: [
      ref("itemId", "Purchase item ID"),
      int("accepted", "Accepted", 0),
      int("rejected", "Rejected", 0, 10000, "0"),
    ],
    confirm: true,
  },
  "customization/status": {
    title: "Update production",
    permission: "production",
    fields: [
      ref("customizationId", "Customisation ID"),
      choice("status", "Stage", ["IN_PRODUCTION", "COMPLETE"]),
    ],
  },
  "customization/terms": {
    title: "Set customisation terms",
    permission: "settings",
    fields: [
      choice("kind", "Service", [
        "NECK_LABEL",
        "HANG_TAG",
        "PRINT",
        "EMBROIDERY",
        "PACKAGING",
      ]),
      int("minimum", "Minimum units"),
      amount("setup", "Setup", 0, 100000),
      amount("unit", "Per unit", 0, 1000),
      int("days", "Lead time (days)"),
      toggle("enabled", "Enable service"),
    ],
    confirm: true,
  },
  business: {
    title: "Review business",
    permission: "customers",
    fields: [
      business,
      choice("approved", "Account status", ["APPROVE", "SUSPEND ORDERING"]),
      text("segment", "Segment", true),
    ],
    confirm: true,
  },
  users: {
    title: "Update staff access",
    permission: "*",
    fields: [
      ref("userId", "User", "user"),
      choice("active", "Account status", ["ACTIVE", "DEACTIVATE"]),
      ref("roleId", "Staff role", "role", true),
    ],
    help: "Assigning a role makes this user a staff member. Leave blank to keep the existing role. This change ends all their sessions.",
    confirm: true,
  },
  roles: {
    title: "Create role",
    permission: "*",
    fields: [
      text("name", "Role name"),
      { key: "permissions", label: "Permissions", kind: "rule" },
    ],
  },
  policy: {
    title: "Replace business policy",
    permission: "settings",
    fields: [
      int("duration", "Consultation minutes", 5, 120),
      int("buffer", "Buffer minutes", 0, 60),
      text(
        "zone",
        "Business time zone",
        false,
        undefined,
        "For example, Asia/Kolkata",
      ),
      int("holdMinutes", "Reservation minutes", 5, 120),
      int("claimDays", "Claim window (days)", 1, 90),
      amount("shipping", "Flat shipping", 0, 1000),
      choice("approval", "Account approval", ["MANUAL", "AUTOMATIC"]),
    ],
    confirm: true,
    help: "Enter all rules. Saving replaces the full policy, including booking times, shipping and business approval.",
  },
};

const words = (s: string) =>
  s
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (v) => v.toUpperCase());
const money = (n: unknown) =>
  new Intl.NumberFormat("en-IN", { currency: "INR", style: "currency" }).format(
    Number(n ?? 0) / 100,
  );
const timestamp = (value: unknown) =>
  value
    ? new Date(String(value)).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Unable to reach the server. Please try again.";
const records = (data: unknown): RecordData[] =>
  Array.isArray(data) ? data : [];
const obj = (value: unknown): RecordData =>
  value && typeof value === "object" ? (value as RecordData) : {};
const names = (list: RecordData[]) =>
  list.map((x) => ({ id: String(x.id), label: String(x.name) }));
const getVariants = (products: RecordData[]) =>
  products.flatMap((p) =>
    records(p.VariantproductRows).map((v) => ({
      id: String(v.id),
      label: [p.name, v.sku, v.colour, v.size].join(" · "),
    })),
  );

function useRemote<T>(path: string, nonce = 0) {
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>(
    { key: "" },
  );
  const key = path + "@" + nonce;
  useEffect(() => {
    if (!path) return;
    let current = true;
    api<T>(path)
      .then((data) => {
        if (current) setState({ key, data });
      })
      .catch((e: unknown) => {
        if (current) setState({ key, error: message(e) });
      });
    return () => {
      current = false;
    };
  }, [path, key]);
  return state.key === key ? state : { key };
}
function Reference({
  value,
  label = "Reference",
}: {
  value: unknown;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  if (!value) return <>—</>;
  const id = String(value);
  return (
    <button
      type="button"
      className="op-id"
      title={id}
      aria-label={"Copy " + label + " " + id}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(id);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          window.prompt("Copy " + label, id);
        }
      }}
    >
      {copied ? "Copied" : id.slice(0, 8)}
      {copied ? <Check size={13} /> : <Copy size={13} />}
    </button>
  );
}
function Entry({
  field,
  prefix = "",
  defaults,
  lookups,
}: {
  field: Field;
  prefix?: string;
  defaults: Defaults;
  lookups: Options;
}) {
  const { key, label, kind, source } = field;
  const name = prefix + key;
  const current = defaults[name] ?? field.initial;
  const [chosen, setChosen] = useState(current ?? "");
  const [manual, setManual] = useState(false);
  if (kind === "rule")
    return (
      <fieldset className="op-wide">
        <legend>{label}</legend>
        <div className="op-rules">
          {permissions.map((p) => (
            <label className="op-check" key={p}>
              <input name={name} type="checkbox" value={p} />
              {words(p)}
            </label>
          ))}
        </div>
      </fieldset>
    );
  if (kind === "toggle")
    return (
      <label className="op-check">
        <input
          type="checkbox"
          name={name}
          defaultChecked={current === "true"}
        />
        {label}
      </label>
    );
  const choices = source ? lookups[source] : [];
  const required = !field.optional;
  const decimal = kind === "money" || kind === "percent";
  const type =
    kind === "date"
      ? "datetime-local"
      : kind === "minutes"
        ? "time"
        : decimal || kind === "number"
          ? "number"
          : "text";
  return (
    <label>
      <span>
        {label}
        {!required && <small>Optional</small>}
      </span>
      {source && choices.length && !manual ? (
        <select
          name={name}
          aria-label={label}
          required={required}
          value={chosen}
          onChange={(e) => {
            if (e.target.value === "manual") {
              setManual(true);
              setChosen("");
              return;
            }
            setChosen(e.target.value);
          }}
        >
          <option value="">Select…</option>
          {chosen && !choices.some((c) => c.id === chosen) && (
            <option value={chosen}>{chosen}</option>
          )}
          {choices.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
          <option value="manual">Enter another ID…</option>
        </select>
      ) : kind === "choice" ? (
        <select
          name={name}
          aria-label={label}
          required={required}
          defaultValue={current ?? ""}
        >
          <option value="">Select…</option>
          {field.values?.map((item) => (
            <option key={item} value={item}>
              {words(item)}
            </option>
          ))}
        </select>
      ) : (
        <input
          name={name}
          aria-label={label}
          defaultValue={manual ? "" : current}
          onChange={source ? (e) => setChosen(e.target.value) : undefined}
          type={type}
          required={required}
          maxLength={kind === "id" ? 36 : 180}
          pattern={
            kind === "id"
              ? "[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}"
              : field.pattern
          }
          placeholder={
            source
              ? "Choose or enter ID"
              : kind === "id"
                ? "Paste ID"
                : field.hint
          }
          min={field.min}
          max={field.max}
          step={decimal ? "0.01" : undefined}
        />
      )}
      {source && (manual || choices.length === 0) && (
        <small>Enter the full ID</small>
      )}
    </label>
  );
}
function readFields(fields: Field[], data: FormData, prefix = "") {
  const output: RecordData = {};
  for (const f of fields) {
    const key = f.key,
      name = prefix + key;
    const val = String(data.get(name) ?? "").trim();
    if (f.kind === "toggle") {
      output[key] = data.has(name);
      continue;
    }
    if (f.kind === "rule") {
      const selected = data.getAll(name);
      if (!selected.length) throw Error("Choose at least one permission.");
      output[key] = selected;
      continue;
    }
    if (!val) {
      if (f.optional) continue;
      throw Error("Complete the " + f.label + " field.");
    }
    switch (f.kind) {
      case "percent":
      case "money":
        output[key] = Math.round(Number(val) * 100);
        break;
      case "number":
        output[key] = Number(val);
        break;
      case "minutes":
        output[key] = Number(val.slice(0, 2)) * 60 + Number(val.slice(3));
        break;
      case "date":
        output[key] = new Date(val).toISOString();
        break;
      case "choice":
        if (key === "weekday") output[key] = (f.values?.indexOf(val) ?? -1) + 1;
        else if (
          ["approve", "approved", "active", "approval", "percent"].includes(key)
        )
          output[key] = [
            "APPROVE",
            "ACTIVE",
            "MANUAL",
            "Percentage (%)",
          ].includes(val);
        else output[key] = val;
        break;
      default:
        output[key] = val;
    }
  }
  return output;
}
function makeBody(
  action: string,
  form: FormData,
  items: number[],
  requestKey: string,
): RecordData {
  const { fields, repeat } = tools[action];
  const body = readFields(fields, form);
  if (repeat) {
    const lines = items.map((i) => readFields(repeat.fields, form, i + "."));
    if (
      lines.some((l) => l.sku) &&
      new Set(lines.map((l) => String(l.sku).toLowerCase())).size !==
        lines.length
    )
      throw Error("Use a unique SKU for each variant.");
    if (
      action === "orders" &&
      new Set(lines.map((l) => l.variantId)).size !== lines.length
    )
      throw Error("Combine repeated variants in a single line.");
    body[repeat.key] = lines;
  }
  if (body.start && body.end && body.start >= body.end)
    throw Error("End must be after start.");
  if (body.from && body.from === body.to)
    throw Error("Choose two different warehouses.");
  if (body.percent && Number(body.discount) >= 10000)
    throw Error("Percentage must be below 100.");
  if (
    action === "receipts" &&
    Number(body.accepted) + Number(body.rejected) === 0
  )
    throw Error("Enter received quantities.");
  if (
    action === "schedules" &&
    Number(body.endMinute) <= Number(body.startMinute)
  )
    throw Error("Shift end must be after start.");
  if (action === "stock" && !body.delta)
    throw Error("Enter a non-zero stock change.");
  if (action === "orders") body.requestKey = requestKey;
  if (action === "products") {
    if (Number(body.moq) > Number(body.maximum))
      throw Error("Minimum cannot exceed maximum.");
    const { fabric, gsm, fit, ...rest } = body;
    return { ...rest, attributes: { fabric, gsm, fit } };
  }
  if (action === "shipments") {
    const { length, width, height, ...rest } = body;
    return { ...rest, dimensions: [length, width, height] };
  }
  if (action === "customization/terms") {
    const { kind, ...terms } = body;
    return { kind, terms };
  }
  return body;
}

type Open = (action: string, defaults?: Defaults) => void;
type ActionProps = {
  action: string;
  defaults: Defaults;
  close: () => void;
  open: Open;
  can: (key: string) => boolean;
  changed: () => void;
};
function Saved({
  data,
  action,
  open,
  can,
}: {
  data: RecordData;
  action: string;
  open: Open;
  can: (key: string) => boolean;
}) {
  const id = String(data.orderId ?? data.id ?? "");
  const lines = records(data.PurchaseItempurchaseRows);
  const variants = records(data.VariantproductRows);
  return (
    <section className="op-saved" role="status">
      <CheckCircle2 size={34} />
      <h3>Saved</h3>
      {Boolean(data.status) && <p>{words(String(data.status))}</p>}
      {id && (
        <div>
          Reference <Reference value={id} />
          <pre>{id}</pre>
        </div>
      )}
      {data.total != null && (
        <p>
          Order total <b>{money(data.total)}</b>
        </p>
      )}
      {data.amount != null && (
        <p>
          Amount <b>{money(data.amount)}</b>
        </p>
      )}
      {data.number != null && (
        <p>
          Record <b>{String(data.number)}</b>
        </p>
      )}
      {data.expires != null && <p>Expires {timestamp(data.expires)}</p>}
      {variants.map((v) => (
        <p key={String(v.id)}>
          {String(v.sku)} <Reference value={v.id} label="variant ID" />
        </p>
      ))}
      {lines.map((v) => (
        <p key={String(v.id)}>
          Purchase line · {String(v.quantity)} units{" "}
          <Reference value={v.id} label="purchase line ID" />
          {action === "purchases/approve" && can("inventory") && (
            <button
              className="op-link"
              onClick={() => open("receipts", { itemId: String(v.id) })}
            >
              Receive stock
            </button>
          )}
        </p>
      ))}
      <div className="op-actions">
        {action === "purchases" && can("purchasing") && (
          <button onClick={() => open("purchases/approve", { purchaseId: id })}>
            Approve purchase
          </button>
        )}
        {action === "products" && can("catalog") && (
          <button onClick={() => open("products/status", { productId: id })}>
            Change availability
          </button>
        )}
        {action === "manufacturers" && can("procurement") && (
          <button onClick={() => open("purchases", { manufacturerId: id })}>
            Create purchase
          </button>
        )}
        {action === "roles" && can("*") && (
          <button onClick={() => open("users", { roleId: id })}>
            Assign role
          </button>
        )}
      </div>
    </section>
  );
}
function ActionDialog({
  action,
  defaults,
  open,
  can,
  close,
  changed,
}: ActionProps) {
  const tool = tools[action];
  const dialog = useRef<HTMLDialogElement>(null);
  const requestKey = useRef(crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [unresolved, setUnresolved] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<RecordData>();
  const [items, setItems] = useState([0]);
  const [review, setReview] = useState<RecordData>();
  const next = useRef(1);
  const needs = (s: Lookup) =>
    [...tool.fields, ...(tool.repeat?.fields ?? [])].some(
      (f) => f.source === s,
    );
  const facilities = useRemote<RecordData[]>(
    needs("warehouse") ? "/warehouses?limit=50" : "",
  );
  const products = useRemote<RecordData[]>(
    needs("product") || needs("variant")
      ? can("catalog") && action !== "orders"
        ? "/admin/products?limit=50"
        : "/products?limit=50"
      : "",
  );
  const categories = useRemote<RecordData[]>(
    needs("category") ? "/categories?limit=50" : "",
  );
  const roles = useRemote<RecordData[]>(
    needs("role") && can("*") ? "/admin/roles?limit=50" : "",
  );
  const businesses = useRemote<RecordData[]>(
    needs("business") && can("customers") ? "/admin/businesses?limit=50" : "",
  );
  const manufacturers = useRemote<RecordData[]>(
    needs("manufacturer") && can("procurement")
      ? "/admin/manufacturers?limit=50"
      : "",
  );
  const users = useRemote<RecordData[]>(
    (needs("staff") || needs("user")) && can("*")
      ? "/admin/users?limit=50"
      : "",
  );
  const accounts: RecordData[] = (users.data ?? []).map((u) => ({
    ...u,
    name: show(u.name) + " · " + show(u.email),
  }));
  const lookups: Options = {
    category: names(categories.data ?? []),
    product: names(products.data ?? []),
    warehouse: names(facilities.data ?? []),
    variant: getVariants(products.data ?? []),
    business: names(businesses.data ?? []),
    manufacturer: names(manufacturers.data ?? []),
    role: names(roles.data ?? []),
    user: names(accounts),
    staff: names(accounts.filter((u) => u.staff && u.active)),
  };
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  const save = async (body: RecordData) => {
    setBusy(true);
    setError("");
    try {
      const result = await api<RecordData>("/admin/" + action, body);
      setSaved(result);
      changed();
    } catch (e) {
      if (
        action !== "orders" &&
        (!(e instanceof ApiError) || e.status >= 500)
      ) {
        setUnresolved(true);
        setError(
          "The server could not confirm the change. Close this window and check the record before trying again. " +
            message(e),
        );
      } else setError(message(e));
      setReview(undefined);
    } finally {
      setBusy(false);
    }
  };
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || unresolved) return;
    try {
      const body = makeBody(
        action,
        new FormData(e.currentTarget),
        items,
        requestKey.current,
      );
      if (tool.confirm) {
        setReview(body);
        setError("");
        dialog.current?.scrollTo(0, 0);
      } else void save(body);
    } catch (err) {
      setError(message(err));
    }
  }
  const repeat = tool.repeat;
  const entry = (field: Field, prefix = "") => (
    <Entry
      key={field.key}
      field={field}
      prefix={prefix}
      defaults={defaults}
      lookups={lookups}
    />
  );
  return (
    <dialog
      ref={dialog}
      aria-labelledby="op-modal-title"
      className="op-modal"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="op-head">
        <h2 id="op-modal-title">{tool.title}</h2>
        <button
          className="op-icon"
          type="button"
          disabled={busy}
          aria-label="Close"
          onClick={close}
        >
          <X />
        </button>
      </div>
      {saved ? (
        <>
          <Saved data={saved} action={action} open={open} can={can} />
          <button className="op-primary" onClick={close}>
            Done
          </button>
        </>
      ) : (
        <>
          {tool.help && <p>{tool.help}</p>}
          <form onSubmit={submit} hidden={Boolean(review)} autoComplete="off">
            {tool.fields.some((f) => f.kind === "date") && (
              <p>
                Enter dates in your local time zone (
                {Intl.DateTimeFormat().resolvedOptions().timeZone}).
              </p>
            )}
            <div className="op-fields">{tool.fields.map((f) => entry(f))}</div>
            {repeat && (
              <>
                {items.map((i, index) => (
                  <fieldset key={i}>
                    <legend>
                      {repeat.label} {index + 1}
                    </legend>
                    <div className="op-fields">
                      {repeat.fields.map((f) => entry(f, i + "."))}
                    </div>
                    {items.length > 1 && (
                      <button
                        className="op-link"
                        type="button"
                        onClick={() =>
                          setItems(items.filter((line) => line !== i))
                        }
                      >
                        Remove line
                      </button>
                    )}
                  </fieldset>
                ))}
                <button
                  type="button"
                  disabled={
                    items.length >= (repeat.key === "variants" ? 100 : 50)
                  }
                  onClick={() => setItems([...items, next.current++])}
                >
                  <Plus size={15} />
                  Add {repeat.label.toLowerCase()}
                </button>
              </>
            )}
            {error && (
              <p className="op-error" role="alert">
                {error}
              </p>
            )}
            <div className="op-end">
              <button type="button" disabled={busy} onClick={close}>
                Cancel
              </button>
              <button disabled={busy || unresolved} className="op-primary">
                {busy ? "Saving…" : tool.confirm ? "Review" : tool.title}
              </button>
            </div>
          </form>
          {review && (
            <section>
              <h3>Confirm details</h3>
              <dl className="op-details">
                {tool.fields.map((f) => {
                  const value =
                    action === "customization/terms" && f.key !== "kind"
                      ? obj(review.terms)[f.key]
                      : action === "shipments" &&
                          ["length", "width", "height"].includes(f.key)
                        ? (review.dimensions as number[])[
                            ["length", "width", "height"].indexOf(f.key)
                          ]
                        : review[f.key];
                  if (value == null) return null;
                  return (
                    <div key={f.key}>
                      <dt>{f.label}</dt>
                      <dd>
                        {f.kind === "money" || f.kind === "percent"
                          ? Number(value) / 100
                          : f.kind === "date"
                            ? timestamp(value)
                            : typeof value === "boolean" && f.kind === "choice"
                              ? f.values?.[value ? 0 : 1]
                              : typeof value === "boolean"
                                ? value
                                  ? "Yes"
                                  : "No"
                                : String(value)}
                      </dd>
                    </div>
                  );
                })}
              </dl>
              {records(review.lines).map((v, i) => (
                <p key={i}>
                  {String(v.quantity)} × {String(v.variantId)}{" "}
                  {v.price != null && money(v.price)}
                </p>
              ))}
              <div className="op-end">
                <button disabled={busy} onClick={() => setReview(undefined)}>
                  Edit
                </button>
                <button
                  className="op-primary"
                  disabled={busy}
                  onClick={() => void save(review)}
                >
                  {busy ? "Saving…" : "Confirm and save"}
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </dialog>
  );
}

type View = {
  key: string;
  title: string;
  permission: string;
  filter?: string;
  choices?: string[];
};
const sections = [
  {
    title: "Orders",
    icon: PackageCheck,
    views: [
      {
        key: "orders",
        title: "Order book",
        permission: "shipping",
        filter: "status",
        choices: ["PENDING", "CONFIRMED", "CANCELLED"],
      },
    ],
    actions: ["orders", "shipments", "delivery", "invoices"],
  },
  {
    title: "Sales",
    icon: Headphones,
    views: [
      {
        key: "leads",
        title: "Leads",
        permission: "sales",
        filter: "stage",
        choices: stages,
      },
      { key: "rfqs", title: "Quote requests", permission: "sales" },
      { key: "businesses", title: "Businesses", permission: "customers" },
    ],
    actions: ["activities", "quotes", "business", "orders"],
  },
  {
    title: "Consultations",
    icon: CalendarDays,
    views: [
      { key: "appointments", title: "Consultations", permission: "sales" },
    ],
    actions: ["appointments", "appointments/reassign", "schedules", "leave"],
  },
  {
    title: "Products",
    icon: Shirt,
    views: [
      { key: "products", title: "Garments", permission: "catalog" },
      {
        key: "customizations",
        title: "Customisation",
        permission: "production",
      },
    ],
    actions: [
      "products",
      "categories",
      "products/status",
      "tiers",
      "coupons",
      "customization/status",
      "customization/terms",
    ],
  },
  {
    title: "Inventory",
    icon: Boxes,
    views: [
      { key: "stock", title: "Warehouse stock", permission: "inventory" },
    ],
    actions: ["stock", "transfers", "warehouses", "receipts"],
  },
  {
    title: "Purchasing",
    icon: Factory,
    views: [
      { key: "purchases", title: "Purchases", permission: "procurement" },
      {
        key: "manufacturers",
        title: "Manufacturers",
        permission: "procurement",
      },
    ],
    actions: ["purchases", "manufacturers", "purchases/approve", "receipts"],
  },
  {
    title: "Claims",
    icon: ClipboardList,
    views: [
      {
        key: "claims",
        title: "Claim queue",
        permission: "support",
        filter: "status",
        choices: [
          "SUBMITTED",
          "APPROVED",
          "REJECTED",
          "REPLACED",
          "REFUND_PENDING",
          "REFUNDED",
        ],
      },
    ],
    actions: ["claims", "refunds", "replacements"],
  },
  {
    title: "Finance",
    icon: ChartColumn,
    views: [
      { key: "reconciliation", title: "Payment review", permission: "finance" },
      { key: "revenue", title: "Ledger", permission: "analytics" },
    ],
    actions: ["tax", "invoices", "refunds"],
  },
  {
    title: "Staff",
    icon: ShieldCheck,
    views: [
      { key: "users", title: "Accounts", permission: "*" },
      { key: "roles", title: "Roles", permission: "*" },
      { key: "audit", title: "Activity log", permission: "*" },
    ],
    actions: ["users", "roles"],
  },
  {
    title: "Settings",
    icon: Settings,
    views: [
      { key: "policy", title: "Store policy", permission: "settings" },
      { key: "metrics", title: "System health", permission: "monitoring" },
    ],
    actions: ["policy", "customization/terms"],
  },
];
const show = (v: unknown) => (v == null ? "—" : String(v));
const status = (value: unknown) => (
  <span className="op-status">{words(show(value))}</span>
);
type Column = [string, (r: RecordData) => ReactNode];
const amountCol: Column = ["Amount", (r) => money(r.amount)];
const referenceCol: Column = ["ID", (r) => <Reference value={r.id} />];
const createdCol: Column = ["Created", (r) => timestamp(r.createdAt)];
const statusCol: Column = ["Status", (r) => status(r.status)];
const businessCol: Column = [
  "Business ID",
  (r) => <Reference value={r.businessId} />,
];
const tableColumns: Record<string, Column[]> = {
  orders: [
    [
      "Buyer",
      (r) => (
        <strong>
          {obj(r.snapshot).business
            ? String(obj(r.snapshot).business)
            : "Replacement"}
        </strong>
      ),
    ],
    referenceCol,
    ["Total", (r) => money(r.total)],
    statusCol,
    ["Payment", (r) => status(r.paymentState)],
    ["Fulfilment", (r) => status(r.fulfilment)],
    createdCol,
  ],
  leads: [
    ["Contact", (r) => <strong>{show(r.name)}</strong>],
    ["Mobile", (r) => <a href={"tel:" + r.mobile}>{show(r.mobile)}</a>],
    ["Stage", (r) => status(r.stage)],
    ["Channel", (r) => show(r.source)],
    createdCol,
  ],
  rfqs: [referenceCol, businessCol, statusCol, createdCol],
  businesses: [
    ["Business", (r) => show(r.name)],
    referenceCol,
    ["Segment", (r) => show(r.segment)],
    ["Approval", (r) => status(r.approved ? "Approved" : "Pending")],
  ],
  appointments: [
    ["Customer", (r) => <strong>{show(obj(r.lead).name)}</strong>],
    ["Start", (r) => timestamp(r.start)],
    ["Phone", (r) => show(obj(r.lead).mobile)],
    statusCol,
    ["Executive", (r) => <Reference value={r.agentId} />],
  ],
  products: [
    ["Garment", (r) => <strong>{show(r.name)}</strong>],
    referenceCol,
    statusCol,
    ["Variants", (r) => records(r.VariantproductRows).length],
    ["MOQ", (r) => show(r.moq)],
    ["HSN", (r) => show(r.hsn)],
  ],
  customizations: [
    ["Service", (r) => words(show(r.kind))],
    businessCol,
    statusCol,
    ["Units", (r) => show(obj(r.specification).quantity)],
    ["Estimate", (r) => money(obj(r.specification).total)],
  ],
  stock: [
    ["Variant", (r) => <Reference value={r.variantId} />],
    ["Physical", (r) => show(r.physical)],
    ["Reserved", (r) => show(r.reserved)],
    ["Damaged", (r) => show(r.damaged)],
    [
      "Available",
      (r) => (
        <strong>
          {Number(r.physical) - Number(r.damaged) - Number(r.reserved)}
        </strong>
      ),
    ],
    ["Incoming", (r) => show(r.incoming)],
  ],
  purchases: [
    referenceCol,
    ["Supplier", (r) => <Reference value={r.manufacturerId} />],
    ["Due", (r) => timestamp(r.expected)],
    statusCol,
    ["Lines", (r) => records(r.PurchaseItempurchaseRows).length],
  ],
  manufacturers: [
    ["Name", (r) => show(r.name)],
    ["Contact", (r) => show(r.contact)],
    referenceCol,
  ],
  claims: [
    referenceCol,
    ["Item", (r) => <Reference value={r.itemId} />],
    ["Reason", (r) => words(show(r.reason))],
    ["Units", (r) => show(r.quantity)],
    statusCol,
    createdCol,
  ],
  reconciliation: [
    referenceCol,
    ["Order", (r) => <Reference value={r.orderId} />],
    amountCol,
    statusCol,
    createdCol,
  ],
  users: [
    ["Account", (r) => show(r.name)],
    ["Email", (r) => show(r.email)],
    ["Type", (r) => (r.staff ? "Staff" : "Buyer")],
    ["Access", (r) => status(r.active ? "Active" : "Inactive")],
    referenceCol,
  ],
  roles: [
    ["Role", (r) => show(r.name)],
    referenceCol,
    [
      "Grants",
      (r) => (Array.isArray(r.permissions) ? r.permissions.join(", ") : "—"),
    ],
  ],
  audit: [
    ["Time", (r) => timestamp(r.createdAt)],
    ["User", (r) => <Reference value={r.actorId} />],
    ["Operation", (r) => show(r.operation)],
    ["Resource", (r) => show(r.resource)],
  ],
};

function ProductPhoto({ productId }: { productId: string }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const file = data.get("photo");
    if (!(file instanceof File) || file.size === 0) return;
    if (file.size > 8_000_000) return setNote("Choose an image under 8 MB.");
    setBusy(true);
    try {
      const image = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 960;
      const side = Math.min(image.width, image.height);
      canvas
        .getContext("2d")!
        .drawImage(
          image,
          (image.width - side) / 2,
          (image.height - side) / 2,
          side,
          side,
          0,
          0,
          960,
          960,
        );
      image.close();
      let quality = 0.9;
      let base64 = "";
      do {
        base64 = canvas.toDataURL("image/webp", quality).split(",")[1];
        quality -= 0.1;
      } while (base64.length > 120000 && quality > 0.35);
      if (base64.length > 120000)
        throw Error("Choose a smaller or less detailed image.");
      const { id } = await api<{ id: string }>("/images", { base64 });
      await api("/admin/products/photo", {
        productId,
        assetId: id,
        position: Number(data.get("position")),
      });
      setNote(
        "Photo saved. Active products display the photo on the storefront.",
      );
    } catch (err) {
      setNote((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <p>Public product photography · cropped to a centred square</p>
      <div className="op-actions">
        <input
          required
          aria-label="Product photo"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          name="photo"
        />
        <select name="position" aria-label="Photo placement">
          <option value="0">Model view</option>
          <option value="1">Garment detail</option>
        </select>
        <button disabled={busy}>{busy ? "Saving…" : "Publish photo"}</button>
      </div>
      <span role="status">{note}</span>
    </form>
  );
}
function Details({
  row: r,
  view,
  open,
  can,
}: {
  row: RecordData;
  view: string;
  open: Open;
  can: (p: string) => boolean;
}) {
  const id = String(r.id);
  const action = (key: string, values: Defaults) =>
    can(tools[key].permission) ? (
      <button type="button" onClick={() => open(key, values)}>
        {tools[key].title}
      </button>
    ) : null;
  const line = (label: string, value: unknown) =>
    value != null ? (
      <p key={label}>
        <b>{label}</b> {String(value)}
      </p>
    ) : null;
  const linked = (label: string, value: unknown) =>
    value ? (
      <p key={label}>
        {label} <Reference value={value} label={label} />
      </p>
    ) : null;
  const snapshot = obj(r.snapshot),
    address = obj(snapshot.address);
  const spec = obj(r.specification);
  return (
    <section className="op-detail">
      <div className="op-links">
        {linked("Record", id)}
        {linked("Buyer", r.businessId)}
        {linked("Warehouse", r.warehouseId ?? snapshot.warehouseId)}
        {linked("Variant", r.variantId)}
        {linked("Product", r.productId)}
        {linked("Role", r.roleId)}
        {line("Last updated", r.updatedAt ? timestamp(r.updatedAt) : null)}
      </div>
      {view === "orders" && (
        <>
          {address.pin != null &&
            line(
              "Dispatch to",
              [address.street, address.city, address.state, address.pin].join(
                ", ",
              ),
            )}
          <div className="op-stack">
            {records(r.OrderItemorderRows).map((item) => {
              const product = obj(item.snapshot),
                remaining = Number(item.quantity) - Number(item.shipped);
              return (
                <div key={String(item.id)} className="op-line">
                  <div>
                    <b>{show(product.name ?? "Replacement")}</b> ·{" "}
                    {[product.sku, product.size, product.colour]
                      .filter(Boolean)
                      .join(" / ")}
                    <p>
                      {show(item.quantity)} ordered · {show(item.shipped)}{" "}
                      shipped · {show(item.delivered)} delivered
                    </p>
                    <Reference value={item.id} label="Order line" />
                  </div>
                  {remaining > 0 &&
                    r.status === "CONFIRMED" &&
                    action("shipments", {
                      orderId: id,
                      itemId: String(item.id),
                      quantity: String(remaining),
                    })}
                </div>
              );
            })}
            {records(r.ShipmentorderRows).map((s) => (
              <div className="op-line" key={String(s.id)}>
                <span>
                  {show(s.carrier)} · {show(s.awb)} {status(s.status)}
                </span>
                {s.status === "DISPATCHED" &&
                  action("delivery", { shipmentId: String(s.id) })}
              </div>
            ))}
          </div>
          {r.paymentState === "PAID" && action("invoices", { orderId: id })}
        </>
      )}
      {view === "leads" && (
        <div className="op-actions">
          {action("activities", {
            leadId: id,
            stage: String(r.stage),
            agentId: String(r.agentId ?? ""),
          })}
          {action("orders", {
            leadId: id,
            businessId: String(r.businessId ?? ""),
          })}
        </div>
      )}
      {view === "appointments" && r.status === "BOOKED" && (
        <div className="op-actions">
          {action("appointments", { appointmentId: id })}
          {action("appointments/reassign", { appointmentId: id })}
        </div>
      )}
      {view === "businesses" &&
        action("business", {
          businessId: id,
          segment: String(r.segment ?? ""),
          approved: r.approved ? "APPROVE" : "SUSPEND ORDERING",
        })}
      {view === "rfqs" && (
        <>
          {Object.entries(obj(r.details)).map(([k, v]) => line(k, v))}
          {r.status === "OPEN" && action("quotes", { rfqId: id })}
        </>
      )}
      {view === "customizations" && (
        <>
          {line("Notes", spec.notes)}
          {["APPROVED", "IN_PRODUCTION"].includes(String(r.status)) &&
            action("customization/status", {
              customizationId: id,
              status: r.status === "APPROVED" ? "IN_PRODUCTION" : "COMPLETE",
            })}
        </>
      )}
      {view === "products" && (
        <>
          <ProductPhoto productId={id} />
          {records(r.VariantproductRows).map((v) => (
            <div key={String(v.id)} className="op-line">
              <span>
                <b>{show(v.sku)}</b> · {show(v.colour)} / {show(v.size)} ·{" "}
                {money(v.price)} <Reference value={v.id} />
              </span>
              {action("stock", { variantId: String(v.id) })}
            </div>
          ))}
          <div className="op-actions">
            {action("products/status", {
              productId: id,
              status: String(r.status),
            })}
            {action("tiers", { productId: id })}
          </div>
        </>
      )}
      {view === "stock" && (
        <div className="op-actions">
          {action("stock", {
            warehouseId: String(r.warehouseId),
            variantId: String(r.variantId),
          })}
          {action("transfers", {
            from: String(r.warehouseId),
            variantId: String(r.variantId),
          })}
        </div>
      )}
      {view === "manufacturers" && action("purchases", { manufacturerId: id })}
      {view === "purchases" && (
        <>
          {records(r.PurchaseItempurchaseRows).map((v) => (
            <div key={String(v.id)} className="op-line">
              <div>
                Variant <Reference value={v.variantId} /> · {show(v.received)}{" "}
                of {show(v.quantity)} received · {money(v.cost)} each
              </div>
              {r.status === "APPROVED" &&
                Number(v.received) < Number(v.quantity) &&
                action("receipts", { itemId: String(v.id) })}
            </div>
          ))}
          {r.status === "DRAFT" &&
            action("purchases/approve", { purchaseId: id })}
        </>
      )}
      {view === "claims" && (
        <div className="op-actions">
          {r.status === "SUBMITTED" && action("claims", { claimId: id })}
          {r.status === "APPROVED" && (
            <>
              {action("refunds", { claimId: id })}
              {action("replacements", { claimId: id })}
            </>
          )}
        </div>
      )}
      {view === "reconciliation" && (
        <>
          {line("Payment order", r.providerRef)}
          {line("Capture", r.capture)}
          {records(r.ReconciliationpaymentRows).map((c) => (
            <p key={String(c.id)}>
              {words(show(obj(c.result).reason))} ·{" "}
              {show(obj(c.result).captureId)}
            </p>
          ))}
          <p>Verify this payment with your provider before retrying.</p>
        </>
      )}
      {view === "users" &&
        action("users", {
          userId: id,
          active: r.active ? "ACTIVE" : "DEACTIVATE",
        })}
      {view === "roles" && action("users", { roleId: id })}
    </section>
  );
}

type Access = { can: (p: string) => boolean; open: Open; nonce: number };
function Spinner() {
  return (
    <div role="status" className="op-progress">
      <RefreshCw size={17} /> Loading…
    </div>
  );
}
function Failure({ text, retry }: { text: string; retry?: () => void }) {
  return (
    <div role="alert" className="op-error">
      <AlertCircle size={17} />
      {text}
      {retry && <button onClick={retry}>Retry</button>}
    </div>
  );
}
function Stats({ entries }: { entries: [string, ReactNode][] }) {
  return (
    <dl className="op-stats">
      {entries.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
function Health({ nonce }: { nonce: number }) {
  const { data, error } = useRemote<RecordData>("/admin/metrics", nonce);
  if (error) return <Failure text={error} />;
  if (!data) return <Spinner />;
  return (
    <Stats
      entries={[
        ["Background worker", data.workerAlive ? "Online" : "No heartbeat"],
        ["Due jobs", show(data.due)],
        ["Uncertain payments", show(data.uncertainPayments)],
        ["Memory", Math.round(Number(data.rss) / 1048576) + " MB"],
      ]}
    />
  );
}
function localDay(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
function Revenue({ nonce }: { nonce: number }) {
  const today = new Date();
  const [range, setRange] = useState([
    localDay(new Date(today.getFullYear(), today.getMonth(), 1)),
    localDay(today),
  ]);
  const [start, end] = range.map((d) => new Date(d + "T00:00:00"));
  end.setDate(end.getDate() + 1);
  const query = new URLSearchParams({
    start: start.toISOString(),
    end: end.toISOString(),
  });
  const { data, error } = useRemote<RecordData>(
    "/admin/revenue?" + query,
    nonce,
  );
  return (
    <section>
      <h3>Ledger activity</h3>
      <form
        className="op-tools"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setRange([String(f.get("from")), String(f.get("until"))]);
        }}
      >
        <label>
          From
          <input
            required
            type="date"
            name="from"
            defaultValue={range[0]}
            onChange={(e) => {
              const input = e.target.form?.elements.namedItem("until");
              if (input instanceof HTMLInputElement) input.min = e.target.value;
            }}
          />
        </label>
        <label>
          Through
          <input
            required
            type="date"
            min={range[0]}
            name="until"
            defaultValue={range[1]}
          />
        </label>
        <button>Apply dates</button>
      </form>
      <p>
        Captured payments less processed refunds · {range.join(" – ")} in local
        time
      </p>
      {error ? (
        <Failure text={error} />
      ) : data ? (
        <Stats
          entries={[
            ["Net ledger amount", money(obj(data._sum).amount)],
            ["Entries", show(data._count)],
          ]}
        />
      ) : (
        <Spinner />
      )}
    </section>
  );
}
function Policy({ nonce, open }: Pick<Access, "nonce" | "open">) {
  const { data, error } = useRemote<RecordData>("/admin/policy", nonce);
  if (error) return <Failure text={error} />;
  if (!data) return <Spinner />;
  const defaults = Object.fromEntries(
    tools.policy.fields.map((f) => [f.key, String(data[f.key])]),
  );
  defaults.approval = data.approval ? "MANUAL" : "AUTOMATIC";
  defaults.shipping = String(Number(data.shipping) / 100);
  return (
    <>
      <Stats
        entries={tools.policy.fields.map((f) => [
          f.label,
          f.key === "shipping" ? money(data.shipping) : defaults[f.key],
        ])}
      />
      <button onClick={() => open("policy", defaults)}>Edit policy</button>
    </>
  );
}
const limit = 20;
function Register({ view, nonce, open, can }: { view: View } & Access) {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("");
  const [term, setTerm] = useState("");
  const [wh, setWh] = useState("");
  const [expanded, setExpanded] = useState("");
  const isStock = view.key === "stock";
  const depots = useRemote<RecordData[]>(
    isStock ? "/warehouses?limit=50" : "",
    nonce,
  );
  const warehouseId = wh || String(depots.data?.[0]?.id ?? "");
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (view.filter && filter) params.set(view.filter, filter);
  if (isStock) params.set("warehouseId", warehouseId);
  const result = useRemote<RecordData[]>(
    isStock && !warehouseId ? "" : "/admin/" + view.key + "?" + params,
    nonce,
  );
  if (depots.error) return <Failure text={depots.error} />;
  if (isStock && !depots.data) return <Spinner />;
  if (isStock && !depots.data?.length)
    return <p>Add a warehouse to start tracking inventory.</p>;
  const rows = result.data ?? [];
  const filtered = term
    ? rows.filter((x) =>
        JSON.stringify(x).toLowerCase().includes(term.toLowerCase().trim()),
      )
    : rows;
  const columns = tableColumns[view.key];
  function reset() {
    setPage(1);
    setExpanded("");
    setTerm("");
  }
  return (
    <section aria-label={view.title}>
      <div className="op-tools">
        <label className="op-find">
          <Search size={17} />
          <input
            aria-label="Search this page"
            placeholder="Search this page"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            type="search"
          />
        </label>
        {view.filter && (
          <select
            aria-label="Filter records"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              reset();
            }}
          >
            <option value="">
              All {view.filter === "status" ? "statuses" : "stages"}
            </option>
            {view.choices?.map((value) => (
              <option key={value} value={value}>
                {words(value)}
              </option>
            ))}
          </select>
        )}
        {isStock && (
          <select
            value={warehouseId}
            aria-label="Warehouse"
            onChange={(e) => {
              setWh(e.target.value);
              reset();
            }}
          >
            {names(depots.data ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        )}
      </div>
      {result.error ? (
        <Failure text={result.error} />
      ) : !result.data ? (
        <Spinner />
      ) : !filtered.length ? (
        <div className="op-empty">
          <ClipboardList size={32} />
          <h3>{term ? "No matches on this page" : "No records found"}</h3>
          {term || filter ? (
            <button
              onClick={() => {
                setFilter("");
                reset();
              }}
            >
              Clear filters
            </button>
          ) : (
            <p>Records will appear here as they become available.</p>
          )}
        </div>
      ) : (
        <div className="op-scroll">
          <table aria-label={view.title}>
            <thead>
              <tr>
                {columns.map(([label]) => (
                  <th key={label} scope="col">
                    {label}
                  </th>
                ))}
                <th scope="col">Details</th>
              </tr>
            </thead>
            {filtered.map((row) => {
              const key = String(row.id),
                active = key === expanded;
              return (
                <tbody key={key}>
                  <tr>
                    {columns.map(([label, cell]) => (
                      <td key={label} data-label={label}>
                        {cell(row)}
                      </td>
                    ))}
                    <td>
                      <button
                        type="button"
                        className="op-link"
                        aria-expanded={active}
                        onClick={() => setExpanded(active ? "" : key)}
                      >
                        {active ? "Close" : "View"}
                        <ChevronRight size={15} />
                      </button>
                    </td>
                  </tr>
                  {active && (
                    <tr>
                      <td className="op-open" colSpan={columns.length + 1}>
                        <Details
                          row={row}
                          view={view.key}
                          can={can}
                          open={open}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              );
            })}
          </table>
        </div>
      )}
      <div className="op-pages">
        <small>
          Page {page} {result.data && "· " + filtered.length + " shown"}
        </small>
        <button
          aria-label="Previous page"
          disabled={page === 1}
          onClick={() => {
            setPage(page - 1);
            setExpanded("");
            setTerm("");
          }}
        >
          <ArrowLeft size={16} />
        </button>
        <button
          aria-label="Next page"
          disabled={rows.length < limit || page >= 1000}
          onClick={() => {
            setPage(page + 1);
            setExpanded("");
            setTerm("");
          }}
        >
          <ArrowRight size={16} />
        </button>
      </div>
    </section>
  );
}
function Workspace({ profile }: { profile: Profile }) {
  const grants = profile.role?.permissions ?? [];
  const can = (p: string) => grants.includes("*") || grants.includes(p);
  const available = sections
    .map((s) => ({
      ...s,
      actions: s.actions.filter((a) => can(tools[a].permission)),
      views: s.views.filter((v) => can(v.permission)),
    }))
    .filter((s) => s.views.length || s.actions.length);
  const [selected, setSelected] = useState("");
  const [tab, setTab] = useState("");
  const [nonce, setNonce] = useState(0);
  const [modal, setModal] = useState<{
    key: string;
    action: string;
    defaults: Defaults;
  }>();
  const refresh = () => setNonce((i) => i + 1);
  const open: Open = (action, values = {}) => {
    if (!can(tools[action].permission)) return;
    const defaults = ["schedules", "leave"].includes(action)
      ? { agentId: profile.id, ...values }
      : values;
    setModal({ key: crypto.randomUUID(), action, defaults });
  };
  const area = available.find((s) => s.title === selected) ?? available[0];
  if (!area)
    return (
      <Failure text="No operations permissions assigned. Ask an administrator to review your staff role." />
    );
  const view = area.views.find((v) => v.key === tab) ?? area.views[0];
  return (
    <>
      <div className="op-title">
        <div>
          <small>Staff workspace</small>
          <h1>Operations</h1>
        </div>
        <div className="op-user">
          {profile.name} <Reference value={profile.id} label="your staff ID" />
        </div>
      </div>
      <div className="op-layout">
        <nav aria-label="Operations sections">
          {available.map((s) => (
            <button
              key={s.title}
              onClick={() => {
                setSelected(s.title);
                setTab("");
              }}
              aria-current={s.title === area.title ? "page" : undefined}
            >
              <s.icon size={18} />
              {s.title}
            </button>
          ))}
        </nav>
        <div className="op-body">
          <div className="op-head">
            <h2>{area.title}</h2>
            <button onClick={refresh}>
              <RefreshCw size={15} /> Refresh
            </button>
          </div>
          {area.actions.length > 0 && (
            <div className="op-actions">
              {area.actions
                .filter((k) => k !== "policy")
                .map((key, i) => (
                  <button
                    key={key}
                    type="button"
                    className={i === 0 ? "op-primary" : ""}
                    onClick={() => open(key)}
                  >
                    <Plus size={14} />
                    {tools[key].title}
                  </button>
                ))}
            </div>
          )}
          {area.views.length > 1 && (
            <div
              className="op-tabs"
              role="group"
              aria-label={"Choose " + area.title.toLowerCase() + " view"}
            >
              {area.views.map((v) => (
                <button
                  key={v.key}
                  onClick={() => setTab(v.key)}
                  aria-pressed={v === view}
                >
                  {v.title}
                </button>
              ))}
            </div>
          )}
          {!view ? (
            <div className="op-empty">
              <p>
                Choose a task above. Your role allows these actions without
                access to the full register.
              </p>
            </div>
          ) : view.key === "revenue" ? (
            <Revenue nonce={nonce} />
          ) : view.key === "metrics" ? (
            <Health nonce={nonce} />
          ) : view.key === "policy" ? (
            <Policy nonce={nonce} open={open} />
          ) : (
            <Register
              key={view.key}
              view={view}
              nonce={nonce}
              open={open}
              can={can}
            />
          )}
        </div>
      </div>
      {modal && (
        <ActionDialog
          key={modal.key}
          action={modal.action}
          defaults={modal.defaults}
          close={() => setModal(undefined)}
          open={open}
          can={can}
          changed={refresh}
        />
      )}
    </>
  );
}
export default function Admin() {
  const [retry, setRetry] = useState(0);
  const { data, error } = useRemote<Profile>("/me", retry);
  return (
    <div className="ops">
      {error ? (
        <Failure text={error} retry={() => setRetry(retry + 1)} />
      ) : !data ? (
        <Spinner />
      ) : !data.staff ? (
        <Failure text="This area requires a staff account." />
      ) : (
        <Workspace profile={data} />
      )}
    </div>
  );
}
