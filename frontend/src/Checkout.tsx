import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  LockKeyhole,
  MapPin,
  Plus,
  RefreshCw,
  Truck,
} from "lucide-react";
import { api, businessId, selectBusiness, type Me } from "./api";
import "./checkout.css";

type Line = {
  variantId: string;
  quantity: number;
  name: string;
  size: string;
  colour: string;
  price: number;
};
type Props = {
  me: Me;
  lines: Line[];
  onOrdered: () => void;
  onUpdate: () => Promise<void>;
};
export type Address = {
  id: string;
  businessId: string;
  street: string;
  city: string;
  state: string;
  pin: string;
};
type Warehouse = { id: string; state: string; name: string };
type Order = { id: string; businessId: string; total: number; expires: string };
type Snapshot = {
  name: string;
  size: string;
  colour: string;
  base: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  discount?: number;
};
type Preview = {
  business: string;
  gstin: string | null;
  address: Omit<Address, "id" | "businessId">;
  version: string;
  total: number;
  shipping: number;
  items: { variantId: string; quantity: number; snapshot: Snapshot }[];
};
type Reservation = { order: Order; preview: Preview };
const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});
const rupees = (paise: number) => money.format(paise / 100);

// The API compares the two-digit GST state code to the dispatch warehouse.
const states: Record<string, string> = {
  "01": "Jammu and Kashmir",
  "02": "Himachal Pradesh",
  "03": "Punjab",
  "04": "Chandigarh",
  "05": "Uttarakhand",
  "06": "Haryana",
  "07": "Delhi",
  "08": "Rajasthan",
  "09": "Uttar Pradesh",
  "10": "Bihar",
  "11": "Sikkim",
  "12": "Arunachal Pradesh",
  "13": "Nagaland",
  "14": "Manipur",
  "15": "Mizoram",
  "16": "Tripura",
  "17": "Meghalaya",
  "18": "Assam",
  "19": "West Bengal",
  "20": "Jharkhand",
  "21": "Odisha",
  "22": "Chhattisgarh",
  "23": "Madhya Pradesh",
  "24": "Gujarat",
  "26": "Dadra and Nagar Haveli and Daman and Diu",
  "27": "Maharashtra",
  "29": "Karnataka",
  "30": "Goa",
  "31": "Lakshadweep",
  "32": "Kerala",
  "33": "Tamil Nadu",
  "34": "Puducherry",
  "35": "Andaman and Nicobar Islands",
  "36": "Telangana",
  "37": "Andhra Pradesh",
  "38": "Ladakh",
};
export const stateName = (code: string) => states[code] || code;
const stateOptions = Object.entries(states).sort((a, b) =>
  a[1].localeCompare(b[1]),
);
const describe = (a: Preview["address"]) =>
  [a.street, a.city, stateName(a.state), a.pin].join(", ");

