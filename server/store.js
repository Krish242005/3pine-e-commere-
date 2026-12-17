import { cookie, localAuth, localAccountRoutes } from "./local-auth.js";
import express from "express";
import {
  randomBytes,
  randomUUID,
  createHash,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import { database } from "./db.js";
import { adminRoutes } from "./admin.js";
export const api = express();
api.disable("x-powered-by");
async function settle(db, id, customer) {
  await db.transaction(async (tx) => {
    const changed = await rows(
      tx,
      "update orders set status='Confirmed' where id=$1 and status='Awaiting payment' returning id",
      [id],
    );
    if (!changed.length) return;
    const items = await rows(
      tx,
      "select * from order_items where order_id=$1",
      [id],
    );
    for (const i of items) {
      await tx.query(
        "delete from cart_items where cart=$1 and variant=$2 and quantity<=$3",
        [customer, i.variant, i.quantity],
      );
      await tx.query(
        "update cart_items set quantity=quantity-$3 where cart=$1 and variant=$2",
        [customer, i.variant, i.quantity],
      );
    }
  });
}
api.post(
  "/razorpay/webhook",
  express.raw({ type: "application/json", limit: "128kb" }),
  async (req, res) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret || !Buffer.isBuffer(req.body))
      fail("Webhook unavailable.", 403);
    const signature = Buffer.from(req.get("x-razorpay-signature") || "", "hex");
    const expected = createHmac("sha256", secret).update(req.body).digest();
    if (
      signature.length !== expected.length ||
      !timingSafeEqual(signature, expected)
    )
      fail("Invalid signature.", 403);
    const event = JSON.parse(req.body.toString());
    if (event.event === "payment.captured") {
      const p = event.payload?.payment?.entity,
        db = await database(),
        o =
          p &&
          (await lookup(
            db,
            "select id,total,customer from orders where gateway=$1",
            [p.order_id],
          ));
      if (
        o &&
        p.status === "captured" &&
        p.currency === "INR" &&
        p.amount === o.total * 100
      )
        await settle(db, o.id, o.customer);
    }
    res.json({ ok: true });
  },
);
api.use(express.json({ limit: "32kb" }));
export const fail = (message, status = 400) => {
  throw Object.assign(Error(message), { status });
};
export function field(value, max = 200) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    fail("Please check the required fields.");
  return value.trim();
}
export function integer(value, min, max) {
  if (!Number.isInteger(value) || value < min || value > max)
    fail("Invalid quantity or amount.");
  return value;
}
const email = (v) => {
  v = field(v).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))
    fail("Enter a valid email address.");
  return v;
};
const hash = (v) => createHash("sha256").update(v).digest("hex");
export const rows = async (db, sql, args = []) =>
  (await db.query(sql, args)).rows;
