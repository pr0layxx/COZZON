import {
  lazy,
  Suspense,
  useEffect,
  useState,
  Component,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/manrope/index.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";
import { api, businessId, ApiError, type Me } from "./api";
import {
  loadAll,
  read,
  cartLines,
  photoOrder,
  type Product,
  type Category,
  type Counts,
} from "./catalog";
import { Home, Listing, Header, Footer } from "./Store";
const Login = lazy(() =>
  import("./Account").then((m) => ({ default: m.Login })),
);
const Account = lazy(() => import("./Account"));
const Admin = lazy(() => import("./Admin"));
const Checkout = lazy(() => import("./Checkout"));
const Consult = lazy(() => import("./Consult"));
const Info = lazy(() => import("./Consult").then((m) => ({ default: m.Info })));
const Cart = lazy(() =>
  import("./Purchase").then((m) => ({ default: m.Cart })),
);
const Detail = lazy(() =>
  import("./Purchase").then((m) => ({ default: m.Detail })),
);
const path = location.pathname.replace(/\/$/, "") || "/";
const Loading = () => (
  <div role="status" className="empty">
    Loading…
  </div>
);
class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="empty">
        This page couldn’t load.{" "}
        <a className="text-link" href="/">
          Back to home
        </a>
      </div>
    ) : (
      this.props.children
    );
  }
}
type Bag = { id?: string; token?: string; version: number; counts: Counts };
const blank: Bag = { counts: {}, version: 0 };
const guestKey = "cozzno.bag.guest";
const keyFor = (u: Me | null) =>
  u && businessId(u) ? "cozzno.bag." + businessId(u) : guestKey;
const persist = (key: string, bag: Bag) =>
  localStorage.setItem(key, JSON.stringify(bag));
