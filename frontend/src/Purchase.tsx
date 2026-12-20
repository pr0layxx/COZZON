import { useEffect, useState } from "react";
import {
  ArrowRight,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Phone,
} from "lucide-react";
import { api } from "./api";
import {
  asset,
  validate,
  money,
  unit,
  type Product,
  type Counts,
  cartLines,
} from "./catalog";
type Guide = {
  availability: { variantId: string; available: number }[];
  tiers: { minimum: number; price: number; variantId: string | null }[];
};
const sizes = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
type Change = (c: Counts) => Promise<void>;
function Stepper({
  n,
  set,
  label,
  max = 10000,
}: {
  n: number;
  set: (n: number) => void;
  label: string;
  max?: number;
}) {
  return (
    <div className="stepper">
      <button
        aria-label={"Decrease " + label}
        disabled={n <= 0}
        onClick={() => set(n - 1)}
      >
        <Minus size={14} />
      </button>
      <input
        value={n || ""}
        placeholder="0"
        aria-label={label}
        inputMode="numeric"
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          if (/^\d{0,5}$/.test(e.target.value))
            set(Math.min(Number(e.target.value), max));
        }}
      />
      <button
        aria-label={"Increase " + label}
        disabled={n >= max}
        onClick={() => set(n + 1)}
      >
        <Plus size={14} />
      </button>
    </div>
  );
}
export function Detail({
  product: p,
  saved,
  toggle,
  counts,
  update,
}: {
  product: Product;
  saved: boolean;
  toggle: () => void;
  counts: Counts;
  update: Change;
}) {
  const [guide, setGuide] = useState<Guide>();
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const [flat, switchImage] = useState(false);
  const [values, set] = useState<Counts>(
    Object.fromEntries(
      p.VariantproductRows.map((v) => [v.id, counts[v.id] || 0]),
    ),
  );
  useEffect(() => {
    api<Guide>("/products/availability?productId=" + p.id)
      .then(setGuide)
      .catch((e) => warn(e.message));
  }, [p.id]);
  const variants = p.VariantproductRows;
  const colours = [...new Set(variants.map((v) => v.colour))];
  const [tone, choose] = useState(colours[0]);
  const tier = guide?.tiers.filter((t) => !t.variantId);
  const total = Object.values(values).reduce((a, b) => a + b, 0);
  const valid = validate(p, values);
  const adding = variants.some((v) => counts[v.id] > 0);
  const current = variants
    .filter((v) => v.colour === tone)
    .sort((a, b) => sizes.indexOf(a.size) - sizes.indexOf(b.size));
  const available = (id: string) =>
    guide?.availability.find((x) => x.variantId === id)?.available;
  async function submit() {
    wait(true);
    try {
      await update({ ...counts, ...values });
      location.assign("/cart");
    } catch (e) {
      warn((e as Error).message);
      wait(false);
    }
  }
  return (
    <section className="wrap subpage">
      <div className="crumb">
        <a href="/">Home</a> / <a href="/shop">Shop</a> / {p.name}
      </div>
      <div className="detail">
        <div>
          <img
            className="focus-shot"
            src={asset(p, flat)}
            alt={p.name + " in " + colours[0]}
          />
          <div className="thumbs">
            {[false, true].map((b) => (
              <button
                key={String(b)}
                aria-label={b ? "Garment detail" : "On model"}
                aria-pressed={flat === b}
                onClick={() => switchImage(b)}
              >
                <img alt="" src={asset(p, b)} />
              </button>
            ))}
            <small>Shown in {colours[0]}</small>
          </div>
        </div>
        <div>
          <div className="section-head">
            <h1>{p.name}</h1>
            <button
              className="icon"
              onClick={toggle}
              aria-label="Save style"
              aria-pressed={saved}
            >
              <Heart fill={saved ? "#480001" : "none"} />
            </button>
          </div>
          <p>
            {Object.entries(p.attributes)
              .map(([key, val]) => (key === "gsm" ? val + " GSM" : String(val)))
              .join(" · ")}
          </p>
          <h3>
            {money(unit(p))}{" "}
            <small>/ piece {p.inclusive ? "incl. GST" : "+ GST"}</small>
          </h3>
          {!!tier?.length && (
            <div className="price-table">
              {[{ minimum: p.moq, price: unit(p) }, ...tier].map((t, i) => (
                <div key={i}>
                  <small>{t.minimum}+ pieces</small>
                  <strong>{money(t.price)}</strong>
                </div>
              ))}
            </div>
          )}
          <h4>Build your order</h4>
          <p>
            Minimum {p.moq} pieces{" "}
            {p.mix ? "across sizes and colours" : "per variant"}.
          </p>
          <div className="tabs">
            {colours.map((c) => (
              <button
                key={c}
                onClick={() => choose(c)}
                aria-pressed={tone === c}
              >
                {c}
              </button>
            ))}
          </div>
          {current.map((v) => (
            <div className="size-line" key={v.id}>
              <strong>{v.size}</strong>
              <small>
                {available(v.id) == null
                  ? "Checking stock…"
                  : available(v.id)
                    ? available(v.id) + " available"
                    : "Out of stock"}
              </small>
              <Stepper
                n={values[v.id]}
                label={v.colour + " size " + v.size}
                set={(n) => set({ ...values, [v.id]: n })}
                max={available(v.id) ?? 0}
              />
            </div>
          ))}
          <div className="details-sum">
            <b>{total} pieces</b>
            <small>{valid || "Final pricing at checkout"}</small>
          </div>
          {error && <p role="alert">{error}</p>}
          <button
            className="btn wide"
            disabled={!!valid || busy || !guide}
            onClick={submit}
          >
            <ShoppingBag size={18} />
            {busy ? "Saving…" : adding ? "Update bag" : "Add to bag"}
          </button>
          <a className="text-link" href={"/consultation?product=" + p.id}>
            <Phone />
            Discuss this style with our team
          </a>
        </div>
      </div>
    </section>
  );
}
export function Cart({
  counts,
  products,
  update,
}: {
  counts: Counts;
  products: Product[];
  update: Change;
}) {
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const lines = cartLines(products, counts);
  async function replace(c: Counts) {
    wait(true);
    warn("");
    try {
      await update(c);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const groups = products.filter((p) =>
    p.VariantproductRows.some((v) => counts[v.id] > 0),
  );
  const invalid = groups.some((p) => !!validate(p, counts));
  const missing = Object.keys(counts).filter(
    (id) => counts[id] && !lines.some((l) => l.variantId === id),
  );
  return (
    <section className="wrap subpage">
      <h1>Shopping bag</h1>
      {error && <p role="alert">{error}</p>}
      {missing.length > 0 && (
        <p role="alert">
          Some variants are unavailable.{" "}
          <button
            className="text-link"
            onClick={() =>
              replace(
                Object.fromEntries(lines.map((l) => [l.variantId, l.quantity])),
              )
            }
          >
            Remove unavailable pieces
          </button>
        </p>
      )}
      {!lines.length ? (
        <div className="empty">
          <ShoppingBag size={38} />
          <h2>Your bag is empty</h2>
          <a className="btn" href="/shop">
            Shop collection <ArrowRight />
          </a>
        </div>
      ) : (
        <div className="basket">
          <fieldset disabled={busy}>
            {groups.map((p) => (
              <div key={p.id} className="bag-item">
                <img src={asset(p, true)} alt="" />
                <div>
                  <a href={"/products/" + p.slug}>
                    <h3>{p.name}</h3>
                  </a>
                  {lines
                    .filter((l) => l.slug === p.slug)
                    .map((l) => (
                      <div key={l.variantId} className="size-line">
                        <span>
                          {l.colour} · {l.size}
                        </span>
                        <Stepper
                          label={l.name + " " + l.colour + " " + l.size}
                          n={l.quantity}
                          set={(n) => replace({ ...counts, [l.variantId]: n })}
                        />
                        <strong>{money(l.price * l.quantity)}</strong>
                        <button
                          aria-label={"Remove " + l.colour + " " + l.size}
                          onClick={() =>
                            replace({ ...counts, [l.variantId]: 0 })
                          }
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    ))}
                  {validate(p, counts) && (
                    <p role="alert">{validate(p, counts)}</p>
                  )}
                  <a className="text-link" href={"/products/" + p.slug}>
                    Edit sizes &amp; colours
                  </a>
                </div>
              </div>
            ))}
          </fieldset>
          <aside>
            <h2>Order summary</h2>
            <div className="details-sum">
              <span>{lines.reduce((a, b) => a + b.quantity, 0)} pieces</span>
              <b>
                {money(lines.reduce((a, b) => a + b.quantity * b.price, 0))}
              </b>
            </div>
            <p>
              Base prices shown. Volume discounts, shipping and tax are
              calculated at checkout.
            </p>
            <button
              className="btn wide"
              disabled={invalid || busy || !!missing.length}
              onClick={() => location.assign("/checkout")}
            >
              Checkout <ArrowRight size={17} />
            </button>
            <a href="/shop" className="text-link">
              Continue shopping
            </a>
          </aside>
        </div>
      )}
    </section>
  );
}
