import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const auth = url && key ? createClient(url, key) : null;
export const money = (n) => "₹" + Number(n).toLocaleString("en-IN");
export const go = (path) => {
  location.hash = path;
};
export async function api(path, body) {
  const session = auth && (await auth.auth.getSession()).data.session;
  const r = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(session ? { Authorization: "Bearer " + session.access_token } : {}),
    },
    body: body && JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Please try again.");
  return data;
}
export const fields = (e) => Object.fromEntries(new FormData(e.currentTarget));
