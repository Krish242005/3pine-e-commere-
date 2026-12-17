import { database } from "./db.js";
import { localAuth, digest } from "./local-auth.js";
import { randomBytes, randomUUID } from "node:crypto";
const email = process.argv[2]?.toLowerCase();
if (!localAuth() || !/^\S+@\S+\.\S+$/.test(email || ""))
  throw Error(
    "Supply a local administrator email. Hosted admins use Supabase app_metadata.",
  );
const db = await database(),
  id = randomUUID(),
  password = randomBytes(24).toString("base64url"),
  encoded = await digest(password);
await db.transaction(async (tx) => {
  await tx.query("insert into customers(id,email) values($1,$2)", [id, email]);
  await tx.query("insert into carts values($1)", [id]);
  await tx.query("insert into local_accounts values($1,$2,$3,true)", [
    id,
    email,
    encoded,
  ]);
});
console.log(
  "Created local administrator " +
    email +
    ". Your generated password is " +
    password,
);
await db.close();
