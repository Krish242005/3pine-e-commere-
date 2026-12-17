import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Heart,
  Leaf,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { api, auth, fields, go, money } from "./client";
import { Grid } from "./Storefront";
export const subtotal = (cart) =>
  cart.reduce((t, i) => t + i.price * i.quantity, 0);
export function Stepper({ value, change }) {
  return (
    <div className="stepper">
      <button
        aria-label="Decrease quantity"
        disabled={value <= 1}
        onClick={() => change(value - 1)}
      >
        <Minus size={14} />
      </button>
      <span>{value}</span>
      <button
        disabled={value >= 99}
        aria-label="Increase quantity"
        onClick={() => change(value + 1)}
      >
        <Plus size={14} />
      </button>
    </div>
  );
}
export function Detail({ p, shop }) {
  const { store, add, wishlist, notify } = shop,
    vs = store.variants.filter((v) => v.product === p.id),
    [v, V] = useState(vs[0]),
    [qty, Q] = useState(1),
    [zoom, Z] = useState(false),
    [writing, W] = useState(false);
  const reviews = store.reviews.filter((r) => r.product === p.id),
    avg = reviews.length
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : null;
  return (
    <main className="page">
      <a className="crumb" href="#/shop">
        Shop all / {p.name}
      </a>
      <div className="detailgrid">
        <div>
          <div className={"detailpic " + (zoom ? "zoom" : "")}>
            <img src={p.image} alt={p.name} />
          </div>
          <div className="thumbs">
            {["Full product", "Detail view"].map((t, i) => (
              <button
                key={t}
                aria-label={t}
                aria-pressed={zoom === !!i}
                onClick={() => Z(!!i)}
              >
                <img className={i ? "crop" : ""} src={p.image} alt="" />
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="eyebrow">
            <i />
            {store.categories.find((c) => c.id === p.category)?.name}
          </div>
          <h1>{p.name}</h1>
          <a
            className="rating"
            href="#reviews"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById("reviews").scrollIntoView();
            }}
          >
            ★ {avg || "New"} · {reviews.length} reviews
          </a>
          <p>{p.note}. A botanical fragrance for your everyday spaces.</p>
          <div className="price large">
            {money(v.price)} <del>{money(v.original)}</del>{" "}
            <small>{Math.round(100 * (1 - v.price / v.original))}% off</small>
          </div>
          <h4>Choose a size</h4>
          <div className="tabs">
            {vs.map((a) => (
              <button
                key={a.id}
                className={a.id === v.id ? "selected" : ""}
                onClick={() => V(a)}
              >
                {a.label}
              </button>
            ))}
          </div>
          <h4>Quantity</h4>
          <Stepper value={qty} change={Q} />
          <div className="detailactions">
            <button className="primary" onClick={() => add(v.id, qty)}>
              <ShoppingBag size={16} /> Add to bag
            </button>
            <button className="secondary" onClick={() => add(v.id, qty, true)}>
              Buy now
            </button>
            <button
              className="icon"
              aria-label="Save to wishlist"
              onClick={() => wishlist(p.id)}
            >
              <Heart
                fill={store.wish.includes(p.id) ? "currentColor" : "none"}
              />
            </button>
          </div>
          <p className="rating">
            <Leaf size={16} /> Botanical aroma · Flame-free fragrance
          </p>
          {[
            [
              "Description",
              p.name +
                " pairs " +
                p.note.toLowerCase() +
                " in an easy-to-use home fragrance.",
            ],
            ["Key ingredients", p.note],
            [
              "How it works",
              "Place the diamonds in an open dish and allow the aroma to diffuse. Keep away from children and pets.",
            ],
            [
              "Shipping and returns",
              "Complimentary standard shipping within India. Contact us with your order number for return and exchange requests.",
            ],
          ].map(([t, d]) => (
            <details key={t}>
              <summary>{t}</summary>
              <p>{d}</p>
            </details>
          ))}
        </div>
      </div>
      <section className="subsection">
        <h2>You may also like</h2>
        <Grid
          products={store.products.filter((x) => x.id !== p.id).slice(0, 4)}
          shop={shop}
        />
      </section>
      <section id="reviews" className="subsection">
        <h2>Customer reviews</h2>
        <p>
          {avg ? avg + " out of 5" : "Be the first to review this product."}
        </p>
        {[5, 4, 3, 2, 1].map((r) => (
          <div className="reviewbar" key={r}>
            {r} ★{" "}
            <progress
              value={reviews.filter((x) => x.rating === r).length}
              max={reviews.length || 1}
            />{" "}
            {reviews.filter((x) => x.rating === r).length}
          </div>
        ))}
        <button className="secondary" onClick={() => W(!writing)}>
          Write a review
        </button>
        {writing && (
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              const d = fields(e);
              try {
                await api("reviews", {
                  ...d,
                  rating: +d.rating,
                  product: p.id,
                });
                W(false);
                notify("Thank you. Your review is awaiting moderation.");
              } catch (err) {
                notify(err.message);
              }
            }}
          >
            <label>
              Your name
              <input required name="name" maxLength={70} />
            </label>
            <label>
              Rating
              <select name="rating">
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {r} stars
                  </option>
                ))}
              </select>
            </label>
            <label>
              Review
              <textarea required name="body" maxLength={2000} />
            </label>
            <button className="primary">Submit review</button>
          </form>
        )}
        {reviews.map((r) => (
          <article className="adminrow" key={r.id}>
            <b>
              {r.name} · {r.rating} ★
            </b>
            <p>{r.body}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
export function Sheet({ type, close, shop }) {
  const ref = useRef(),
    [q, Q] = useState(""),
    [msg, M] = useState(""),
    { store, change, notify } = shop;
  useEffect(() => {
    let d = ref.current;
    d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      d.close();
    };
  }, []);
  const [register, G] = useState(false);
  const link = (p) => {
    close();
    go(p);
  };
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) {
          const b = ref.current.getBoundingClientRect();
          if (e.clientX < b.left || e.clientX > b.right) close();
        }
      }}
    >
      <div className="sheethead">
        <h2>
          {
            {
              cart: "Your bag",
              search: "Search",
              wishlist: "Your wishlist",
              account: "Your account",
            }[type]
          }
        </h2>
        <button className="icon" aria-label="Close panel" onClick={close}>
          <X />
        </button>
      </div>
      {type === "search" && (
        <>
          <input
            autoFocus
            className="searchinput"
            aria-label="Search products"
            placeholder="Search botanical fragrances…"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
          {!store.products.some((p) =>
            (p.name + p.note).toLowerCase().includes(q.toLowerCase()),
          ) && <p>No matching products.</p>}
          {store.products
            .filter((p) =>
              (p.name + p.note).toLowerCase().includes(q.toLowerCase()),
            )
            .map((p) => (
              <button
                className="result"
                key={p.id}
                onClick={() => link("/product/" + p.id)}
              >
                <img src={p.image} alt="" />
                {p.name}
                <ArrowRight size={15} />
              </button>
            ))}
        </>
      )}
      {type === "wishlist" && (
        <>
          {!store.wish.length && <p>Your saved products will appear here.</p>}
          {store.products
            .filter((p) => store.wish.includes(p.id))
            .map((p) => (
              <div className="bagrow" key={p.id}>
                <img src={p.image} alt="" />
                <button onClick={() => link("/product/" + p.id)}>
                  {p.name}
                </button>
                <button
                  className="icon"
                  aria-label="Remove from wishlist"
                  onClick={() => shop.wishlist(p.id)}
                >
                  <X size={16} />
                </button>
              </div>
            ))}
        </>
      )}
      {type === "cart" && (
        <>
          {!store.cart.length ? (
            <>
              <p>Your bag is empty.</p>
              <button className="primary" onClick={() => link("/shop")}>
                Explore the collection
              </button>
            </>
          ) : (
            <>
              {store.cart.map((i) => (
                <div className="bagrow" key={i.variant}>
                  <img src={i.image} alt="" />
                  <div>
                    <button
                      className="itemname"
                      onClick={() => link("/product/" + i.product)}
                    >
                      {i.name}
                    </button>
                    <p>
                      {i.label} · {money(i.price)}
                    </p>
                    <Stepper
                      value={i.quantity}
                      change={(n) => change(i.variant, n)}
                    />
                  </div>
                  <div>
                    <strong>{money(i.quantity * i.price)}</strong>
                    <button
                      className="icon"
                      aria-label={"Remove " + i.name}
                      onClick={() => change(i.variant, 0)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
              <div className="total">
                <b>Subtotal</b>
                <b>{money(subtotal(store.cart))}</b>
              </div>
              <button
                className="primary full"
                onClick={() => link("/checkout")}
              >
                Checkout <ArrowRight size={16} />
              </button>
            </>
          )}
        </>
      )}
      {type === "account" && (
        <>
          {store.localAuth &&
            (store.localEmail ? (
              <>
                <p>{store.localEmail}</p>
                <button
                  className="secondary"
                  onClick={async () => {
                    try {
                      await api("account", { action: "logout" });
                      await shop.refresh();
                      close();
                    } catch (e) {
                      M(e.message);
                    }
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <form
                className="form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const data = fields(e);
                  try {
                    await api("account", {
                      ...data,
                      action: register ? "register" : "login",
                    });
                    await shop.refresh();
                    M("Signed in.");
                  } catch (err) {
                    M(err.message);
                  }
                }}
              >
                <label>
                  Email address
                  <input
                    name="email"
                    autoComplete="email"
                    required
                    type="email"
                  />
                </label>
                <label>
                  Password
                  <input
                    name="password"
                    type="password"
                    autoComplete={
                      register ? "new-password" : "current-password"
                    }
                    minLength="10"
                    maxLength="200"
                    required
                  />
                </label>
                <button className="primary">
                  {register ? "Create account" : "Sign in"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    G(!register);
                    M("");
                  }}
                >
                  {register ? "Use an existing account" : "Create an account"}
                </button>
              </form>
            ))}
          {store.localAuth && msg && <p role="status">{msg}</p>}
          {auth && !shop.signed && (
            <form
              className="form"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const { error } = await auth.auth.signInWithOtp({
                    email: fields(e).email,
                    options: { emailRedirectTo: location.origin },
                  });
                  if (error) throw error;
                  M("Check your email for your sign-in link.");
                } catch (err) {
                  notify(err.message);
                }
              }}
            >
              <label>
                Email address
                <input name="email" required type="email" />
              </label>
              <button className="primary">Email me a sign-in link</button>
              <p>{msg}</p>
            </form>
          )}
          {shop.signed && (
            <button
              onClick={async () => {
                await auth.auth.signOut();
                close();
              }}
            >
              Sign out
            </button>
          )}
          <h3>Your orders</h3>
          {!store.orders.length && (
            <p>Orders placed from this account or browser will appear here.</p>
          )}
          {store.orders.map((o) => (
            <div key={o.id} className="adminrow">
              <b>{o.id}</b>
              <p>
                {money(o.total)} · {o.status}
              </p>
            </div>
          ))}
          {store.admin && (
            <button className="primary" onClick={() => link("/admin")}>
              Store dashboard
            </button>
          )}
        </>
      )}
    </dialog>
  );
}
let script;
function pay(order) {
  script ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = resolve;
    s.onerror = () => {
      script = null;
      reject(Error("Unable to load payment checkout."));
    };
    document.head.appendChild(s);
  });
  return script.then(
    () =>
      new Promise((resolve, reject) =>
        new window.Razorpay({
          key: order.key,
          order_id: order.gateway,
          amount: order.total * 100,
          currency: "INR",
          name: "3pine",
          handler: resolve,
          modal: {
            ondismiss: () =>
              reject(Error("Payment cancelled. You can retry checkout.")),
          },
        }).open(),
      ),
  );
}
export function Checkout({ shop }) {
  const { store, refresh, notify } = shop,
    [busy, B] = useState(false),
    [key, K] = useState(() => crypto.randomUUID()),
    [code, C] = useState(""),
    [preview, F] = useState(null);
  if (!store.cart.length)
    return (
      <main className="page">
        <h1>Your bag is empty</h1>
        <a className="primary" href="#/shop">
          Shop all
        </a>
      </main>
    );
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    B(true);
    const d = fields(e);
    try {
      const order = await api("orders", { ...d, key, code });
      if (order.status === "Awaiting payment") {
        const payment = await pay(order);
        await api("payments", { id: order.id, ...payment });
      }
      await refresh();
      go("/confirmation/" + order.id);
    } catch (err) {
      notify(err.message);
    } finally {
      B(false);
    }
  }
  return (
    <main className="page">
      <a href="#/shop" className="crumb">
        ← Continue shopping
      </a>
      <h1>Checkout</h1>
      <div className="checkout">
        <form
          className="form"
          onChange={() => K(crypto.randomUUID())}
          onSubmit={submit}
        >
          <h3>Contact and delivery</h3>
          {[
            ["name", "Full name", "name"],
            ["email", "Email address", "email"],
            ["phone", "Mobile number", "tel-national"],
            ["address", "Street address", "street-address"],
            ["city", "City", "address-level2"],
            ["state", "State", "address-level1"],
            ["pin", "Postal PIN", "postal-code"],
          ].map(([k, l, a]) => (
            <label key={k}>
              {l}
              <input
                name={k}
                autoComplete={a}
                type={k === "email" ? "email" : "text"}
                pattern={
                  k === "pin"
                    ? "[0-9]{6}"
                    : k === "phone"
                      ? "[0-9]{10}"
                      : undefined
                }
                required
                maxLength="200"
              />
            </label>
          ))}
          <label>
            Payment method
            <select name="method">
              <option value="cod">Cash on delivery</option>
              {store.online && (
                <option value="online">Pay online with Razorpay</option>
              )}
            </select>
          </label>
          <button disabled={busy} className="primary">
            {busy ? "Processing…" : "Place order"} <ArrowRight size={16} />
          </button>
        </form>
        <aside>
          <h3>Order summary</h3>
          {store.cart.map((i) => (
            <div className="result" key={i.variant}>
              <img src={i.image} alt="" />
              <span>
                {i.name}
                <small>
                  {i.label} · Qty {i.quantity}
                </small>
              </span>
              <b>{money(i.price * i.quantity)}</b>
            </div>
          ))}
          <p>Shipping · Complimentary</p>
          <form
            className="codeform"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const d = await api("offer", { code: fields(e).code });
                C(d.code);
                F(d.percent);
                K(crypto.randomUUID());
              } catch (err) {
                notify(err.message);
              }
            }}
          >
            <input
              name="code"
              required
              aria-label="Offer code"
              placeholder="Offer code"
            />
            <button>Apply</button>
          </form>
          {preview && (
            <p>
              {code} · {preview}% off{" "}
              <button
                onClick={() => {
                  C("");
                  F(null);
                  K(crypto.randomUUID());
                }}
              >
                Remove
              </button>
            </p>
          )}
          <div className="total">
            <b>Total</b>
            <b>
              {money(
                Math.round(
                  (subtotal(store.cart) * (100 - (preview || 0))) / 100,
                ),
              )}
            </b>
          </div>
        </aside>
      </div>
    </main>
  );
}