const lookup = async (db, sql, args) => (await rows(db, sql, args))[0];
async function identity(req, res, next) {
  if (
    !["GET", "HEAD"].includes(req.method) &&
    req.headers.origin &&
    new URL(req.headers.origin).host !== req.headers.host
  )
    fail("Invalid request origin.", 403);
  const db = (req.db = await database());
  req.admin = false;
  const token = (req.headers.cookie || "").match(
    /(?:^|; )pine_session=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
  let guest =
    token &&
    (
      await lookup(
        db,
        "select customer from sessions where token=$1 and expires>now()",
        [hash(token)],
      )
    )?.customer;
  let id = guest;
  req.sessionHash = token ? hash(token) : null;
  if (guest && localAuth()) {
    req.localUser = await lookup(
      db,
      "select admin,email from local_accounts where customer=$1",
      [guest],
    );
    req.admin = !!req.localUser?.admin;
  }
  if (req.headers.authorization) {
    const base = process.env.VITE_SUPABASE_URL,
      key = process.env.VITE_SUPABASE_ANON_KEY;
    if (!base || !key) fail("Sign-in is unavailable.", 401);
    const r = await fetch(base + "/auth/v1/user", {
      headers: { apikey: key, Authorization: req.headers.authorization },
    });
    if (!r.ok) fail("Please sign in again.", 401);
    const u = await r.json();
    id = u.id;
    req.admin = u.app_metadata?.role === "admin";
    await db.transaction(async (tx) => {
      await tx.query(
        "insert into customers(id,email) values($1,$2) on conflict(id) do update set email=excluded.email",
        [id, u.email],
      );
      await tx.query("insert into carts values($1) on conflict do nothing", [
        id,
      ]);
      if (guest) {
        const claimed = await rows(
          tx,
          "delete from sessions where token=$1 returning customer",
          [hash(token)],
        );
        if (claimed.length) {
          await tx.query(
            "insert into cart_items select $1,variant,quantity from cart_items where cart=$2 on conflict(cart,variant) do update set quantity=least(99,cart_items.quantity+excluded.quantity)",
            [id, guest],
          );
          await tx.query(
            "insert into wishlists select $1,product from wishlists where customer=$2 on conflict do nothing",
            [id, guest],
          );
          await tx.query("update orders set customer=$1 where customer=$2", [
            id,
            guest,
          ]);
        }
      }
    });
  } else if (!id) {
    id = randomUUID();
    const raw = randomBytes(32).toString("hex");
    await db.transaction(async (tx) => {
      await tx.query("insert into customers(id) values($1)", [id]);
      await tx.query("insert into carts values($1)", [id]);
      await tx.query(
        "insert into sessions values($1,$2,now()+interval '30 days')",
        [hash(raw), id],
      );
    });
    req.sessionHash = hash(raw);
    cookie(res, raw, !!process.env.VERCEL || req.secure);
  }
  req.customer = id;
  next();
}
api.use(identity);
localAccountRoutes(api, fail);
export const cartSQL =
  "select v.id variant,p.name,p.image,p.id product,v.label,v.price,c.quantity from cart_items c join product_variants v on v.id=c.variant join products p on p.id=v.product where c.cart=$1 and p.active order by v.id";
api.get("/store", async (req, res) => {
  const db = req.db;
  const [products, variants, categories, banners, cart, wish, reviews, orders] =
    await Promise.all([
      rows(db, "select * from products where active order by id"),
      rows(db, "select * from product_variants order by price"),
      rows(db, "select * from categories order by id"),
      rows(db, "select * from banners order by id"),
      rows(db, cartSQL, [req.customer]),
      rows(db, "select product from wishlists where customer=$1", [
        req.customer,
      ]),
      rows(
        db,
        "select id,product,name,rating,body from reviews where approved order by id desc",
      ),
      rows(
        db,
        "select id,total,status,created from orders where customer=$1 order by created desc",
        [req.customer],
      ),
    ]);
  res.json({
    localAuth: localAuth(),
    localEmail: req.localUser?.email,
    products,
    variants,
    categories,
    banners,
    cart,
    wish: wish.map((x) => x.product),
    reviews,
    orders,
    admin: req.admin,
    online: !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
  });
});
api.post("/cart", async (req, res) => {
  const { variant, quantity, add } = req.body;
  integer(quantity, 0, 99);
  if (
    !(await lookup(
      req.db,
      "select v.id from product_variants v join products p on p.id=v.product where v.id=$1 and p.active",
      [variant],
    ))
  )
    fail("This product is unavailable.");
  if (quantity)
    await req.db.query(
      "insert into cart_items values($1,$2,$3) on conflict(cart,variant) do update set quantity=" +
        (add
          ? "least(99,cart_items.quantity+excluded.quantity)"
          : "excluded.quantity"),
      [req.customer, variant, quantity],
    );
  else
    await req.db.query("delete from cart_items where cart=$1 and variant=$2", [
      req.customer,
      variant,
    ]);
  res.json({ ok: true });
});
api.post("/wishlist", async (req, res) => {
  const { product, save } = req.body;
  await req.db.query(
    save
      ? "insert into wishlists values($1,$2) on conflict do nothing"
      : "delete from wishlists where customer=$1 and product=$2",
    [req.customer, field(product)],
  );
  res.json({ ok: true });
});
api.post("/newsletter", async (req, res) => {
  await req.db.query(
    "insert into newsletter_subscribers(email) values($1) on conflict do nothing",
    [email(req.body.email)],
  );
  res.json({ ok: true });
});
api.post("/reviews", async (req, res) => {
  let { name, product, rating, body } = req.body;
  await req.db.query(
    "insert into reviews(customer,product,name,rating,body) values($1,$2,$3,$4,$5)",
    [
      req.customer,
      field(product),
      field(name, 70),
      integer(rating, 1, 5),
      field(body, 2000),
    ],
  );
  res.json({ ok: true });
});
async function gateway(path, data) {
  const auth = Buffer.from(
    process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET,
  ).toString("base64");
  const r = await fetch("https://api.razorpay.com/v1/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: "Basic " + auth,
      "Content-Type": "application/json",
    },
    body: data && JSON.stringify(data),
  });
  if (!r.ok) fail("Payment provider unavailable. Please retry.", 502);
  return r.json();
}
api.post("/orders", async (req, res) => {
  const b = req.body;
  const delivery = {};
  for (const k of ["name", "address", "city", "state", "pin", "phone"])
    delivery[k] = field(b[k]);
  delivery.email = email(b.email);
  if (!/^\d{6}$/.test(delivery.pin) || !/^\d{10}$/.test(delivery.phone))
    fail("Enter a six-digit PIN and ten-digit mobile number.");
  const method = b.method === "online" ? "online" : "cod";
  if (method === "online" && !process.env.RAZORPAY_KEY_SECRET)
    fail("Online payment unavailable.");
  const key = field(b.key, 80);
  const order = await req.db.transaction(async (tx) => {
    await tx.query("select id from carts where id=$1 for update", [
      req.customer,
    ]);
    let existing = await lookup(
      tx,
      "select * from orders where customer=$1 and request_key=$2",
      [req.customer, key],
    );
    if (existing) return existing;
    const items = await rows(tx, cartSQL, [req.customer]);
    if (!items.length) fail("Your bag is empty.");
    let total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    if (b.code) {
      const d = await lookup(
        tx,
        "select percent from discounts where active and id=$1",
        [field(b.code).toUpperCase()],
      );
      if (!d) fail("This offer code is unavailable.");
      total = Math.round((total * (100 - d.percent)) / 100);
    }
    const id = "3P-" + randomBytes(6).toString("hex").toUpperCase();
    const payment =
      method === "online"
        ? await gateway("orders", {
            amount: total * 100,
            currency: "INR",
            receipt: id,
          })
        : null;
    const o = await lookup(
      tx,
      "insert into orders(id,customer,request_key,delivery,total,status,method,gateway) values($1,$2,$3,$4,$5,$6,$7,$8) returning *",
      [
        id,
        req.customer,
        key,
        JSON.stringify(delivery),
        total,
        payment ? "Awaiting payment" : "Confirmed",
        method,
        payment?.id || null,
      ],
    );
    for (const i of items)
      await tx.query(
        "insert into order_items(order_id,variant,name,price,quantity) values($1,$2,$3,$4,$5)",
        [id, i.variant, i.name + " · " + i.label, i.price, i.quantity],
      );
    await tx.query(
      "update customers set name=$2,email=coalesce(email,$3) where id=$1",
      [req.customer, delivery.name, delivery.email],
    );
    if (!payment)
      await tx.query("delete from cart_items where cart=$1", [req.customer]);
    return o;
  });
  res.json({
    id: order.id,
    total: order.total,
    status: order.status,
    gateway: order.gateway,
    key: process.env.RAZORPAY_KEY_ID,
  });
});
api.post("/payments", async (req, res) => {
  const { id, razorpay_payment_id, razorpay_signature } = req.body;
  const o = await lookup(
    req.db,
    "select * from orders where id=$1 and customer=$2",
    [field(id), req.customer],
  );
  if (!o?.gateway) fail("Unknown order.");
  const expected = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(o.gateway + "|" + field(razorpay_payment_id))
    .digest();
  const supplied = Buffer.from(field(razorpay_signature), "hex");
  if (
    supplied.length !== expected.length ||
    !timingSafeEqual(expected, supplied)
  )
    fail("Payment verification failed.");
  const paid = await gateway(
    "payments/" + encodeURIComponent(razorpay_payment_id),
  );
  if (
    paid.status !== "captured" ||
    paid.amount !== o.total * 100 ||
    paid.currency !== "INR" ||
    paid.order_id !== o.gateway
  )
    fail("Payment is awaiting confirmation.");
  await settle(req.db, id, req.customer);
  res.json({ ok: true });
});
api.post("/offer", async (req, res) => {
  const code = field(req.body.code).toUpperCase();
  const d = await lookup(
    req.db,
    "select percent from discounts where active and id=$1",
    [code],
  );
  if (!d) fail("This offer code is unavailable.");
  res.json({ code, percent: d.percent });
});
adminRoutes(api);
api.use((err, req, res, next) => {
  if (!err.status) console.error(err.message);
  res
    .status(err.status || 400)
    .json({
      error: err.status
        ? err.message
        : "Unable to complete this request. Please check your details.",
    });
});
