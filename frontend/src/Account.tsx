import {
  useState,
  useEffect,
  useRef,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Bell,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  FileText,
  LockKeyhole,
  LogOut,
  MapPin,
  Package,
  Palette,
  ReceiptText,
  RefreshCcw,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { api, signIn, selectBusiness, businessId, type Me } from "./api";
import { OrderPayment, AddressForm, stateName, type Address } from "./Checkout";
import "./account.css";

type Id = { id: string };
type RecordDate = Id & { createdAt: string };
const formatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const price = (paise: number) => formatter.format(paise / 100);
const date = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const time = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
const readable = (value: string) =>
  value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (v) => v.toUpperCase());
const text = (form: FormData, key: string) =>
  String(form.get(key) ?? "").trim();
function failure(error: unknown) {
  const message = error instanceof Error ? error.message : "Please try again.";
  const detail: Record<string, string> = {
    invalid_code:
      "This code has expired or is incorrect. Try again or request a new code.",
    invalid_credentials: "Check your login details or reset your password.",
    customization_disabled:
      "This option isn’t available yet. Send a quote request with your requirements instead.",
    ineligible_claim:
      "These units are outside the claim window or have already been claimed.",
    stale_artwork:
      "This file has been superseded. Review the latest version before approving.",
    rate_limited: "Too many attempts. Please wait before trying again.",
    moq: "The quantity is below the minimum for this service.",
  };
  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : message;
  return detail[code.toLowerCase().replaceAll(" ", "_")] ?? message;
}

