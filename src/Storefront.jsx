import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  Leaf,
  Menu,
  Search,
  ShoppingBag,
  Sprout,
  Trees,
  UserRound,
  X,
  Package,
  Gift,
  Wind,
  Plus,
  Instagram,
  Mail,
} from "lucide-react";
import { go, money, api } from "./client";
export function Logo() {
  return (
    <a href="#/" className="logo" aria-label="3pine home">
      <Trees />
      <span>3pine</span>
    </a>
  );
}
export function Header({ store, open }) {
  const [menu, M] = useState(false);
  useEffect(() => {
    const close = () => M(false);
    window.addEventListener("hashchange", close);
    return () => window.removeEventListener("hashchange", close);
  }, []);
  return (
    <>
      <div className="announcement">
        <Sprout size={14} /> Complimentary shipping on all orders <span>✦</span>
      </div>
      <header>
        <div className="navwrap">
          <button
            className="icon mobilemenu"
            aria-label="Open menu"
            onClick={() => M(!menu)}
          >
            <Menu />
          </button>
          <Logo />
          <nav className={menu ? "show" : ""}>
            <a href="#/shop" onClick={() => M(false)}>
              Shop All <ChevronDown size={12} />
            </a>
            <a href="#/category/camphor" onClick={() => M(false)}>
              Camphor Diamonds
            </a>
            <a href="#/category/gifts" onClick={() => M(false)}>
              Gift Sets
            </a>
            <a href="#/story" onClick={() => M(false)}>
              Our Story
            </a>
          </nav>
          <div className="navicons">
            {[
              [Search, "Search", "search"],
              [UserRound, "My account", "account"],
              [Heart, "Wishlist", "wishlist"],
              [ShoppingBag, "Shopping bag", "cart"],
            ].map(([I, l, p]) => (
              <button
                key={p}
                className="icon"
                aria-label={l}
                onClick={() => {
                  M(false);
                  open(p);
                }}
              >
                <I />
                {p === "cart" && (
                  <span className="count">
                    {store.cart.reduce((s, i) => s + i.quantity, 0)}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </header>
    </>
  );
}
export function Card({ p, shop }) {
  const { store, add, wishlist } = shop,
    v = store.variants.find((v) => v.product === p.id);
  if (!v) return null;
  return (
    <article className="product">
      <div className="photo">
        <a href={"#/product/" + p.id}>
          <img loading="lazy" src={p.image} alt={p.name} />
        </a>
        {v.original > v.price && (
          <span className="discount">
            {Math.round(100 * (1 - v.price / v.original))}% OFF
          </span>
        )}
        <button
          className="heart"
          aria-label={"Save " + p.name}
          aria-pressed={store.wish.includes(p.id)}
          onClick={() => wishlist(p.id)}
        >
          <Heart
            size={17}
            fill={store.wish.includes(p.id) ? "currentColor" : "none"}
          />
        </button>
      </div>
      <small>{p.note}</small>
      <h3>
        <a href={"#/product/" + p.id}>{p.name}</a>
      </h3>
      <div className="price">
        {money(v.price)} <del>{money(v.original)}</del>
      </div>
      <div className="cardactions">
        <button onClick={() => add(v.id, 1)}>
          <Plus size={14} /> Add to bag
        </button>
        <button onClick={() => add(v.id, 1, true)}>
          Buy now <ArrowUpRight size={14} />
        </button>
      </div>
    </article>
  );
}
export function Grid({ products, shop }) {
  return (
    <div className="productgrid">
      {products.map((p) => (
        <Card key={p.id} p={p} shop={shop} />
      ))}
    </div>
  );
}
function Hero({ banners }) {
  const [n, N] = useState(0),
    [pause, P] = useState(false);
  const len = banners.length;
  useEffect(() => {
    if (
      !len ||
      pause ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const id = setInterval(() => N((x) => (x + 1) % len), 10000);
    return () => clearInterval(id);
  }, [len, pause, n]);
  if (!len) return null;
  const b = banners[n % len];
  return (
    <section
      className="hero"
      onMouseEnter={() => P(true)}
      onMouseLeave={() => P(false)}
      onFocus={() => P(true)}
      onBlur={() => P(false)}
    >
      <div className="herocopy" key={b.id}>
        <div className="eyebrow">
          <i />
          {b.eyebrow}
        </div>
        <h1>
          {b.title}
          <br />
          <em>{b.accent}</em>
        </h1>
        <p>{b.body}</p>
        <div className="heroactions">
          <a className="primary" href={"#/category/" + b.category}>
            Shop now <ArrowRight size={16} />
          </a>
          <a className="textlink" href="#/ingredients">
            Know your ingredients <ArrowUpRight size={14} />
          </a>
        </div>
        <div className="heroindex">
          <span>{String(n + 1).padStart(2, "0")}</span>
          <div>
            {banners.map((_, i) => (
              <button
                key={i}
                aria-label={"Show slide " + (i + 1)}
                className={i === n ? "active" : ""}
                onClick={() => N(i)}
              />
            ))}
          </div>
          <span>{String(len).padStart(2, "0")}</span>
        </div>
      </div>
      <div className="heropic">
        <img
          key={b.image}
          src={b.image}
          alt="Botanical home fragrance still life"
        />
        <div className="sliderbuttons">
          <button
            aria-label="Previous slide"
            onClick={() => N((n + len - 1) % len)}
          >
            <ChevronLeft />
          </button>
          <button aria-label="Next slide" onClick={() => N((n + 1) % len)}>
            <ChevronRight />
          </button>
        </div>
      </div>
    </section>
  );
}
export function Home({ shop }) {
  const s = shop.store;
  const picks = ["forest", "lavender", "sandalwood", "ritual"]
    .map((id) => s.products.find((p) => p.id === id))
    .filter(Boolean);
  return (
    <main>
      <Hero banners={s.banners} />
      <div className="benefits">
        {[
          [Leaf, "Botanical ingredients"],
          [Wind, "Gentle, lasting aroma"],
          [Gift, "Thoughtfully packed"],
          [Package, "Complimentary shipping"],
        ].map(([I, l]) => (
          <span key={l}>
            <I />
            {l}
          </span>
        ))}
      </div>
      <section className="section">
        <div className="eyebrow">
          <i />
          THE 3PINE COLLECTION
        </div>
        <div className="sectionhead">
          <h2>Our bestsellers</h2>
          <a href="#/shop" className="textlink">
            View all items <ArrowRight size={15} />
          </a>
        </div>
        <Grid
          products={[
            ...picks,
            ...s.products.filter((p) => !picks.includes(p)),
          ].slice(0, 4)}
          shop={shop}
        />
      </section>
      <section className="section categories">
        <div className="eyebrow">
          <i />
          EXPLORE 3PINE
        </div>
        <h2>Shop by category</h2>
        <div className="categorygrid">
          {s.categories.map((c) => {
            const p = s.products.find((p) => p.category === c.id);
            return (
              <a key={c.id} href={"#/category/" + c.id}>
                {p && <img loading="lazy" src={p.image} alt="" />}
                <span>
                  {c.name}
                  <ArrowRight size={20} />
                </span>
              </a>
            );
          })}
        </div>
      </section>
    </main>
  );
}
export const info = {
  story: [
    "Our story",
    "3pine brings botanical fragrance into everyday spaces. Our collection begins with camphor diamonds, woodland aromas and thoughtful gifts for the home.",
  ],
  ingredients: [
    "Know your ingredients",
    "Explore camphor paired with eucalyptus, lavender and sandalwood aromas. Open a product to see the ingredients for that blend.",
  ],
  privacy: [
    "Privacy policy",
    "We use the details you provide to manage your bag, fulfil orders and respond to enquiries. Newsletter subscriptions are optional. Contact us to request access to or deletion of your information.",
  ],
  shipping: [
    "Shipping policy",
    "Standard delivery is complimentary within India. Your order history shows the current fulfilment status. Contact us with your order number for delivery updates.",
  ],
  returns: [
    "Return and exchange",
    "For a damaged or incorrect item, contact our team with the order number and a photograph so we can review your return or exchange request.",
  ],
  terms: [
    "Terms and conditions",
    "Prices are displayed in Indian rupees. Check your delivery details and quantities before placing an order. Keep your confirmation number for support.",
  ],
};
export function Footer({ notify }) {
  const [done, D] = useState(false);
  return (
    <footer>
      <div className="footgrid">
        <div>
          <Logo />
          <p>Botanical fragrances for your home.</p>
          <a href="mailto:hello@3pine.in">
            <Mail size={15} /> hello@3pine.in
          </a>
        </div>
        <div>
          <h4>Explore</h4>
          <a href="#/shop">Shop all</a>
          <a href="#/story">Our story</a>
          <a href="#/ingredients">Our ingredients</a>
        </div>
        <div>
          <h4>Customer care</h4>
          {["privacy", "shipping", "returns", "terms"].map((k) => (
            <a href={"#/" + k} key={k}>
              {info[k][0]}
            </a>
          ))}
        </div>
        <div>
          <h4>Letters from 3pine</h4>
          <p>Seasonal notes and new arrivals.</p>
          {done ? (
            <p role="status">Thank you for subscribing.</p>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api("newsletter", {
                    email: e.currentTarget.email.value,
                  });
                  D(true);
                } catch (e) {
                  notify(e.message);
                }
              }}
            >
              <input
                required
                name="email"
                type="email"
                aria-label="Newsletter email"
                placeholder="Your email address"
              />
              <button aria-label="Subscribe">
                <ArrowRight size={18} />
              </button>
            </form>
          )}
        </div>
      </div>
      <div className="footbottom">
        © {new Date().getFullYear()} 3pine{" "}
        <a
          href={
            "https://www.facebook.com/sharer/sharer.php?u=" +
            encodeURIComponent(location.origin)
          }
          target="_blank"
          rel="noreferrer"
        >
          Share on Facebook <ArrowUpRight size={12} />
        </a>
      </div>
    </footer>
  );
}
