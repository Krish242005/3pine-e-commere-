import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { ArrowRight, Check, X } from "lucide-react";
import { api, auth, go, money } from "./client";
import { Header, Home, Footer, Grid, info } from "./Storefront";
import { Detail, Sheet, Checkout } from "./Shopping";
import Admin from "./Admin";
import "./style.css";
function App() {
  const [store, S] = useState(null),
    [route, R] = useState(location.hash.slice(1) || "/"),
    [panel, P] = useState(null),
    [message, M] = useState(""),
    [error, E] = useState(""),
    [signed, A] = useState(false);
  const timer = useRef(),
    queue = useRef(Promise.resolve());
  function notify(m) {
    M(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => M(""), 5500);
  }
  async function refresh() {
    const s = await api("store");
    S(s);
    E("");
  }
  useEffect(() => {
    let sub;
    if (auth) {
      sub = auth.auth.onAuthStateChange((event, session) => {
        A(!!session);
        setTimeout(() => refresh().catch((e) => E(e.message)), 0);
      }).data.subscription;
    } else refresh().catch((e) => E(e.message));
    const navigate = () => {
      R(location.hash.slice(1) || "/");
      P(null);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", navigate);
    return () => {
      sub?.unsubscribe();
      window.removeEventListener("hashchange", navigate);
    };
  }, []);
  function mutate(path, body, after) {
    queue.current = queue.current
      .then(async () => {
        await api(path, body);
        await refresh();
        after?.();
      })
      .catch((e) => notify(e.message));
    return queue.current;
  }
  const shop = {
    store,
    signed,
    refresh,
    notify,
    add: (v, q, buy) =>
      mutate("cart", { variant: v, quantity: q, add: true }, () =>
        buy ? go("/checkout") : P("cart"),
      ),
    change: (v, q) => mutate("cart", { variant: v, quantity: q }),
    wishlist: (id) =>
      mutate("wishlist", { product: id, save: !store.wish.includes(id) }),
  };
  if (!store)
    return (
      <main className="page">
        <div className="logo">3pine</div>
        <p>{error || "Opening the collection…"}</p>
        {error && (
          <button onClick={() => refresh().catch((e) => E(e.message))}>
            Try again
          </button>
        )}
      </main>
    );
  let [, page, id] = route.split("/"),
    content;
  const category = store.categories.find((c) => c.id === id),
    p = store.products.find((p) => p.id === id),
    order = store.orders.find((o) => o.id === id);
  if (!page) content = <Home shop={shop} />;
  else if (page === "shop" || (page === "category" && category)) {
    const products = store.products.filter(
      (p) => page === "shop" || p.category === id,
    );
    content = (
      <main className="page">
        <div className="eyebrow">
          <i />
          THE 3PINE COLLECTION
        </div>
        <h1>{page === "shop" ? "Shop all" : category.name}</h1>
        <div className="tabs">
          {[{ id: "", name: "All items" }, ...store.categories].map((c) => (
            <a
              className={c.id === (id || "") ? "selected" : ""}
              key={c.id}
              href={c.id ? "#/category/" + c.id : "#/shop"}
            >
              {c.name}
            </a>
          ))}
        </div>
        {products.length ? (
          <Grid products={products} shop={shop} />
        ) : (
          <p>This collection is currently empty.</p>
        )}
      </main>
    );
  } else if (page === "product" && p)
    content = <Detail key={id} p={p} shop={shop} />;
  else if (page === "checkout") content = <Checkout shop={shop} />;
  else if (page === "confirmation" && order)
    content = (
      <main className="page confirmation">
        <Check size={38} />
        <h1>Order confirmed</h1>
        <p>Thank you for bringing 3pine home.</p>
        <div className="receipt">
          <b>{order.id}</b>
          <p>
            {money(order.total)} · {order.status}
          </p>
        </div>
        <a className="primary" href="#/shop">
          Continue shopping <ArrowRight size={16} />
        </a>
      </main>
    );
  else if (info[page])
    content = (
      <main className="page prose">
        <div className="eyebrow">
          <i />
          3PINE
        </div>
        <h1>{info[page][0]}</h1>
        <p>{info[page][1]}</p>
        <a className="textlink" href="#/shop">
          Explore the collection <ArrowRight size={16} />
        </a>
      </main>
    );
  else if (page === "admin" && store.admin)
    content = <Admin refresh={refresh} notify={notify} />;
  else
    content = (
      <main className="page">
        <h1>
          {page === "admin"
            ? "Administrator access required"
            : "Page unavailable"}
        </h1>
        <a href="#/">Return home</a>
      </main>
    );
  return (
    <>
      <Header store={store} open={P} />
      {content}
      <Footer notify={notify} />
      {panel && (
        <Sheet key={panel} type={panel} close={() => P(null)} shop={shop} />
      )}{" "}
      {message && (
        <div className="toast" role="status">
          {message}
          <button aria-label="Dismiss message" onClick={() => M("")}>
            <X size={15} />
          </button>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