const messages: Record<string, string> = {
  INVALID_COUPON:
    "This code is unavailable for your order. Remove it or enter another code.",
  EXCESS_DISCOUNT:
    "This discount exceeds your order amount. Remove it or choose another code.",
  INSUFFICIENT_STOCK:
    "Some sizes are unavailable in this quantity. Edit your cart or choose another dispatch location.",
  UNAVAILABLE:
    "One or more items are no longer available. Please update your cart.",
  MOQ: "Check the minimum quantity and pack size for each item in your cart.",
  ORDER_LIMIT:
    "This order exceeds the checkout limit. Please request a quote from your account.",
  PRICE_CHANGED:
    "Your prices changed. Refresh the summary and review your new total.",
  BUSINESS_PENDING: "This business is awaiting approval.",
  TAX_UNCONFIGURED:
    "Tax rates are missing for an item. Contact us before ordering.",
  RECONCILIATION_REQUIRED:
    "Payment status needs review. Please contact us with your order number before trying again.",
  KEY_CONFLICT:
    "The previous request has different items. Check your orders before continuing.",
};
function reason(error: unknown) {
  const text = error instanceof Error ? error.message : "";
  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : text.toUpperCase().replace(/ /g, "_");
  return messages[code] || text || "Unable to connect. Please try again.";
}
function input(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

export function AddressForm({
  businessId: company,
  onSaved,
  onCancel,
}: {
  businessId: string;
  onSaved: (address: Address) => void;
  onCancel?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const data = {
        businessId: company,
        street: input(form, "street"),
        city: input(form, "city"),
        state: input(form, "state"),
        pin: input(form, "pin"),
      };
      if (!data.street || !data.city)
        throw new Error("Enter your street and city.");
      onSaved(await api<Address>("/addresses", data));
    } catch (err) {
      setError(reason(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} className="checkout co-address">
      <fieldset disabled={busy} className="co-fields">
        <label className="co-full">
          Street address
          <input
            required
            name="street"
            autoComplete="street-address"
            maxLength={180}
            placeholder="Building, street and area"
          />
        </label>
        <label>
          City
          <input
            name="city"
            required
            autoComplete="address-level2"
            maxLength={180}
          />
        </label>
        <label>
          PIN code
          <input
            name="pin"
            required
            pattern="[1-9][0-9]{5}"
            autoComplete="postal-code"
            maxLength={6}
            inputMode="numeric"
            title="Six-digit Indian PIN code"
          />
        </label>
        <label className="co-full">
          State or union territory
          <select
            name="state"
            required
            defaultValue=""
            autoComplete="address-level1"
          >
            <option value="" disabled>
              Select a state
            </option>
            {stateOptions.map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {error && (
          <p className="co-error co-full" role="alert">
            {error}
          </p>
        )}
        <div className="co-actions co-full">
          <button type="submit" className="co-button">
            {busy ? "Saving…" : "Save address"}
          </button>
          {onCancel && (
            <button type="button" className="co-link" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </fieldset>
    </form>
  );
}

function FirstBusiness({ onUpdate }: { onUpdate: Props["onUpdate"] }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [created, setCreated] = useState(false);
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      if (!created) {
        const name = input(data, "company");
        if (!name) throw new Error("Enter your business name.");
        const gstin = input(data, "gstin").toUpperCase();
        const company = await api<{ id: string }>("/businesses", {
          name,
          ...(gstin ? { gstin } : {}),
        });
        setCreated(true);
        selectBusiness(company.id);
      }
      await onUpdate();
    } catch (err) {
      setMessage(reason(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={create}>
      <fieldset disabled={busy || created} className="co-fields">
        <label className="co-full">
          Business name
          <input
            name="company"
            required
            maxLength={180}
            autoComplete="organization"
          />
        </label>
        <label className="co-full">
          GSTIN (optional)
          <input
            name="gstin"
            maxLength={15}
            pattern="[a-zA-Z0-9]{15}"
            title="Enter a 15-character GSTIN"
          />
        </label>
      </fieldset>
      {message && (
        <p role="alert" className="co-error">
          {message}
        </p>
      )}
      <button type="submit" disabled={busy} className="co-button">
        {busy ? "Saving…" : created ? "Refresh account" : "Save business"}
        <ArrowRight size={16} />
      </button>
    </form>
  );
}

type Gateway = new (options: {
  key: string;
  amount: number;
  currency: "INR";
  name: string;
  order_id: string;
  prefill: { email: string; name: string; contact?: string };
  theme: { color: string };
  handler: (result: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => void;
  modal: { ondismiss: () => void };
}) => {
  open: () => void;
  on: (
    event: "payment.failed",
    listener: (result: { error?: { description?: string } }) => void,
  ) => void;
};
const publicKey: string | undefined = import.meta.env.VITE_RAZORPAY_KEY_ID;
function gateway() {
  return (window as Window & { Razorpay?: Gateway }).Razorpay;
}
async function loadGateway() {
  if (!gateway()) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      function fail() {
        clearTimeout(timer);
        script.remove();
        reject(new Error("Payment window unavailable. Please try again."));
      }
      const timer = window.setTimeout(fail, 15000);
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => {
        window.clearTimeout(timer);
        resolve();
      };
      script.onerror = fail;
      document.head.append(script);
    });
  }
  const Razorpay = gateway();
  if (!Razorpay) throw new Error("Unable to load Razorpay.");
  return Razorpay;
}
type Phase =
  | "idle"
  | "opening"
  | "checking"
  | "unconfirmed"
  | "paid"
  | "cancelled"
  | "unavailable";

export function OrderPayment({ me, order }: { me: Me; order: Order }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(
    () => Date.parse(order.expires) <= Date.now(),
  );
  const [check, setCheck] = useState(0);
  useEffect(() => {
    const remaining = Date.parse(order.expires) - Date.now();
    setExpired(remaining <= 0);
    const timer = window.setTimeout(
      () => setExpired(true),
      Math.max(0, remaining),
    );
    return () => window.clearTimeout(timer);
  }, [order.expires]);

  // Razorpay callbacks are hints. Only the authenticated API can confirm payment.
  useEffect(() => {
    if (check === 0) return;
    let cancelled = false;
    let timer: number | undefined;
    const poll = async (attempt: number) => {
      try {
        const current = await api<{
          status: string;
          paymentState: string;
          retryAllowed?: boolean;
        }>("/payments/status", { orderId: order.id });
        if (cancelled) return;
        if (
          current?.paymentState === "PAID" &&
          current.status === "CONFIRMED"
        ) {
          setPhase("paid");
          return;
        }
        if (current?.status === "CANCELLED") {
          setPhase("cancelled");
          return;
        }
        if (attempt < 5) {
          timer = window.setTimeout(() => void poll(attempt + 1), 2500);
          return;
        }
        if (current.retryAllowed) {
          setPhase("idle");
          setError(
            "No successful payment was recorded. You can retry this order.",
          );
          return;
        }
      } catch (err) {
        if (!cancelled) setError(reason(err));
      }
      if (!cancelled) setPhase("unconfirmed");
    };
    void poll(0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [check, order.businessId, order.id]);

  function refresh() {
    setPhase("checking");
    setError("");
    setCheck((n) => n + 1);
  }
  async function pay() {
    if (!publicKey || phase !== "idle" || expired) return;
    setError("");
    setPhase("opening");
    try {
      const Razorpay = await loadGateway();
      const { reference, amount } = await api<{
        reference: string;
        amount: number;
      }>("/payments", { orderId: order.id });
      if (reference.startsWith("mock_")) {
        setPhase("unavailable");
        return;
      }
      if (
        amount !== order.total ||
        !reference.startsWith("order_") ||
        Date.parse(order.expires) <= Date.now()
      ) {
        throw new Error(
          "Payment details changed. Please check your order before proceeding.",
        );
      }
      const instance = new Razorpay({
        key: publicKey,
        amount,
        currency: "INR",
        name: "Cozzno",
        order_id: reference,
        prefill: {
          name: me.name,
          email: me.email,
          ...(me.mobile ? { contact: me.mobile } : {}),
        },
        theme: { color: "#480001" },
        handler: (result) => {
          void api("/payments/verify", { orderId: order.id, ...result })
            .catch((err) => setError(reason(err)))
            .finally(refresh);
        },
        modal: {
          ondismiss: () => refresh(),
        },
      });
      instance.on("payment.failed", ({ error }) => {
        setError(
          error?.description ||
            "Razorpay reported a payment failure. Select a different test payment method or retry.",
        );
      });
      instance.open();
    } catch (err) {
      setError(reason(err));
      setPhase("idle");
    }
  }
  const blocked = !publicKey || phase === "unavailable";
  return (
    <div className="checkout co-payment" aria-live="polite">
      {phase === "paid" ? (
        <div>
          <strong>
            <Check size={17} /> Payment confirmed
          </strong>
          <p>
            <a className="co-link" href="/account#invoices">
              View and download your invoice PDF
            </a>
          </p>
        </div>
      ) : phase === "cancelled" ? (
        <p>Order cancelled. Contact support if your account was charged.</p>
      ) : phase === "checking" ? (
        <p>Waiting for payment confirmation…</p>
      ) : phase === "unconfirmed" ? (
        <>
          <p>
            Payment has not been confirmed yet. Check your order before paying
            again.
          </p>
          <button className="co-link" type="button" onClick={refresh}>
            <RefreshCw size={15} /> Check status
          </button>
        </>
      ) : expired ? (
        <div>
          <p>
            Reservation expired. Check whether payment completed before placing
            another order.
          </p>
          <button className="co-link" type="button" onClick={refresh}>
            Check payment status
          </button>
        </div>
      ) : (
        <>
          <p>
            <Clock3 size={16} /> Reserved until{" "}
            {new Date(order.expires).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            (local time)
          </p>
          {blocked ? (
            <p>
              Online payment is unavailable. This reservation will expire
              automatically.
            </p>
          ) : (
            <button
              className="co-button co-fill"
              type="button"
              onClick={pay}
              disabled={phase === "opening"}
            >
              <LockKeyhole size={16} />
              {phase === "opening"
                ? "Opening Razorpay…"
                : "Pay " + rupees(order.total) + " with Razorpay"}
            </button>
          )}
        </>
      )}
      {error && (
        <p className="co-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function Summary({ lines, preview }: { lines: Line[]; preview?: Preview }) {
  const rows = preview
    ? preview.items.map(({ variantId, quantity, snapshot }) => ({
        variantId,
        quantity,
        ...snapshot,
        lineTotal: snapshot.base + (snapshot.discount ?? 0),
      }))
    : lines.map((line) => ({ ...line, lineTotal: line.price * line.quantity }));
  const pieces = rows.reduce((count, line) => count + line.quantity, 0);
  const sum = (field: "discount" | "base" | "cgst" | "sgst" | "igst") =>
    preview?.items.reduce((n, line) => n + (line.snapshot[field] ?? 0), 0) ?? 0;
  const discount = sum("discount");
  return (
    <div className="co-summary">
      <h2>
        Order summary{" "}
        <small>
          {pieces} {pieces === 1 ? "piece" : "pieces"}
        </small>
      </h2>
      {preview && <p>Line amounts exclude GST and coupon discounts.</p>}
      <ul>
        {rows.map((line) => (
          <li key={line.variantId}>
            <div>
              <strong>{line.name}</strong>
              <span>
                {line.colour} · {line.size} · Qty {line.quantity}
              </span>
            </div>
            <span>{rupees(line.lineTotal)}</span>
          </li>
        ))}
      </ul>
      {preview ? (
        <dl>
          <div>
            <dt>Subtotal before GST</dt>
            <dd>{rupees(sum("base") + discount)}</dd>
          </div>
          {!!discount && (
            <div>
              <dt>Coupon savings</dt>
              <dd>−{rupees(discount)}</dd>
            </div>
          )}
          {(["cgst", "sgst", "igst"] as const).map(
            (k) =>
              sum(k) > 0 && (
                <div key={k}>
                  <dt>{k.toUpperCase()}</dt>
                  <dd>{rupees(sum(k))}</dd>
                </div>
              ),
          )}
          <div>
            <dt>Shipping</dt>
            <dd>{rupees(preview.shipping)}</dd>
          </div>
          <div className="co-total">
            <dt>Total</dt>
            <dd>{rupees(preview.total)}</dd>
          </div>
        </dl>
      ) : (
        <p>
          Listed prices are estimates. Select a delivery address to check stock,
          wholesale pricing, shipping and GST.
        </p>
      )}
    </div>
  );
}

function Delivery({
  company,
  selected,
  onSelect,
}: {
  company: string;
  selected: string;
  onSelect: (id: string) => void;
}) {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError("");
    api<Address[]>("/addresses?limit=50&businessId=" + company)
      .then((rows) => {
        if (ignore) return;
        setAddresses(rows);
        onSelect(rows[0]?.id ?? "");
        setAdding(!rows.length);
      })
      .catch((err) => {
        if (!ignore) setError(reason(err));
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [company, retry, onSelect]);
  function choose(id: string) {
    setAdding(false);
    onSelect(id);
  }
  return (
    <div className="co-section">
      <h2>
        <MapPin size={19} /> Delivery address
      </h2>
      {loading ? (
        <p>Loading addresses…</p>
      ) : error ? (
        <>
          <p role="alert" className="co-error">
            {error}
          </p>
          <button
            type="button"
            className="co-link"
            onClick={() => setRetry((n) => n + 1)}
          >
            Retry
          </button>
        </>
      ) : adding ? (
        <AddressForm
          businessId={company}
          onSaved={(a) => {
            setAddresses((current) => [a, ...current]);
            choose(a.id);
          }}
          onCancel={
            addresses.length ? () => choose(addresses[0].id) : undefined
          }
        />
      ) : (
        <>
          {addresses.map((a) => (
            <label
              className={"co-choice" + (selected === a.id ? " co-active" : "")}
              key={a.id}
            >
              <input
                type="radio"
                name="address"
                value={a.id}
                checked={selected === a.id}
                onChange={() => choose(a.id)}
              />
              <span>{describe(a)}</span>
            </label>
          ))}
          <button
            type="button"
            className="co-link"
            onClick={() => {
              setAdding(true);
              onSelect("");
            }}
          >
            <Plus size={16} />
            Add another address
          </button>
        </>
      )}
    </div>
  );
}

// Track the exact preview version across a page reload if the order response was lost.
function requestKey(version: string) {
  const key = "cozzno:checkout:" + version;
  const token = sessionStorage.getItem(key) ?? crypto.randomUUID();
  sessionStorage.setItem(key, token);
  return { key, token };
}

function Review({
  company,
  lines,
  onReserved,
  busy,
  setBusy,
}: {
  company: string;
  lines: Line[];
  onReserved: (receipt: Reservation) => void;
  busy: boolean;
  setBusy: (value: boolean) => void;
}) {
  const [addressId, setAddress] = useState("");
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseId, setWarehouse] = useState("");
  const [warehouseError, setWarehouseError] = useState("");
  const [coupon, setCoupon] = useState("");
  const [draft, setDraft] = useState("");
  const [retry, setRetry] = useState(0);
  const [quote, setQuote] = useState<{
    key: string;
    preview?: Preview;
    error?: string;
  }>();
  const [error, setError] = useState("");
  const sending = useRef(false);
  useEffect(() => {
    let ignore = false;
    api<Warehouse[]>("/warehouses?limit=50")
      .then((rows) => {
        if (ignore) return;
        if (!rows.length)
          throw new Error(
            "No dispatch locations are available. Please contact us.",
          );
        setWarehouses(rows);
        setWarehouse(rows[0].id);
      })
      .catch((err) => {
        if (!ignore) setWarehouseError(reason(err));
      });
    return () => {
      ignore = true;
    };
  }, []);
  // Canonical line order keeps the replay payload stable across cart reloads.
  const basket = JSON.stringify({
    businessId: company,
    addressId,
    warehouseId,
    ...(coupon ? { coupon } : {}),
    lines: lines
      .map(({ variantId, quantity }) => ({ variantId, quantity }))
      .sort((a, b) => a.variantId.localeCompare(b.variantId)),
  });
  const key = basket + "#" + retry;
  const ready = Boolean(addressId && warehouseId && lines.length);
  const result = ready && quote?.key === key ? quote : undefined;
  const preview = result?.preview;
  useEffect(() => {
    let ignore = false;
    setError("");
    if (lines.length > 50) {
      setQuote({
        key,
        error:
          "Orders can contain up to 50 different sizes and colours. Split your cart or request a quote.",
      });
    } else if (ready)
      api<Preview>("/checkout/preview", JSON.parse(basket))
        .then((preview) => {
          if (!ignore) setQuote({ key, preview });
        })
        .catch((err) => {
          if (!ignore) setQuote({ key, error: reason(err) });
        });
    return () => {
      ignore = true;
    };
  }, [basket, key, ready, lines.length]);
  const dirtyCoupon = draft.trim() !== coupon;
  async function reserve() {
    if (!preview || sending.current || dirtyCoupon) return;
    sending.current = true;
    setBusy(true);
    setError("");
    let saved: Reservation | undefined;
    try {
      const replay = requestKey(preview.version);
      const receipt = await api<{
        orderId: string;
        total: number;
        expires: string;
      }>("/checkout", {
        ...JSON.parse(basket),
        version: preview.version,
        requestKey: replay.token,
      });
      saved = {
        preview,
        order: {
          id: receipt.orderId,
          businessId: company,
          total: receipt.total,
          expires: receipt.expires,
        },
      };
      sessionStorage.removeItem(replay.key);
    } catch (err) {
      setError(reason(err));
    } finally {
      setBusy(false);
      sending.current = false;
    }
    if (saved) onReserved(saved);
  }
  return (
    <>
      <div className="co-details">
        <fieldset className="co-plain" disabled={busy}>
          <Delivery
            company={company}
            selected={addressId}
            onSelect={setAddress}
          />
          <div className="co-section">
            <h2>
              <Truck size={19} /> Dispatch location
            </h2>
            {warehouseError ? (
              <p className="co-error" role="alert">
                {warehouseError}
              </p>
            ) : warehouses.length === 0 ? (
              <p>Loading locations…</p>
            ) : warehouses.length === 1 ? (
              <p>
                {warehouses[0].name} · {stateName(warehouses[0].state)}
              </p>
            ) : (
              <select
                aria-label="Dispatch location"
                value={warehouseId}
                onChange={(e) => setWarehouse(e.target.value)}
              >
                {warehouses.map((w) => (
                  <option value={w.id} key={w.id}>
                    {w.name} · {stateName(w.state)}
                  </option>
                ))}
              </select>
            )}
          </div>
        </fieldset>
      </div>
      <aside className="co-panel">
        <Summary lines={lines} preview={preview} />
        <form
          className="co-code"
          onSubmit={(e) => {
            e.preventDefault();
            setCoupon(draft.trim());
            setDraft(draft.trim());
          }}
        >
          <input
            aria-label="Coupon code"
            placeholder="Coupon code"
            maxLength={180}
            value={draft}
            disabled={busy}
            onChange={(e) => setDraft(e.target.value)}
          />
          {coupon && !dirtyCoupon ? (
            <button
              className="co-secondary"
              type="button"
              disabled={busy}
              onClick={() => {
                setCoupon("");
                setDraft("");
              }}
            >
              Remove
            </button>
          ) : (
            <button
              className="co-secondary"
              type="submit"
              disabled={!dirtyCoupon || busy}
            >
              Apply
            </button>
          )}
        </form>
        <div aria-live="polite">
          {ready && !result && <p>Checking stock and prices…</p>}
          {preview?.gstin && <p>GSTIN {preview.gstin}</p>}
          {(error || result?.error) && (
            <>
              <p className="co-error" role="alert">
                {error || result?.error}
              </p>
              {error && (
                <p>
                  Lost connection? Check <a href="/account">your orders</a>{" "}
                  first. Retrying sends the same reservation request.
                </p>
              )}
              <button
                className="co-link"
                disabled={busy}
                type="button"
                onClick={() => setRetry((n) => n + 1)}
              >
                <RefreshCw size={15} /> Refresh summary
              </button>
            </>
          )}
          {dirtyCoupon && <p>Apply or clear your coupon to continue.</p>}
        </div>
        <button
          type="button"
          onClick={reserve}
          className="co-button co-fill"
          disabled={!preview || dirtyCoupon || busy}
        >
          {busy
            ? "Reserving stock…"
            : error
              ? "Retry reservation"
              : "Reserve order"}
          <ArrowRight size={17} />
        </button>
        <p>
          {publicKey
            ? "You’ll pay with Razorpay after reserving stock."
            : "Online payment is unavailable. Unpaid reservations expire automatically."}
        </p>
      </aside>
    </>
  );
}

export default function Checkout({ me, lines, onOrdered, onUpdate }: Props) {
  const [ordered, setOrdered] = useState<Reservation>();
  const [busy, setBusy] = useState(false);
  const [chosen, setChosen] = useState(() => businessId(me));
  const companies = me.MemberuserRows.map((row) => row.business);
  const company = companies.find((c) => c.id === chosen) ?? companies[0];
  function reserve(receipt: Reservation) {
    setOrdered(receipt);
    onOrdered();
    window.scrollTo(0, 0);
  }
  return (
    <section className="checkout co-page">
      {ordered ? (
        <div className="co-layout">
          <div>
            <h1>Order reserved</h1>
            <p className="co-id">Order #{ordered.order.id}</p>
            <div className="co-section">
              <h2>{ordered.preview.business}</h2>
              <p>{describe(ordered.preview.address)}</p>
            </div>
            <OrderPayment me={me} order={ordered.order} />
            <a className="co-link" href="/account">
              View my orders
              <ArrowRight size={16} />
            </a>
          </div>
          <aside className="co-panel">
            <Summary lines={[]} preview={ordered.preview} />
          </aside>
        </div>
      ) : (
        <>
          <a className="co-link" href="/cart">
            <ArrowLeft size={16} />
            Back to cart
          </a>
          <h1>Checkout</h1>
          {!lines.length ? (
            <p>
              Your cart is empty. <a href="/">Continue shopping</a>
            </p>
          ) : (
            <div className="co-layout">
              <div className="co-company">
                <h2>Business details</h2>
                {!company ? (
                  <FirstBusiness onUpdate={onUpdate} />
                ) : companies.length === 1 ? (
                  <p>
                    {company.name} · {me.email}
                  </p>
                ) : (
                  <label>
                    Order for
                    <select
                      disabled={busy}
                      value={company.id}
                      onChange={(e) => {
                        selectBusiness(e.target.value);
                        setChosen(e.target.value);
                      }}
                    >
                      {companies.map((c) => (
                        <option value={c.id} key={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {company && !company.approved && (
                  <p className="co-error">
                    This business is awaiting approval. You can place orders
                    once it’s approved.
                  </p>
                )}
              </div>
              {company?.approved ? (
                <Review
                  company={company.id}
                  lines={lines}
                  busy={busy}
                  setBusy={setBusy}
                  key={company.id}
                  onReserved={reserve}
                />
              ) : (
                <aside className="co-panel">
                  <Summary lines={lines} />
                </aside>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
