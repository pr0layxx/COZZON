import { useState, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Heart,
  Layers3,
  Menu,
  PackageOpen,
  Phone,
  Search,
  ShoppingBag,
  Tag,
  UserRound,
  X,
  Check,
  Headset,
} from "lucide-react";
import { type Me } from "./api";
import {
  asset,
  categoryName,
  money,
  unit,
  type Product,
  type Category,
} from "./catalog";
export type StoreProps = {
  products: Product[];
  categories: Category[];
  wishlist: string[];
  toggle: (p: Product) => void;
};
export const nameLink = (p: Product) => "/products/" + p.slug;
const query = new URLSearchParams(location.search);
const categoryPath = (c: Category) =>
  "/shop?category=" + encodeURIComponent(c.slug);
export const Logo = () => (
  <a href="/" className="logo" aria-label="Cozzno home">
    COZZNO<sup>™</sup>
  </a>
);
export function Header({
  categories,
  me,
  qty,
  saved,
}: {
  categories: Category[];
  me: Me | null;
  qty: number;
  saved: number;
}) {
  const [open, set] = useState("");
  const toggle = (s: string) => set(open === s ? "" : s);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") set("");
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const nav = (
    <>
      <a href="/shop">Shop all</a>
      {categories.map((c) => (
        <a key={c.id} href={categoryPath(c)}>
          {categoryName(c)}
        </a>
      ))}
    </>
  );
  const links = (
    <>
      <a href="/white-label">White label</a>
      <a href="/how-it-works">How it works</a>
      <a href="/consultation">Free consultation</a>
    </>
  );
  return (
    <header className="site-head">
      <div className="notice">
        Wholesale orders from 10 pieces <span /> Mix sizes &amp; colours
      </div>
      <div className="wrap head-row">
        <button
          className="mobile icon"
          aria-label="Open navigation"
          aria-expanded={open === "mobile"}
          onClick={() => toggle("mobile")}
        >
          {open === "mobile" ? <X /> : <Menu />}
        </button>
        <Logo />
        <nav>
          <button
            onClick={() => toggle("menu")}
            aria-expanded={open === "menu"}
          >
            Shop <ChevronDown size={15} />
          </button>
          {links}
        </nav>
        <div className="head-tools">
          <button
            className="icon"
            onClick={() => toggle("search")}
            aria-expanded={open === "search"}
            aria-label="Search"
          >
            <Search />
          </button>
          <a
            className="icon saved-icon"
            href="/wishlist"
            aria-label={"Wishlist, " + saved + " items"}
          >
            <Heart fill={saved ? "#480001" : "none"} />
          </a>
          <a
            className="icon"
            href={me ? "/account" : "/login"}
            aria-label={me ? "My account" : "Sign in"}
          >
            <UserRound />
            {me && <span className="online" />}
          </a>
          <a
            className="icon"
            href="/cart"
            aria-label={"Shopping bag, " + qty + " pieces"}
          >
            <ShoppingBag />
            {qty > 0 && <small>{qty}</small>}
          </a>
        </div>
      </div>
      {open && (
        <>
          <button
            className="scrim"
            aria-label="Close menu"
            onClick={() => set("")}
          />
          <div className="head-pop">
            <div className="wrap">
              {open === "search" ? (
                <form action="/shop" role="search">
                  <Search />
                  <input
                    name="q"
                    aria-label="Search catalogue"
                    placeholder="Search T-shirts, hoodies, fabrics…"
                    autoFocus
                    required
                    maxLength={100}
                  />
                  <button>
                    Search <ArrowRight size={17} />
                  </button>
                </form>
              ) : (
                <div className="menu-list">
                  {nav}
                  {open === "mobile" && (
                    <>
                      {links}
                      <a href="/wishlist">Wishlist</a>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </header>
  );
}
export function Hero() {
  const [slide, set] = useState(0);
  return (
    <section
      className={"hero slide" + slide}
      aria-label="Collections"
      aria-roledescription="carousel"
    >
      <picture key={slide}>
        <source
          media="(max-width: 700px)"
          srcSet={slide ? "/label-sm.webp" : "/hero-sm.webp"}
        />
        <img
          fetchPriority="high"
          src={slide ? "/label.webp" : "/hero.webp"}
          alt={
            slide
              ? "Woven neck label and hang tag on a burgundy tee"
              : "Models in an ivory oversized tee and a burgundy hoodie"
          }
        />
      </picture>
      <div className="wrap hero-in">
        <div className="hero-copy" aria-live="polite">
          <div className="eyebrow">
            <span />
            {slide ? "White label services" : "B2B wholesale & white label"}
          </div>
          <h1>
            {slide ? "Your label," : "Premium apparel,"}
            <br />
            <em>{slide ? "down to the detail." : "ready for your brand."}</em>
          </h1>
          <p>
            {slide
              ? "From woven neck labels to custom packaging, choose the finishing touches for your collection."
              : "Source wholesale blanks and customised apparel with low minimums and flexible bulk pricing."}
          </p>
          <div className="hero-actions">
            <a className="btn" href={slide ? "/white-label" : "/shop"}>
              {slide ? "Explore options" : "Shop collection"}{" "}
              <ArrowRight size={18} />
            </a>
            <a className="btn outline" href="/consultation">
              <Phone size={17} /> Book consultation
            </a>
          </div>
        </div>
      </div>
      <div className="slider-controls">
        <button aria-label="Previous slide" onClick={() => set(1 - slide)}>
          <ArrowLeft />
        </button>
        <button aria-label="Next slide" onClick={() => set(1 - slide)}>
          <ArrowRight />
        </button>
      </div>
    </section>
  );
}
export function Benefits() {
  return (
    <div className="benefits">
      <div className="wrap">
        {[
          [PackageOpen, "Low minimums", "Start with 10 pieces"],
          [Layers3, "Mix & match", "Combine sizes and colours"],
          [Tag, "Wholesale pricing", "Volume-based discounts"],
          [Headset, "Expert support", "Free 1-on-1 consultation"],
        ].map(([Icon, title, sub]) => (
          <div key={String(title)}>
            <Icon size={30} strokeWidth={1.5} />
            <div>
              <strong>{String(title)}</strong>
              <small>{String(sub)}</small>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
export function ProductGrid({
  items,
  toggle,
  wishlist,
}: { items: Product[] } & Pick<StoreProps, "toggle" | "wishlist">) {
  return (
    <div className="products">
      {items.map((p) => {
        const saved = wishlist.includes(p.id);
        return (
          <article key={p.id}>
            <div className="prod-img">
              <a href={nameLink(p)}>
                <img src={asset(p, true)} loading="lazy" alt={p.name} />
              </a>
              <button
                className="icon"
                aria-label={
                  (saved ? "Remove from" : "Add to") + " wishlist: " + p.name
                }
                onClick={() => toggle(p)}
                aria-pressed={saved}
              >
                <Heart size={21} fill={saved ? "#480001" : "none"} />
              </button>
            </div>
            <a href={nameLink(p)} className="prod-info">
              <h3>{p.name}</h3>
              <span>
                {[
                  p.attributes.fabric,
                  p.attributes.gsm && p.attributes.gsm + " GSM",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <strong>
                {money(unit(p))} <small>/ piece</small>
              </strong>
              <small>MOQ {p.moq}</small>
            </a>
          </article>
        );
      })}
    </div>
  );
}
export function Home({ products, categories, ...props }: StoreProps) {
  return (
    <>
      <Hero />
      <Benefits />
      <section className="wrap section">
        <div className="section-head">
          <h2>Shop by category</h2>
          <a className="text-link" href="/shop">
            View all products <ArrowUpRight />
          </a>
        </div>
        <div className="cat-grid">
          {categories.map((c) => {
            const p = products.find((p) => p.categoryId === c.id);
            return (
              <a key={c.id} href={categoryPath(c)}>
                <div>
                  <img src={asset(p)} alt="" />
                </div>
                <h3>
                  {categoryName(c)}
                  <ArrowUpRight size={19} />
                </h3>
              </a>
            );
          })}
        </div>
      </section>
      <section className="wrap section">
        <div className="section-head">
          <h2>Wholesale essentials</h2>
          <a className="text-link" href="/shop">
            Shop all <ArrowUpRight />
          </a>
        </div>
        <ProductGrid items={products.slice(0, 4)} {...props} />
      </section>
      <section className="promo">
        <div className="wrap">
          <div className="eyebrow">White label</div>
          <h2>Your brand, your way.</h2>
          <a className="btn" href="/white-label">
            Explore customisation <ArrowRight size={18} />
          </a>
        </div>
      </section>
    </>
  );
}
export function Listing({
  products,
  categories,
  wishlist,
  toggle,
  savedOnly = false,
}: StoreProps & { savedOnly?: boolean }) {
  const [q, setQ] = useState(query.get("q") || "");
  const [category, setCategory] = useState(query.get("category") || "");
  const [sort, setSort] = useState("");
  const [colour, setColour] = useState("");
  const [size, setSize] = useState("");
  const list = products.filter((p) => !savedOnly || wishlist.includes(p.id));
  const tones = Array.from(
    new Set(list.flatMap((p) => p.VariantproductRows.map((v) => v.colour))),
  );
  const sizes = Array.from(
    new Set(list.flatMap((p) => p.VariantproductRows.map((v) => v.size))),
  );
  const active = categories.find((c) => c.slug === category);
  const filtered = list.filter(
    (p) =>
      (!active || p.categoryId === active.id) &&
      [
        p.name,
        ...Object.values(p.attributes),
        ...p.VariantproductRows.map((v) => v.colour),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()) &&
      p.VariantproductRows.some(
        (v) => (!colour || v.colour === colour) && (!size || v.size === size),
      ),
  );
  if (sort)
    filtered.sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : (unit(a) - unit(b)) * (sort === "low" ? 1 : -1),
    );
  return (
    <section className="wrap subpage">
      <div className="crumb">
        <a href="/">Home</a> / {savedOnly ? "Wishlist" : "Shop"}
      </div>
      <h1>
        {savedOnly
          ? "Your wishlist"
          : active
            ? categoryName(active)
            : "All products"}{" "}
        <small>{filtered.length}</small>
      </h1>
      <div className="tabs">
        {[{ id: "", slug: "", name: "All products" }, ...categories].map(
          (c) => (
            <button
              key={c.slug}
              onClick={() => setCategory(c.slug)}
              aria-pressed={c.slug === category}
            >
              {c.slug === category && <Check size={15} />}
              {categoryName(c)}
            </button>
          ),
        )}
      </div>
      <div className="filters">
        <label>
          <Search size={18} />
          <input
            type="search"
            aria-label="Search products"
            value={q}
            placeholder="Search products"
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <select
          value={colour}
          aria-label="Colour"
          onChange={(e) => setColour(e.target.value)}
        >
          <option value="">All colours</option>
          {tones.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          value={size}
          aria-label="Size"
          onChange={(e) => setSize(e.target.value)}
        >
          <option value="">All sizes</option>
          {sizes.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Sort products"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="">Featured</option>
          <option value="low">Price: low to high</option>
          <option value="high">Price: high to low</option>
          <option value="name">Name A–Z</option>
        </select>
      </div>
      {filtered.length ? (
        <ProductGrid items={filtered} toggle={toggle} wishlist={wishlist} />
      ) : (
        <div className="empty">
          <h2>
            {savedOnly && !list.length
              ? "Save styles for later"
              : "No matching styles"}
          </h2>
          <a className="btn" href="/shop">
            View all products
          </a>
        </div>
      )}
    </section>
  );
}
export function Footer({ me }: { me: Me | null }) {
  return (
    <footer>
      <div className="wrap">
        <div>
          <Logo />
          <p>Wholesale apparel &amp; white label</p>
        </div>
        <div>
          <strong>Shop</strong>
          <a href="/shop">Products</a>
          <a href="/white-label">White label</a>
          <a href="/wishlist">Wishlist</a>
        </div>
        <div>
          <strong>Support</strong>
          <a href="/how-it-works">How it works</a>
          <a href="/consultation">Book consultation</a>
          <a href="/consultation#manage">Manage booking</a>
        </div>
        <div>
          <strong>My business</strong>
          <a href="/account">Account</a>
          <a href="/account#orders">Orders</a>
          <a href="/account#quotes">Request a quote</a>
          <a href={me?.staff ? "/admin" : "/admin#staff"}>Staff portal</a>
        </div>
      </div>
    </footer>
  );
}