async function hydrate(u: Me | null): Promise<Bag> {
  const key = keyFor(u);
  let ref = read<Bag>(key, blank);
  const guest = read<Bag>(guestKey, blank);
  if (u && businessId(u) && guest.token) {
    const merged = await api<{ id: string; version: number }>("/cart/merge", {
      token: guest.token,
      businessId: businessId(u),
      cartId: ref.id,
      version: ref.version,
    });
    ref = { id: merged.id, version: merged.version, counts: guest.counts };
    persist(key, ref);
    localStorage.removeItem(guestKey);
  }
  if (!ref.id && !ref.token) return blank;
  try {
    type Current = {
      version: number;
      CartItemcartRows: { variantId: string; quantity: number }[];
    };
    const current =
      ref.id && u
        ? await api<Current>(
            "/cart?businessId=" + businessId(u) + "&cartId=" + ref.id,
          )
        : await api<Current>("/guest/cart/read", { token: ref.token });
    const result = {
      ...ref,
      version: current.version,
      counts: Object.fromEntries(
        current.CartItemcartRows.map((l) => [l.variantId, l.quantity]),
      ),
    };
    persist(key, result);
    return result;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      localStorage.removeItem(key);
      return blank;
    }
    throw e;
  }
}
function App() {
  const [me, identify] = useState<Me | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [wishlist, setWishlist] = useState<string[]>(read("cz.saved", []));
  const [bag, setBag] = useState<Bag>(blank);
  const [ready, mark] = useState(false);
  const [problem, warn] = useState("");
  const [notice, notify] = useState("");
  const [syncing, lock] = useState(false);
  const onUpdate = async () => {
    const u = await api<Me>("/me").catch((e) => {
      if (e.status === 401) return null;
      throw e;
    });
    identify(u);
    setBag(await hydrate(u));
    if (u) {
      const ids = (await loadAll<{ productId: string }>("/wishlist")).map(
        (x) => x.productId,
      );
      const local = read<string[]>("cz.saved", []);
      for (const productId of local.filter((id) => !ids.includes(id)))
        await api("/interests", { productId, kind: "WISHLIST" });
      localStorage.removeItem("cz.saved");
      setWishlist([...new Set([...ids, ...local])]);
    }
  };
  useEffect(() => {
    const expired = () => {
      identify(null);
      setBag(blank);
      setWishlist([]);
    };
    window.addEventListener("signed-out", expired);
    Promise.all([
      onUpdate(),
      loadAll<Product>("/products").then((list) => {
        const rank = (slug: string) => {
          const i = photoOrder.indexOf(slug);
          return i < 0 ? 100 : i;
        };
        setProducts(list.sort((a, b) => rank(a.slug) - rank(b.slug)));
      }),
      loadAll<Category>("/categories").then(setCategories),
    ])
      .catch((e) => warn(e.message))
      .finally(() => mark(true));
    return () => window.removeEventListener("signed-out", expired);
  }, []);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => notify(""), 2500);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  const toggle = async (p: Product) => {
    if (syncing) return;
    lock(true);
    const remove = wishlist.includes(p.id);
    const next = remove
      ? wishlist.filter((i) => i !== p.id)
      : [...wishlist, p.id];
    try {
      if (me)
        await api(remove ? "/wishlist/remove" : "/interests", {
          productId: p.id,
          ...(remove ? {} : { kind: "WISHLIST" }),
        });
      else localStorage.setItem("cz.saved", JSON.stringify(next));
      setWishlist(next);
      notify(remove ? "Removed from wishlist" : "Saved to wishlist");
    } catch (e) {
      notify((e as Error).message);
    } finally {
      lock(false);
    }
  };
  const clear = () => {
    localStorage.removeItem(keyFor(me));
    setBag(blank);
  };
  const update = async (counts: Counts) => {
    const lines = Object.entries(counts)
      .filter(([, quantity]) => quantity > 0)
      .map(([variantId, quantity]) => ({ variantId, quantity }));
    if (!lines.length) {
      clear();
      return;
    }
    const version = bag.version;
    const result =
      me && businessId(me)
        ? await api<{ id: string; version: number }>("/cart", {
            businessId: businessId(me),
            cartId: bag.id,
            version,
            lines,
          })
        : await api<{ token: string; version: number }>("/guest/cart", {
            token: bag.token,
            version,
            lines,
          });
    const next = {
      id: "id" in result ? result.id : undefined,
      token: "token" in result ? result.token : undefined,
      version: result.version,
      counts,
    };
    persist(keyFor(me), next);
    setBag(next);
  };
  const logout = async () => {
    try {
      await api("/auth/logout", {});
      location.assign("/");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) location.assign("/");
      else notify("Sign out failed. Please retry.");
    }
  };
  const ordered = categories
    .filter((c) => products.some((p) => p.categoryId === c.id))
    .sort(
      (a, b) =>
        products.findIndex((p) => p.categoryId === a.id) -
        products.findIndex((p) => p.categoryId === b.id),
    );
  const store = { products, categories: ordered, wishlist, toggle };
  const content = () => {
    if (problem)
      return (
        <div className="empty" role="alert">
          <p>{problem}</p>
          <button className="btn" onClick={() => location.reload()}>
            Try again
          </button>
        </div>
      );
    if (path === "/") return <Home {...store} />;
    if (!ready) return <Loading />;
    if (path === "/shop" || path === "/wishlist")
      return <Listing {...store} savedOnly={path === "/wishlist"} />;
    if (path === "/consultation") return <Consult />;
    if (["/white-label", "/how-it-works"].includes(path))
      return <Info white={path === "/white-label"} />;
    if (path === "/cart")
      return <Cart products={products} counts={bag.counts} update={update} />;
    const p = products.find((x) => path === "/products/" + x.slug);
    if (p)
      return (
        <Detail
          product={p}
          counts={bag.counts}
          update={update}
          saved={wishlist.includes(p.id)}
          toggle={() => toggle(p)}
        />
      );
    if (["/checkout", "/login", "/admin", "/account"].includes(path)) {
      if (!me)
        return (
          <Login
            onSuccess={() =>
              path === "/login"
                ? location.replace("/account")
                : location.reload()
            }
          />
        );
      if (path === "/checkout")
        return (
          <Checkout
            lines={cartLines(products, bag.counts)}
            me={me}
            onUpdate={onUpdate}
            onOrdered={clear}
          />
        );
      if (path === "/admin")
        return me.staff ? (
          <Admin />
        ) : (
          <div className="empty">
            <h2>Staff access required</h2>
            <button className="btn" onClick={logout}>
              Sign out
            </button>
          </div>
        );
      return <Account me={me} onUpdate={onUpdate} onLogout={logout} />;
    }
    return (
      <div className="empty">
        <h1>Page not found</h1>
        <a className="btn" href="/shop">
          View catalogue
        </a>
      </div>
    );
  };
  return (
    <>
      <Header
        categories={ordered}
        me={me}
        saved={wishlist.length}
        qty={Object.values(bag.counts).reduce((a, b) => a + b, 0)}
      />
      <main>
        <Suspense fallback={<Loading />}>{content()}</Suspense>
      </main>
      <Footer me={me} />
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <Boundary>
    <App />
  </Boundary>,
);
