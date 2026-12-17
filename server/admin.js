import { fail, field, integer, rows } from "./store.js";
export function adminRoutes(api) {
  api.use("/admin", (req, res, next) =>
    req.admin
      ? next()
      : res.status(403).json({ error: "Administrator access required." }),
  );
  api.get("/admin", async (req, res) => {
    const result = {};
    for (const t of [
      "products",
      "product_variants",
      "categories",
      "orders",
      "order_items",
      "customers",
      "discounts",
      "banners",
      "reviews",
    ])
      result[t] = await rows(req.db, "select * from " + t + " order by 1");
    res.json(result);
  });
  api.post("/admin/:type", async (req, res) => {
    const { type } = req.params,
      b = req.body;
    let id = field(String(b.id || ""), 100);
    await req.db.transaction(async (tx) => {
      if (b.remove) {
        if (type === "products")
          await tx.query("update products set active=false where id=$1", [id]);
        else if (
          ["categories", "discounts", "banners", "reviews"].includes(type)
        )
          await tx.query("delete from " + type + " where id=$1", [id]);
        else fail("Unsupported operation.");
        return;
      }
      switch (type) {
        case "products":
          await tx.query(
            "insert into products values($1,$2,$3,$4,$5,true) on conflict(id) do update set name=excluded.name,category=excluded.category,note=excluded.note,image=excluded.image,active=true",
            [
              id,
              field(b.name),
              field(b.category),
              field(b.note),
              field(b.image, 1500),
            ],
          );
          await tx.query(
            "insert into product_variants values($1,$2,$3,$4,$5) on conflict(id) do update set label=excluded.label,price=excluded.price,original=excluded.original",
            [
              id + "-1",
              id,
              field(b.label),
              integer(+b.price, 1, 100000),
              integer(+b.original, +b.price, 100000),
            ],
          );
          break;
        case "product_variants":
          await tx.query(
            "insert into product_variants values($1,$2,$3,$4,$5) on conflict(id) do update set label=excluded.label,price=excluded.price,original=excluded.original",
            [
              id,
              field(b.product),
              field(b.label),
              integer(+b.price, 1, 100000),
              integer(+b.original, +b.price, 100000),
            ],
          );
          break;
        case "categories":
          await tx.query(
            "insert into categories values($1,$2) on conflict(id) do update set name=excluded.name",
            [id, field(b.name)],
          );
          break;
        case "discounts":
          await tx.query(
            "insert into discounts values($1,$2,$3) on conflict(id) do update set percent=excluded.percent,active=excluded.active",
            [id.toUpperCase(), integer(+b.percent, 1, 90), b.active === true],
          );
          break;
        case "banners":
          await tx.query(
            "insert into banners values($1,$2,$3,$4,$5,$6,$7) on conflict(id) do update set eyebrow=excluded.eyebrow,title=excluded.title,accent=excluded.accent,body=excluded.body,image=excluded.image,category=excluded.category",
            [
              id,
              ...[
                "eyebrow",
                "title",
                "accent",
                "body",
                "image",
                "category",
              ].map((k) => field(b[k], 1500)),
            ],
          );
          break;
        case "orders":
          if (
            ![
              "Confirmed",
              "Packed",
              "Shipped",
              "Delivered",
              "Cancelled",
            ].includes(b.status)
          )
            fail("Invalid status.");
          await tx.query(
            "update orders set status=$2 where id=$1 and status<>'Awaiting payment'",
            [id, b.status],
          );
          break;
        case "reviews":
          await tx.query("update reviews set approved=$2 where id=$1", [
            id,
            b.approved === true,
          ]);
          break;
        default:
          fail("Unsupported operation.");
      }
    });
    res.json({ ok: true });
  });
}
