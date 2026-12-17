import {
  randomBytes,
  scrypt as derive,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
const scrypt = promisify(derive);
export const localAuth = () =>
  !process.env.DATABASE_URL && !process.env.VITE_SUPABASE_URL;
export async function digest(password) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await scrypt(password, salt, 64)).toString("hex");
}
export function cookie(res, raw, secure) {
  res.cookie("pine_session", raw, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    maxAge: 2592000000,
    path: "/",
  });
}
export function localAccountRoutes(api, fail) {
  const attempts = new Map();
  api.post("/account", async (req, res) => {
    if (!localAuth()) fail("Use the email sign-in link.", 403);
    const { action, password } = req.body,
      email = String(req.body.email || "")
        .trim()
        .toLowerCase();
    if (action === "logout") {
      await req.db.query("delete from sessions where token=$1", [
        req.sessionHash,
      ]);
      res.clearCookie("pine_session", { path: "/" });
      return res.json({ ok: true });
    }
    if (req.localUser) fail("You are already signed in.");
    if (
      !["register", "login"].includes(action) ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      email.length > 200 ||
      typeof password !== "string" ||
      password.length < 10 ||
      password.length > 200
    )
      fail("Enter a valid email and a password of 10–200 characters.");
    const now = Date.now();
    for (const [ip, rec] of attempts) if (rec.until < now) attempts.delete(ip);
    const record = attempts.get(req.ip) || { n: 0, until: now + 600000 };
    if (++record.n > 25) fail("Too many attempts. Try again later.", 429);
    attempts.set(req.ip, record);
    const found = (
      await req.db.query("select * from local_accounts where email=$1", [email])
    ).rows[0];
    let owner = req.customer,
      encoded;
    if (action === "register") {
      if (found) fail("Unable to register that email.");
      encoded = await digest(password);
    } else {
      const [salt, hash] = (
        found?.password || "0000000000000000:" + "00".repeat(64)
      ).split(":");
      const actual = await scrypt(password, salt, 64);
      if (!found || !timingSafeEqual(actual, Buffer.from(hash, "hex")))
        fail("Email or password is incorrect.", 401);
      owner = found.customer;
    }
    const raw = randomBytes(32).toString("hex");
    await req.db.transaction(async (tx) => {
      if (action === "register") {
        await tx.query(
          "insert into local_accounts(customer,email,password) values($1,$2,$3)",
          [owner, email, encoded],
        );
        await tx.query("update customers set email=$1 where id=$2", [
          email,
          owner,
        ]);
      } else if (owner !== req.customer) {
        await tx.query(
          "insert into cart_items select $1,variant,quantity from cart_items where cart=$2 on conflict(cart,variant) do update set quantity=least(99,cart_items.quantity+excluded.quantity)",
          [owner, req.customer],
        );
        await tx.query("delete from cart_items where cart=$1", [req.customer]);
        await tx.query(
          "insert into wishlists select $1,product from wishlists where customer=$2 on conflict do nothing",
          [owner, req.customer],
        );
        await tx.query("update orders set customer=$1 where customer=$2", [
          owner,
          req.customer,
        ]);
      }
      await tx.query("delete from sessions where token=$1", [req.sessionHash]);
      await tx.query(
        "insert into sessions values($1,$2,now()+interval '30 days')",
        [createHash("sha256").update(raw).digest("hex"), owner],
      );
    });
    cookie(res, raw, req.secure);
    res.json({ ok: true });
  });
}
