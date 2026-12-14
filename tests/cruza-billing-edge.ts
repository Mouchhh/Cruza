import assert from "node:assert/strict";

const cluster = "https://cruza-example.supabase.co";
const site = "https://preview.example.com";
const hookKey = "whsec_local_fixture";
const club = "10000000-0000-0000-0000-000000000001";
const checkout = "10000000-0000-0000-0000-000000000005";
Deno.env.set("SUPABASE_URL", cluster);
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "local_admin");
Deno.env.set("SUPABASE_ANON_KEY", "local_anon");
const mode = Deno.args.includes("--live") ? "live" : "test";
const live = mode === "live";
Deno.env.set("CRUZA_BILLING_MODE", mode);
Deno.env.set("STRIPE_SECRET_KEY", `sk_${mode}_local_fixture`);
Deno.env.set("STRIPE_WEBHOOK_SECRET", hookKey);
Deno.env.set("CRUZA_BILLING_SITE", site);
let handler: (request: Request) => Promise<Response>;
Object.defineProperty(Deno, "serve", { value: (fn: typeof handler) => { handler = fn; } });
const applied: Record<string, unknown>[] = [];
let requested = 0;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.pathname === "/auth/v1/user") return Response.json({ id: "fake-user", email_confirmed_at: "yes" });
  if (url.pathname.endsWith("/rpc/cruza_billing_scope")) return Response.json("educateur");
  if (url.pathname.endsWith("/rpc/cruza_billing_checkout")) {
    return Response.json({ id: checkout, cadence: "month", expires: Math.floor(Date.now()/1000)+3600 });
  }
  if (url.pathname === "/v1/checkout/sessions") {
    const form = new URLSearchParams(String(init?.body));
    assert.equal(form.get("line_items[0][price_data][unit_amount]"), "800");
    assert.equal(form.get("subscription_data[metadata][checkout]"), checkout);
    assert.equal(new Headers(init?.headers).get("idempotency-key"), "cruza-" + mode + "-" + checkout);
    return Response.json({ status: "open", url: "https://checkout.stripe.com/c/test" });
  }
  if (url.pathname === "/v1/subscriptions/sub_local") {
    requested++;
    return Response.json({
      id: "sub_local", livemode: live, metadata: { club, checkout },
      status: "active", customer: "cus_local", latest_invoice: {status: "paid"},
      items: { data: [{ current_period_end: 2000000000, quantity: 1,
        price: { currency: "eur", unit_amount: 800, recurring: {interval: "month"} } }] },
    });
  }
  if (url.pathname === "/rest/v1/cruza_billing") {
    return Response.json({offer: "educateur",cadence: "month",seats: 1,stripe_subscription: null});
  }
  if (url.pathname.endsWith("/rpc/cruza_billing_sync")) {
    applied.push(JSON.parse(String(init?.body)));
    return new Response(null, {status: 204});
  }
  throw new Error("Unexpected upstream " + url.pathname);
};
await import("../supabase/functions/cruza-billing/index.ts");
const headers = { origin: site, authorization: "Bearer mock", "Content-Type": "application/json" };
const input = JSON.stringify({ action: "checkout", club, cadence: "month", seats: 1 });
const req = () => new Request(cluster, {method: "POST", headers, body: input});
assert.equal((await handler!(req())).status, 200);
const invalid = await handler!(new Request(cluster, {
 method: "POST", headers: {"stripe-signature": "invalid"}, body: "{}",
}));
assert.equal(invalid.status, 400);
assert.equal(requested, 0);
const epoch = Math.floor(Date.now() / 1000);
const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(hookKey),
 {name: "HMAC", hash: "SHA-256"}, false, ["sign"]);
async function paidEvent(livemode: boolean) {
 const body = JSON.stringify({type: "invoice.paid", livemode, data: {object: {
  parent: {subscription_details: {subscription: "sub_local"}},
 }}});
 const raw = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(epoch + "." + body));
 const hex = Array.from(new Uint8Array(raw), b => b.toString(16).padStart(2, "0")).join("");
 return handler!(new Request(cluster, {
  method: "POST", headers: {"stripe-signature": "t=" + epoch + ",v1=" + hex}, body,
 }));
}
assert.equal((await paidEvent(!live)).status, 400);
assert.equal(applied.length, 0);
assert.equal((await paidEvent(live)).status, 200);
assert.equal(applied.length, 1);
assert.equal(applied[0].p_subscription, "sub_local");
assert.equal(applied[0].p_paid_until, "2033-05-18T03:33:20.000Z");
console.log("Checkout, signature Stripe et activation validés avec des services simulés");