type Feedback = { error?: boolean; message: string };
function Notice({ note }: { note?: Feedback }) {
  return note ? (
    <div
      role={note.error ? "alert" : "status"}
      className={note.error ? "ac-alert" : "ac-success"}
    >
      {note.message}
    </div>
  ) : null;
}
function useAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Feedback>();
  async function run(task: () => Promise<void | string>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setNote(undefined);
    try {
      const message = await task();
      if (message) setNote({ message });
    } catch (error) {
      setNote({ error: true, message: failure(error) });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { run, busy, note, setNote };
}

function Password({
  name = "password",
  label = "Password",
  fresh = false,
}: {
  name?: string;
  label?: string;
  fresh?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <label className="ac-field">
      {label}
      <span className="ac-password">
        <input
          type={show ? "text" : "password"}
          name={name}
          minLength={12}
          maxLength={128}
          required
          autoComplete={fresh ? "new-password" : "current-password"}
          placeholder={fresh ? "At least 12 characters" : "Your password"}
        />
        <button
          type="button"
          aria-label={show ? "Hide password" : "Show password"}
          onClick={() => setShow(!show)}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
    </label>
  );
}
function Code() {
  return (
    <label className="ac-field">
      Verification code
      <input
        name="code"
        type="text"
        inputMode="numeric"
        pattern="[0-9]{6}"
        autoComplete="one-time-code"
        required
        placeholder="6-digit code"
        maxLength={6}
      />
    </label>
  );
}
function Challenge({
  target,
  purpose,
}: {
  target: string;
  purpose: "staff" | "reset" | "verify";
}) {
  const { run, busy, note } = useAction();
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    if (!remaining) return;
    const t = window.setTimeout(
      () => setRemaining((seconds) => Math.max(0, seconds - 1)),
      1000,
    );
    return () => window.clearTimeout(t);
  }, [remaining]);
  return (
    <div className="ac-challenge">
      <button
        className="ac-secondary"
        type="button"
        disabled={busy || remaining > 0 || !target.trim()}
        onClick={() =>
          run(async () => {
            await api("/auth/challenge", { target: target.trim(), purpose });
            setRemaining(60);
            return (
              "Code sent to " + target.trim() + ". It expires in five minutes."
            );
          })
        }
      >
        {busy
          ? "Sending…"
          : remaining
            ? "Resend in " + remaining + "s"
            : note && !note.error
              ? "Resend code"
              : "Send code"}
      </button>
      <Notice note={note} />
      <Code />
    </div>
  );
}
type Mode = "signin" | "register" | "reset" | "staff";
const modeNames: Record<Mode, string> = {
  signin: "Sign in",
  register: "Create account",
  staff: "Staff sign in",
  reset: "Reset password",
};
export function Login({ onSuccess }: { onSuccess: () => void }) {
  const [mode, setMode] = useState<Mode>(() =>
    window.location.hash === "#register"
      ? "register"
      : window.location.hash === "#staff"
        ? "staff"
        : "signin",
  );
  const [identifier, setIdentifier] = useState("");
  const { run, busy, note, setNote } = useAction();
  function switchMode(next: Mode) {
    if (busy) return;
    if (next !== "signin" && identifier.startsWith("+")) setIdentifier("");
    setMode(next);
    setNote(undefined);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      const email = identifier.trim(),
        password = String(form.get("password")),
        code = text(form, "code");
      if (mode === "reset") {
        await api("/auth/reset", { email, password, code });
        setMode("signin");
        return "Your password has been reset. Sign in with your new password.";
      }
      if (mode === "register")
        await api("/auth/register", {
          email,
          password,
          name: text(form, "name"),
        });
      await signIn(email, password, mode === "staff" ? code : undefined);
      onSuccess();
    });
  }
  return (
    <div className="account ac-auth">
      <section className="ac-login" aria-labelledby="ac-title">
        <p className="ac-overline">
          {mode === "staff" ? "Operations" : "Business account"}
        </p>
        <h1 id="ac-title">{modeNames[mode]}</h1>
        <p>
          {mode === "register"
            ? "Set up a buyer profile for bulk orders, quotations and custom branding."
            : mode === "reset"
              ? "Request a code using your registered email, then choose a new password."
              : mode === "staff"
                ? "Use your staff email and a fresh verification code."
                : "Manage your orders, quotes and business details."}
        </p>
        <form key={mode} onSubmit={submit} className="ac-form">
          {mode === "register" && (
            <label className="ac-field">
              Full name
              <input
                name="name"
                autoComplete="name"
                required
                pattern=".*\S.*"
                maxLength={180}
              />
            </label>
          )}
          <label className="ac-field">
            {mode === "signin" ? "Email or mobile number" : "Email address"}
            <input
              required
              name="identifier"
              type={mode === "signin" ? "text" : "email"}
              autoCapitalize="none"
              autoComplete={mode === "register" ? "email" : "username"}
              placeholder={
                mode === "signin"
                  ? "Email or +91 mobile number"
                  : "name@company.com"
              }
              maxLength={180}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
          </label>
          {mode !== "reset" && <Password fresh={mode === "register"} />}
          {(mode === "staff" || mode === "reset") && (
            <Challenge key={identifier} purpose={mode} target={identifier} />
          )}
          {mode === "reset" && <Password fresh label="New password" />}
          {mode === "signin" && (
            <button
              className="ac-text ac-forgot"
              type="button"
              onClick={() => switchMode("reset")}
            >
              Forgot password?
            </button>
          )}
          <Notice note={note} />
          <button disabled={busy} className="ac-primary">
            {busy ? "Please wait…" : modeNames[mode]} <ArrowRight size={16} />
          </button>
        </form>
        <div className="ac-actions">
          {mode === "signin" ? (
            <>
              <button
                type="button"
                className="ac-text"
                onClick={() => switchMode("register")}
              >
                Create account
              </button>
              <button
                type="button"
                className="ac-link"
                onClick={() => switchMode("staff")}
              >
                Staff sign in <ArrowUpRight size={14} />
              </button>
            </>
          ) : (
            <button
              type="button"
              className="ac-text"
              onClick={() => switchMode("signin")}
            >
              Back to sign in
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function Submit({
  children,
  label,
  action,
  confirmation,
  reset = true,
}: {
  children?: ReactNode;
  label: string;
  action: (data: FormData) => Promise<void | string>;
  confirmation?: string;
  reset?: boolean;
}) {
  const { busy, note, run } = useAction();
  return (
    <form
      className="ac-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (confirmation && !window.confirm(confirmation)) return;
        const form = e.currentTarget,
          data = new FormData(form);
        void run(async () => {
          const message = await action(data);
          if (reset) form.reset();
          return message;
        });
      }}
    >
      {children}
      <button
        className={confirmation ? "ac-secondary" : "ac-primary"}
        disabled={busy}
      >
        {busy ? "Please wait…" : label}
      </button>
      <Notice note={note} />
    </form>
  );
}

function Expand({
  title,
  children,
  open = false,
}: {
  title: string;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details className="ac-expand" open={open || undefined}>
      <summary>
        {title}
        <ChevronDown size={18} />
      </summary>
      <div className="ac-body">{children}</div>
    </details>
  );
}
function Rows<T extends Id>({
  path,
  empty,
  render,
  paged = true,
}: {
  path: string;
  empty: string;
  render: (row: T, refresh: () => void) => ReactNode;
  paged?: boolean;
}) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [rows, setRows] = useState<T[]>();
  const [error, setError] = useState("");
  function refresh() {
    setRevision((r) => r + 1);
  }
  useEffect(() => {
    let active = true;
    setRows(undefined);
    setError("");
    const url = paged
      ? path + (path.includes("?") ? "&" : "?") + "page=" + page + "&limit=10"
      : path;
    api<T[]>(url)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((e) => {
        if (active) setError(failure(e));
      });
    return () => {
      active = false;
    };
  }, [page, path, paged, revision]);
  return (
    <div className="ac-records">
      {error ? (
        <Notice note={{ error: true, message: error }} />
      ) : !rows ? (
        <p role="status">Loading…</p>
      ) : !rows.length ? (
        <p>{page > 1 ? "No more records." : empty}</p>
      ) : (
        rows.map((row) => (
          <article key={row.id}>{render(row, refresh)}</article>
        ))
      )}
      <div className="ac-actions">
        <button type="button" className="ac-link" onClick={refresh}>
          <RefreshCcw size={14} /> Refresh
        </button>
        {paged && (page > 1 || rows?.length === 10) && (
          <div className="ac-group">
            <button
              className="ac-text"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            <span>Page {page}</span>
            <button
              className="ac-text"
              disabled={page >= 1000 || rows?.length !== 10}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

type Line = {
  quantity: number;
  snapshot: {
    name?: string;
    sku?: string;
    size?: string;
    colour?: string;
    base?: number;
    cgst?: number;
    sgst?: number;
    igst?: number;
    discount?: number;
    total: number;
  };
};
type Purchase = {
  business?: string;
  gstin?: string;
  items?: Line[];
  shipping?: number;
  total?: number;
  address?: Address;
};
type Invoice = RecordDate & {
  number: string;
  orderId: string;
  kind: string;
  snapshot: Purchase;
};
type Order = RecordDate & {
  status: string;
  paymentState: string;
  fulfilment: string;
  businessId: string;
  total: number;
  expires: string;
  snapshot: Purchase;
  OrderItemorderRows: (Line & Id & { delivered: number; claimed: number })[];
};
function AddressLine({ address }: { address: Address }) {
  return (
    <p>
      {address.street}, {address.city}, {stateName(address.state)} {address.pin}
    </p>
  );
}
function ItemLine({ line }: { line: Line }) {
  const s = line.snapshot;
  return (
    <div className="ac-row">
      <div>
        <strong>{s.name ?? "Replacement garment"}</strong>
        <p>{[s.colour, s.size, s.sku].filter(Boolean).join(" · ")}</p>
      </div>
      <div className="ac-end">
        <strong>{price(s.total)}</strong>
        <p>{line.quantity} units</p>
      </div>
    </div>
  );
}
function Totals({ snapshot }: { snapshot: Purchase }) {
  const sum = (name: "cgst" | "sgst" | "igst" | "base" | "discount") =>
    snapshot.items?.reduce((value, i) => value + (i.snapshot[name] ?? 0), 0) ??
    0;
  const fields: [string, number][] = [
    ["Net merchandise", sum("base")],
    ["CGST", sum("cgst")],
    ["SGST", sum("sgst")],
    ["IGST", sum("igst")],
    ["Shipping", snapshot.shipping ?? 0],
  ];
  return (
    <>
      {snapshot.items && (
        <div className="ac-totals">
          {sum("discount") > 0 && (
            <p>Coupon savings of {price(sum("discount"))} included</p>
          )}
          {fields
            .filter(([, value]) => value > 0)
            .map(([label, value]) => (
              <div className="ac-row" key={label}>
                <span>{label}</span>
                {price(value)}
              </div>
            ))}
          <div className="ac-row">
            <strong>Order total</strong>
            <strong>{price(snapshot.total ?? 0)}</strong>
          </div>
        </div>
      )}
      {snapshot.address && (
        <div>
          <span className="ac-overline">Ship to</span>
          <AddressLine address={snapshot.address} />
        </div>
      )}
    </>
  );
}
function OrderDetail({
  order,
  me,
  refresh,
  notify,
}: {
  order: Order;
  me: Me;
  refresh: () => void;
  notify: (s: string) => void;
}) {
  const pending = order.status === "PENDING";

  return (
    <>
      <div className="ac-row">
        <div>
          <strong>Order #{order.id.slice(0, 8).toUpperCase()}</strong>
          <p>
            {date(order.createdAt)} · {readable(order.status)}
          </p>
        </div>
        <div className="ac-end">
          <strong>{price(order.total)}</strong>
          <p>
            {readable(order.paymentState)} {pending ? "payment" : ""}
          </p>
        </div>
      </div>
      {order.paymentState === "PAID" && <InvoiceDownload orderId={order.id} />}
      <Expand title={"Order details · " + readable(order.fulfilment)}>
        <p className="ac-ref">Reference {order.id}</p>
        {order.OrderItemorderRows.map((line) => {
          const available = line.delivered - line.claimed;
          return (
            <div className="ac-line" key={line.id}>
              <ItemLine line={line} />
              {line.delivered > 0 && (
                <p>
                  {line.delivered} delivered
                  {line.claimed ? " · " + line.claimed + " claimed" : ""}
                </p>
              )}
              {available > 0 && (
                <Expand title="Report an issue">
                  <Submit
                    label="Submit claim"
                    confirmation="Submit this claim for review?"
                    action={async (data) => {
                      const claim = await api<Id>("/claims", {
                        itemId: line.id,
                        quantity: Number(data.get("quantity")),
                        reason: text(data, "reason"),
                      });
                      notify("Claim submitted. Reference " + claim.id);
                      refresh();
                    }}
                  >
                    <label className="ac-field">
                      Reason
                      <select name="reason" required>
                        <option value="DEFECT">Defective item</option>
                        <option value="INCORRECT">Wrong item</option>
                        <option value="MISSING">Missing quantity</option>
                      </select>
                    </label>
                    <label className="ac-field">
                      Units
                      <input
                        name="quantity"
                        type="number"
                        required
                        min={1}
                        max={available}
                        defaultValue={1}
                      />
                    </label>
                  </Submit>
                </Expand>
              )}
            </div>
          );
        })}
        <Totals snapshot={order.snapshot} />
        {pending && (
          <>
            {Date.parse(order.expires) > Date.now() ? (
              <OrderPayment me={me} order={order} />
            ) : (
              <p>
                The payment window has closed. Refresh to see the latest status.
              </p>
            )}
            <Submit
              label="Cancel order"
              confirmation="Cancel this order and release the reserved stock?"
              action={async () => {
                await api("/orders/cancel", { orderId: order.id });
                notify("Order cancelled.");
                refresh();
              }}
            />
          </>
        )}
      </Expand>
    </>
  );
}
function InvoiceDownload({ orderId }: { orderId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function download() {
    setBusy(true);
    setError("");
    try {
      const file = await api<{ filename: string; base64: string }>(
        "/invoices/download",
        { orderId },
      );
      const bytes = Uint8Array.from(atob(file.base64), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(
        new Blob([bytes], { type: "application/pdf" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = file.filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ac-actions">
      <button
        type="button"
        className="ac-secondary"
        disabled={busy}
        onClick={download}
      >
        {busy ? "Preparing PDF…" : "Download invoice (PDF)"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function Invoices({ id }: { id: string }) {
  return (
    <Rows<Invoice>
      path={"/invoices?businessId=" + id}
      empty="Issued invoices will appear here."
      render={(invoice) => (
        <>
          <div className="ac-row">
            <div>
              <strong>Invoice {invoice.number}</strong>
              <p>
                {date(invoice.createdAt)} · {readable(invoice.kind)}
              </p>
            </div>
            <strong>{price(invoice.snapshot.total ?? 0)}</strong>
          </div>
          <InvoiceDownload orderId={invoice.orderId} />
          <Expand title="View details">
            <p>Order {invoice.orderId}</p>
            <strong>{invoice.snapshot.business}</strong>
            {invoice.snapshot.gstin && <p>GSTIN {invoice.snapshot.gstin}</p>}
            {invoice.snapshot.items?.map((line, i) => (
              <ItemLine key={i} line={line} />
            ))}
            <Totals snapshot={invoice.snapshot} />
          </Expand>
        </>
      )}
    />
  );
}

type Scope = { id: string; owner: boolean };
type Offer = Id & {
  version: number;
  expires: string;
  status: string;
  snapshot: {
    terms: string;
    lines: { variantId: string; quantity: number; price: number }[];
  };
};
type Rfq = RecordDate & {
  details: Record<string, string>;
  status: string;
  QuoterfqRows: Offer[];
};
function Quotes({ id, owner }: Scope) {
  const [revision, renew] = useState(0);
  return (
    <>
      <Expand title="Request a quote">
        <Submit
          label="Request quote"
          action={async (data) => {
            await api("/rfqs", {
              businessId: id,
              details: {
                product: text(data, "product"),
                quantity: text(data, "quantity"),
                requirements: text(data, "requirements"),
              },
            });
            renew((v) => v + 1);
            return "Quote request submitted.";
          }}
        >
          <label className="ac-field">
            Garment or SKU
            <input name="product" maxLength={180} required />
          </label>
          <label className="ac-field">
            Quantity
            <input type="number" name="quantity" min={1} required />
          </label>
          <label className="ac-field">
            Requirements
            <textarea
              name="requirements"
              maxLength={180}
              placeholder="Sizes, colours, fabric and delivery timeline"
              required
            />
          </label>
        </Submit>
      </Expand>
      <Rows<Rfq>
        key={revision}
        path={"/rfqs?businessId=" + id}
        empty="You haven’t requested a quote for this business yet."
        render={(record, refresh) => (
          <>
            <div className="ac-row">
              <strong>
                {record.details.product ?? "Request #" + record.id.slice(0, 8)}
              </strong>
              <span>{readable(record.status)}</span>
            </div>
            <p>
              {date(record.createdAt)}{" "}
              {record.details.quantity &&
                " · " + record.details.quantity + " units"}
            </p>
            <p>{record.details.requirements}</p>
            {record.QuoterfqRows.map((quote) => (
              <Expand
                key={quote.id}
                title={
                  "Offer " + quote.version + " · " + readable(quote.status)
                }
              >
                <p>{quote.snapshot.terms}</p>
                {quote.snapshot.lines.map((line, i) => (
                  <div className="ac-row" key={i}>
                    <div>
                      <strong>
                        {line.quantity} × {price(line.price)}
                      </strong>
                      <p className="ac-ref">Variant {line.variantId}</p>
                    </div>
                    <strong>{price(line.quantity * line.price)}</strong>
                  </div>
                ))}
                <p>Expires {time(quote.expires)}</p>
                {quote.status === "OFFERED" &&
                  Date.parse(quote.expires) > Date.now() &&
                  owner && (
                    <div className="ac-actions">
                      {[true, false].map((accept) => (
                        <Submit
                          key={String(accept)}
                          label={accept ? "Accept offer" : "Decline offer"}
                          confirmation={
                            accept
                              ? "Accept this quotation? This closes your request."
                              : "Decline this quotation and close the request?"
                          }
                          action={async () => {
                            await api("/quotes/decision", {
                              quoteId: quote.id,
                              accept,
                            });
                            refresh();
                          }}
                        />
                      ))}
                    </div>
                  )}
              </Expand>
            ))}
          </>
        )}
      />
    </>
  );
}

type Custom = RecordDate & {
  kind: string;
  status: string;
  specification: {
    quantity: number;
    notes: string;
    total: number;
    terms: { days: number };
  };
};
function Artwork({
  row,
  owner,
  refresh,
}: {
  row: Custom;
  owner: boolean;
  refresh: () => void;
}) {
  const [version, setVersion] = useState<number>();
  const [preview, setPreview] = useState("");
  return (
    <Expand title="Artwork">
      <Submit
        label="Upload artwork"
        action={async (data) => {
          const image = data.get("artwork");
          if (
            !(image instanceof File) ||
            image.size > 90000 ||
            !["image/jpeg", "image/webp", "image/png"].includes(image.type)
          )
            throw Error("Choose a PNG, WebP or JPEG file up to 90 KB.");
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve(String(reader.result).split(",")[1] ?? "");
            reader.onerror = () => reject(Error("Unable to read this file."));
            reader.readAsDataURL(image);
          });
          const asset = await api<Id>("/images", { base64 });
          const art = await api<{ version: number }>(
            "/customizations/artwork",
            { customizationId: row.id, assetId: asset.id },
          );
          setVersion(art.version);
          setPreview("data:" + image.type + ";base64," + base64);
          return "Uploaded version " + art.version + ".";
        }}
      >
        <label className="ac-field">
          JPEG, WebP or PNG up to 90 KB
          <input
            type="file"
            name="artwork"
            accept="image/jpeg,image/webp,image/png"
            required
          />
        </label>
      </Submit>
      {version && (
        <img
          className="ac-artwork"
          src={preview}
          alt={"Your uploaded artwork, version " + version}
        />
      )}
      {owner && (row.status === "REVIEW" || version) && (
        <Submit
          key={version ?? 0}
          label="Approve artwork"
          confirmation="Approve this artwork version for production?"
          action={async (data) => {
            await api("/customizations/approve", {
              customizationId: row.id,
              version: Number(data.get("version")),
            });
            refresh();
          }}
        >
          <label className="ac-field">
            Reviewed version number
            <input
              name="version"
              type="number"
              min={1}
              required
              defaultValue={version}
            />
          </label>
          <label className="ac-check">
            <input type="checkbox" required />I have reviewed this exact
            version.
          </label>
        </Submit>
      )}
    </Expand>
  );
}
function Customizations({ id, owner }: Scope) {
  const [revision, renew] = useState(0);
  return (
    <>
      <Expand title="Request customization">
        <p>
          Request an estimate for your brand. Availability and minimum
          quantities depend on the service.
        </p>
        <Submit
          label="Submit request"
          action={async (data) => {
            await api("/customizations", {
              businessId: id,
              kind: text(data, "kind"),
              quantity: Number(data.get("quantity")),
              notes: text(data, "notes"),
            });
            renew((v) => v + 1);
            return "Request received. Open the estimate to upload artwork.";
          }}
        >
          <label className="ac-field">
            Service
            <select name="kind">
              {[
                "NECK_LABEL",
                "HANG_TAG",
                "PRINT",
                "EMBROIDERY",
                "PACKAGING",
              ].map((k) => (
                <option key={k} value={k}>
                  {readable(k)}
                </option>
              ))}
            </select>
          </label>
          <label className="ac-field">
            Quantity
            <input name="quantity" type="number" min={1} max={10000} required />
          </label>
          <label className="ac-field">
            Notes
            <textarea
              name="notes"
              placeholder="Garment, branding and placement"
              required
              maxLength={180}
            />
          </label>
        </Submit>
      </Expand>
      <Rows<Custom>
        key={revision}
        path={"/customizations?businessId=" + id}
        empty="Your customization requests will appear here."
        render={(row, refresh) => (
          <>
            <div className="ac-row">
              <strong>
                {readable(row.kind)} · {row.specification.quantity} units
              </strong>
              <span>{readable(row.status)}</span>
            </div>
            <p>{row.specification.notes}</p>
            <p>
              Estimate {price(row.specification.total)} ·{" "}
              {row.specification.terms.days} days
            </p>
            {["REQUESTED", "REVIEW"].includes(row.status) && (
              <Artwork row={row} owner={owner} refresh={refresh} />
            )}
          </>
        )}
      />
    </>
  );
}

function Orders({ me, id }: { me: Me; id: string }) {
  const [notice, setNotice] = useState("");
  return (
    <>
      {notice && <Notice note={{ message: notice }} />}
      <Rows<Order>
        path={"/orders?businessId=" + id}
        empty="You haven’t placed an order with this business yet."
        render={(order, refresh) => (
          <OrderDetail
            order={order}
            refresh={refresh}
            me={me}
            notify={setNotice}
          />
        )}
      />
    </>
  );
}
function Addresses({ id }: { id: string }) {
  const [revision, renew] = useState(0);
  const [adding, setAdding] = useState(false);
  return (
    <>
      {adding ? (
        <AddressForm
          businessId={id}
          onSaved={() => {
            setAdding(false);
            renew((r) => r + 1);
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <button className="ac-secondary" onClick={() => setAdding(true)}>
          Add address
        </button>
      )}
      <Rows<Address>
        key={revision}
        path={"/addresses?businessId=" + id}
        empty="Add your first shipping address to prepare for checkout."
        render={(address) => <AddressLine address={address} />}
      />
    </>
  );
}
type AccountProps = {
  me: Me;
  onUpdate: () => Promise<void>;
  onLogout: () => void;
};
function Profile({ me, onUpdate }: Pick<AccountProps, "me" | "onUpdate">) {
  const [mobile, setMobile] = useState("");
  return (
    <>
      <div className="ac-row">
        <strong>{me.email}</strong>
        {me.verified ? (
          <span className="ac-checked">
            <Check size={16} /> Verified
          </span>
        ) : (
          <span>Unverified</span>
        )}
      </div>
      {!me.verified && (
        <Submit
          label="Verify email"
          action={async (data) => {
            await api("/auth/verify", { code: text(data, "code") });
            await onUpdate();
          }}
        >
          <Challenge target={me.email} purpose="verify" />
        </Submit>
      )}
      <div className="ac-row">
        <strong>{me.mobile ?? "No mobile number"}</strong>
        {me.mobile && (
          <span className="ac-checked">
            <Check size={16} /> Verified
          </span>
        )}
      </div>
      <Expand title={me.mobile ? "Change mobile number" : "Add mobile number"}>
        <Submit
          label="Verify mobile number"
          action={async (data) => {
            await api("/auth/verify", { mobile, code: text(data, "code") });
            setMobile("");
            await onUpdate();
            return "Mobile number verified.";
          }}
        >
          <label className="ac-field">
            Mobile with country code
            <input
              type="tel"
              value={mobile}
              required
              pattern="\+[1-9][0-9]{7,14}"
              placeholder="+919876543210"
              onChange={(e) => setMobile(e.target.value.replace(/\s/g, ""))}
            />
          </label>
          <Challenge key={mobile} target={mobile} purpose="verify" />
        </Submit>
      </Expand>
    </>
  );
}
function Business({
  me,
  onUpdate,
  id,
  owner,
}: Pick<AccountProps, "me" | "onUpdate"> & Scope) {
  const current = me.MemberuserRows.find((m) => m.business.id === id);
  const [created, setCreated] = useState(false);
  return (
    <>
      {current && (
        <div className="ac-row">
          <div>
            <strong>{current.business.name}</strong>
            <p>{owner ? "Business owner" : "Member"}</p>
          </div>
          <span>
            {current.business.approved ? "Approved" : "Pending approval"}
          </span>
        </div>
      )}
      {current && (
        <div className="ac-actions">
          <a className="ac-text" href="#addresses">
            Manage shipping addresses
          </a>
          <a className="ac-link" href="#quotes">
            Request a quote <ArrowRight size={14} />
          </a>
        </div>
      )}
      {owner && (
        <Expand title="Add team member">
          <p>
            Enter the verified email of an existing buyer. They’ll have access
            to this business’s orders and addresses.
          </p>
          <Submit
            label="Add member"
            confirmation="Grant access to this business?"
            action={async (data) => {
              await api("/members", {
                businessId: id,
                email: text(data, "email"),
              });
              return "Business access granted.";
            }}
          >
            <label className="ac-field">
              Email address
              <input type="email" name="email" required maxLength={180} />
            </label>
          </Submit>
        </Expand>
      )}
      <Expand
        title={id ? "Register another business" : "Register your business"}
        open={!id}
      >
        <p>
          Use your business or brand name. You can add a shipping address once
          registered.
        </p>
        <Submit
          label={created ? "Refresh account" : "Register business"}
          action={async (data) => {
            if (!created) {
              const gstin = text(data, "gstin").toUpperCase();
              const business = await api<Id>("/businesses", {
                name: text(data, "name"),
                ...(gstin ? { gstin } : {}),
              });
              setCreated(true);
              selectBusiness(business.id);
            }
            await onUpdate();
            setCreated(false);
            return "Business added.";
          }}
        >
          <label className="ac-field">
            Business name
            <input
              name="name"
              autoComplete="organization"
              disabled={created}
              maxLength={180}
              required
              pattern=".*\S.*"
            />
          </label>
          <label className="ac-field">
            GSTIN (optional)
            <input
              type="text"
              name="gstin"
              disabled={created}
              maxLength={15}
              pattern="[0-9a-zA-Z]{15}"
              title="15 letters and digits"
            />
          </label>
        </Submit>
      </Expand>
    </>
  );
}
function Security({ onLogout }: Pick<AccountProps, "onLogout">) {
  return (
    <>
      <Expand title="Change password">
        <Submit
          label="Change password"
          confirmation="Changing your password signs you out everywhere. Continue?"
          action={async (data) => {
            await api("/auth/password", {
              current: String(data.get("current")),
              password: String(data.get("password")),
            });
            onLogout();
          }}
        >
          <Password name="current" label="Current password" />
          <Password fresh label="New password" />
        </Submit>
      </Expand>
      <h3>Active sessions</h3>
      <Rows<RecordDate & { expires: string }>
        path="/sessions"
        paged={false}
        empty="No active sessions."
        render={(session, refresh) => (
          <div className="ac-row">
            <div>
              <strong>Signed in {time(session.createdAt)}</strong>
              <p>Expires {time(session.expires)}</p>
            </div>
            <Submit
              label="Revoke"
              confirmation="End this session? You may be signed out on this device."
              action={async () => {
                await api("/auth/logout", { sessionId: session.id });
                refresh();
              }}
            />
          </div>
        )}
      />
      <button
        className="ac-secondary"
        onClick={() => {
          if (window.confirm("Sign out on all your devices?")) onLogout();
        }}
      >
        Sign out everywhere
      </button>
    </>
  );
}

const tabs = [
  { key: "business", label: "Business", Icon: Building2 },
  { key: "orders", label: "Orders", Icon: Package },
  { key: "quotes", label: "Quotes", Icon: FileText },
  { key: "customization", label: "Customization", Icon: Palette },
  { key: "invoices", label: "Invoices", Icon: ReceiptText },
  { key: "addresses", label: "Addresses", Icon: MapPin },
  { key: "profile", label: "Profile", Icon: UserRound },
  { key: "notifications", label: "Notifications", Icon: Bell },
  { key: "security", label: "Security", Icon: ShieldCheck },
];
export default function Account({ me, onUpdate, onLogout }: AccountProps) {
  const [hash, setHash] = useState(() => window.location.hash.slice(1));
  const { note, run, busy } = useAction();
  const id = businessId(me);
  const active = me.MemberuserRows.find((m) => m.business.id === id);
  const owner = !!active?.owner;
  const tab =
    tabs.find((t) => t.key === hash) ??
    tabs.find((t) => t.key === (id ? "orders" : "business"))!;
  const { Icon } = tab;
  useEffect(() => {
    function read() {
      setHash(window.location.hash.slice(1));
    }
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  function pane() {
    switch (tab.key) {
      case "profile":
        return <Profile me={me} onUpdate={onUpdate} />;
      case "business":
        return <Business me={me} onUpdate={onUpdate} id={id} owner={owner} />;
      case "security":
        return <Security onLogout={onLogout} />;
      case "notifications":
        return (
          <Rows<RecordDate & { kind: string; body?: { orderId?: string } }>
            path="/notifications"
            empty="You’re up to date."
            render={(n) => (
              <div className="ac-row">
                <strong>
                  {readable(n.kind)}
                  {n.body?.orderId &&
                    " · #" + n.body.orderId.slice(0, 8).toUpperCase()}
                </strong>
                <p>{time(n.createdAt)}</p>
              </div>
            )}
          />
        );
    }
    if (!active)
      return (
        <>
          <p>Register a business to access {tab.label.toLowerCase()}.</p>
          <button
            className="ac-primary"
            onClick={() => {
              window.location.hash = "business";
            }}
          >
            Set up your business <ArrowRight size={16} />
          </button>
        </>
      );
    switch (tab.key) {
      case "orders":
        return <Orders me={me} id={id} />;
      case "quotes":
        return <Quotes id={id} owner={owner} />;
      case "addresses":
        return <Addresses id={id} />;
      case "invoices":
        return <Invoices id={id} />;
      case "customization":
        return <Customizations id={id} owner={owner} />;
    }
  }
  return (
    <div className="account ac-shell">
      <header className="ac-heading">
        <div>
          <p className="ac-overline">My account</p>
          <h1>{me.name}</h1>
        </div>
        {active && (
          <label className="ac-field">
            Selected business
            <select
              value={id}
              disabled={busy}
              onChange={(e) => {
                const next = e.target.value;
                void run(async () => {
                  selectBusiness(next);
                  await onUpdate();
                });
              }}
            >
              {me.MemberuserRows.map(({ business }) => (
                <option key={business.id} value={business.id}>
                  {business.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <Notice note={note} />
      </header>
      <div className="ac-layout">
        <nav aria-label="Account sections" className="ac-nav">
          {tabs.map(({ key, label, Icon }) => (
            <a
              key={key}
              href={"#" + key}
              aria-current={tab.key === key ? "page" : undefined}
            >
              <Icon size={17} />
              {label}
            </a>
          ))}
          <button type="button" onClick={onLogout}>
            <LogOut size={17} />
            Sign out
          </button>
        </nav>
        <section
          key={tab.key + id}
          className="ac-pane"
          aria-labelledby="ac-panel-title"
        >
          <h2 id="ac-panel-title">
            <Icon size={24} />
            {tab.label}
          </h2>
          {pane()}
        </section>
      </div>
      <p className="ac-foot">
        <LockKeyhole size={14} /> Signed in as {me.email}
      </p>
    </div>
  );
}
