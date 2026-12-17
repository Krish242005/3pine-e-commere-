import React, { useState, useEffect } from "react";
import { api, auth, fields, money } from "./client";
const keys = {
  products: ["name", "category", "note", "image", "label", "price", "original"],
  product_variants: ["product", "label", "price", "original"],
  categories: ["name"],
  discounts: ["percent"],
  banners: ["eyebrow", "title", "accent", "body", "image", "category"],
};
export default function Admin({ refresh, notify }) {
  const [uploading, U] = useState(false);
  const [data, set] = useState(null),
    [tab, T] = useState("products"),
    [edit, E] = useState(null);
  async function load() {
    try {
      set(await api("admin"));
    } catch (e) {
      notify(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function save(record) {
    try {
      await api("admin/" + tab, record);
      E(null);
      await load();
      await refresh();
      notify("Saved.");
    } catch (e) {
      notify(e.message);
    }
  }
  if (!data) return <p>Loading dashboard…</p>;
  return (
    <main className="page">
      <h1>Store dashboard</h1>
      <div className="tabs">
        {[
          "products",
          "product_variants",
          "categories",
          "orders",
          "customers",
          "discounts",
          "banners",
          "reviews",
        ].map((t) => (
          <button
            key={t}
            className={t === tab ? "selected" : ""}
            onClick={() => {
              T(t);
              E(null);
            }}
          >
            {t === "product_variants" ? "Variants" : t}
          </button>
        ))}
      </div>
      {keys[tab] && (
        <button className="primary" onClick={() => E({})}>
          Add {tab.slice(0, -1)}
        </button>
      )}
      {edit && (
        <form
          className="form"
          key={tab + edit.id}
          onSubmit={(e) => {
            e.preventDefault();
            const v = fields(e);
            save({ ...edit, ...v, active: v.active === "on" });
          }}
        >
          {["id", ...keys[tab]].map((k) => (
            <label key={k}>
              {k}
              <input
                required
                name={k}
                readOnly={k === "id" && !!edit.id}
                defaultValue={edit[k] ?? ""}
              />
            </label>
          ))}
          {tab === "discounts" && (
            <label>
              <input
                type="checkbox"
                name="active"
                defaultChecked={edit.active ?? true}
              />{" "}
              Active
            </label>
          )}
          {auth && keys[tab].includes("image") && (
            <label>
              Upload product photograph
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const f = e.target.files?.[0],
                    form = e.target.form;
                  if (!f) return;
                  U(true);
                  try {
                    const bucket = auth.storage.from("product-images");
                    const path =
                      crypto.randomUUID() +
                      "-" +
                      f.name.replace(/[^a-zA-Z0-9._-]/g, "_");
                    const { error } = await bucket.upload(path, f);
                    if (error) throw error;
                    form.elements.image.value =
                      bucket.getPublicUrl(path).data.publicUrl;
                  } catch (err) {
                    notify(err.message);
                  } finally {
                    U(false);
                  }
                }}
              />
            </label>
          )}
          <button disabled={uploading}>
            {uploading ? "Uploading…" : "Save changes"}
          </button>
          <button type="button" onClick={() => E(null)}>
            Cancel
          </button>
        </form>
      )}
      {data[tab].map((row) => (
        <article className="adminrow" key={row.id}>
          <strong>{row.name || row.email || row.title || row.id}</strong>{" "}
          {tab === "products" && !row.active && " · Archived"}
          {keys[tab] && (
            <>
              <button
                onClick={() =>
                  E({
                    ...row,
                    ...(tab === "products"
                      ? Object.fromEntries(
                          Object.entries(
                            data.product_variants.find(
                              (v) => v.id === row.id + "-1",
                            ) || {},
                          ).filter(([k]) => keys.products.includes(k)),
                        )
                      : {}),
                  })
                }
              >
                Edit
              </button>
              {tab !== "product_variants" && (
                <button
                  onClick={() =>
                    confirm("Remove this item?") &&
                    save({ ...row, remove: true })
                  }
                >
                  Remove
                </button>
              )}
            </>
          )}
          {tab === "orders" && (
            <>
              <p>
                {Object.values(row.delivery).join(" · ")} · {money(row.total)}
              </p>
              {data.order_items
                .filter((i) => i.order_id === row.id)
                .map((i) => (
                  <p key={i.id}>
                    {i.quantity} × {i.name}
                  </p>
                ))}
              <select
                aria-label="Order status"
                value={row.status}
                disabled={row.status === "Awaiting payment"}
                onChange={(e) => save({ ...row, status: e.target.value })}
              >
                {[
                  "Awaiting payment",
                  "Confirmed",
                  "Packed",
                  "Shipped",
                  "Delivered",
                  "Cancelled",
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </>
          )}
          {tab === "customers" && (
            <p>
              {row.email} ·{" "}
              {data.orders
                .filter((o) => o.customer === row.id)
                .map((o) => o.id + " " + money(o.total))
                .join(", ") || "No orders"}
            </p>
          )}
          {tab === "reviews" && (
            <>
              <p>
                {row.rating}/5 · {row.body}
              </p>
              <button onClick={() => save({ ...row, approved: !row.approved })}>
                {row.approved ? "Unpublish" : "Publish"}
              </button>
            </>
          )}
        </article>
      ))}
    </main>
  );
}
