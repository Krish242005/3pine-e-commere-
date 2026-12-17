import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { api } from "./store.js";
import { database } from "./db.js";
process.env.THREEPINE_DATA = "memory://";
delete process.env.DATABASE_URL;
test("catalogue to confirmed order, isolated sessions, offers, moderation and admin operations", async (t) => {
  const server = express().use("/api", api).listen(0, "127.0.0.1");
  await new Promise((r) => server.on("listening", r));
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/api/";
  function client() {
    let cookie = "";
    return async (path, body, status = 200, auth = "") => {
      const res = await fetch(url + path, {
        method: body ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          cookie,
          authorization: auth,
        },
        body: body && JSON.stringify(body),
      });
      cookie = res.headers.get("set-cookie")?.split(";")[0] || cookie;
      const d = await res.json();
      assert.equal(res.status, status, JSON.stringify(d));
      return d;
    };
  }
  const user = client(),
    other = client();
  let s = await user("store");
  assert.equal(s.products.length, 5);
  assert.equal(s.banners.length, 2);
  const variant = "forest-2";
  await user("cart", { variant, quantity: 2, add: true });
  await user("cart", { variant: "lavender-1", quantity: 1, add: true });
  await user("cart", { variant, quantity: 3 });
  await user("cart", { variant: "lavender-1", quantity: 0 });
  assert.equal((await other("store")).cart.length, 0);
  await user("wishlist", { product: "forest", save: true });
  assert.deepEqual((await user("store")).wish, ["forest"]);
  await user("wishlist", { product: "forest", save: false });
  await user("newsletter", { email: "bad" }, 400);
  await user("newsletter", { email: "test@example.com" });
  await user("reviews", {
    name: "Test",
    rating: 4,
    body: "A gentle scent.",
    product: "forest",
  });
  assert.equal((await user("store")).reviews.length, 0);
  await user("admin", null, 403);
  await user("admin/products", { id: "forest", remove: true }, 403);
  const authServer = express()
    .get("/auth/v1/user", (req, res) =>
      res.json({
        id: "admin-fixture",
        email: "admin@example.com",
        app_metadata: { role: "admin" },
      }),
    )
    .listen(0, "127.0.0.1");
  await new Promise((r) => authServer.on("listening", r));
  t.after(() => authServer.close());
  process.env.VITE_SUPABASE_URL =
    "http://127.0.0.1:" + authServer.address().port;
  process.env.VITE_SUPABASE_ANON_KEY = "test";
  const a = client(),
    admin = (p, b) => a(p, b, 200, "Bearer fixture");
  await admin("admin/discounts", { id: "PINE10", percent: 10, active: true });
  assert.equal((await user("offer", { code: "pine10" })).percent, 10);
  await admin("admin/reviews", { id: "1", approved: true });
  assert.equal((await user("store")).reviews.length, 1);
  const d = {
    name: "Guest",
    email: "guest@example.com",
    address: "123 Example Road",
    city: "Pune",
    state: "Maharashtra",
    pin: "411001",
    phone: "9999999999",
    key: "test-1",
    method: "cod",
    code: "PINE10",
  };
  await user("orders", { ...d, pin: "1" }, 400);
  const order = await user("orders", d);
  assert.equal(order.total, Math.round(479 * 3 * 0.9));
  assert.equal((await user("orders", d)).id, order.id);
  s = await user("store");
  assert.equal(s.cart.length, 0);
  assert.equal(s.orders.length, 1);
  assert.equal((await other("store")).orders.length, 0);
  await admin("admin/orders", { id: order.id, status: "Shipped" });
  assert.equal((await user("store")).orders[0].status, "Shipped");
  await admin("admin/categories", { id: "test", name: "Test category" });
  await admin("admin/products", {
    id: "new",
    name: "Sample",
    category: "test",
    note: "Test",
    image: "/images/forest.webp",
    label: "100 g",
    price: 99,
    original: 110,
  });
  assert.ok((await user("store")).products.some((p) => p.id === "new"));
  await admin("admin/products", { id: "new", remove: true });
  assert.ok(!(await user("store")).products.some((p) => p.id === "new"));
  assert.equal(
    (await (await database()).query("select count(*) from order_items")).rows[0]
      .count,
    1,
  );
});
test("captured Razorpay webhook confirms the order exactly once", async (t) => {
  const { createHmac } = await import("node:crypto");
  const server = express().use("/api", api).listen(0, "127.0.0.1");
  await new Promise((r) => server.on("listening", r));
  t.after(() => server.close());
  const db = await database();
  await db.query("insert into customers(id) values('pay-user')");
  await db.query("insert into carts values('pay-user')");
  await db.query("insert into cart_items values('pay-user','forest-1',2)");
  await db.query(
    "insert into orders(id,customer,request_key,delivery,total,status,method,gateway) values('pay-order','pay-user','key','{}',279,'Awaiting payment','online','gateway-fixture')",
  );
  await db.query(
    "insert into order_items(order_id,variant,name,price,quantity) values('pay-order','forest-1','Forest',279,1)",
  );
  process.env.RAZORPAY_WEBHOOK_SECRET = "isolated-test-secret";
  const body = JSON.stringify({
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          order_id: "gateway-fixture",
          amount: 27900,
          currency: "INR",
          status: "captured",
        },
      },
    },
  });
  const send = (sig) =>
    fetch(
      "http://127.0.0.1:" + server.address().port + "/api/razorpay/webhook",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-razorpay-signature": sig,
        },
        body,
      },
    );
  assert.equal((await send("bad")).status, 403);
  const sig = createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(body)
    .digest("hex");
  assert.equal((await send(sig)).status, 200);
  assert.equal((await send(sig)).status, 200);
  assert.equal(
    (await db.query("select status from orders where id='pay-order'")).rows[0]
      .status,
    "Confirmed",
  );
  assert.equal(
    (await db.query("select quantity from cart_items where cart='pay-user'"))
      .rows[0].quantity,
    1,
  );
});
