import Stripe from "npm:stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.49.10";
import { amountInCents } from "./pricing.ts";

const env = (name: string) => Deno.env.get(name) ?? "";
const secret = env("STRIPE_SECRET_KEY");
const mode = env("CRUZA_BILLING_MODE") || "test";
const live = mode === "live";
const keyMatchesMode = (mode === "test" || live) &&
  new RegExp("^sk_" + mode + "_").test(secret);
const stripe = keyMatchesMode ? new Stripe(secret, {
  httpClient: Stripe.createFetchHttpClient(),
}) : null;
const verifier = Stripe.createSubtleCryptoProvider();
const site = env("CRUZA_BILLING_SITE").replace(/\/$/, "");
const origin = site ? new URL(site).origin : "";
const supabaseUrl = env("SUPABASE_URL");
const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
const publicKey = env("SUPABASE_ANON_KEY");
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

class RequestError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-cruza-club",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
  } });
}

async function syncSubscription(api: Stripe, subscriptionId: string) {
  const observed = new Date();
  const subscription = await api.subscriptions.retrieve(subscriptionId, {
    expand: ["latest_invoice"],
  });
  const { club, checkout } = subscription.metadata;
  if (subscription.livemode !== live || !uuid.test(club ?? "") || !uuid.test(checkout ?? "")) return;
  const admin = createClient(supabaseUrl, serviceKey);
  const { data: row, error: readError } = await admin.from("cruza_billing")
    .select("offer,cadence,seats,stripe_subscription").eq("club_id", club)
    .eq("checkout_id", checkout).maybeSingle();
  if (readError) throw readError;
  if (!row || (row.stripe_subscription && row.stripe_subscription !== subscription.id)) return;

  const item = subscription.items.data[0];
  const expected = amountInCents(row.offer, row.cadence, row.seats);
  if (subscription.items.data.length !== 1 || item.quantity !== 1 ||
      item.price.currency !== "eur" || item.price.unit_amount !== expected ||
      item.price.recurring?.interval !== row.cadence) {
    throw new Error("Unexpected subscription pricing");
  }

  const invoice = subscription.latest_invoice;
  const paid = subscription.status === "active" && typeof invoice === "object" &&
    invoice?.status === "paid";
  const cutoff = paid ? new Date(item.current_period_end * 1000).toISOString() : null;
  const customer = typeof subscription.customer === "string"
    ? subscription.customer : subscription.customer.id;

  const { error } = await admin.rpc("cruza_billing_sync", {
    p_club: club, p_checkout: checkout, p_subscription: subscription.id,
    p_customer: customer, p_status: subscription.status, p_paid_until: cutoff,
    p_observed: observed.toISOString(),
  });
  if (error) throw error;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return respond(null);
  if (req.method !== "POST") return respond({ message: "Méthode non autorisée" }, 405);
  if (!stripe || !origin || !serviceKey || !publicKey || !env("STRIPE_WEBHOOK_SECRET")) {
    return respond({ message: "Paiements indisponibles" }, 503);
  }

  try {
    const signature = req.headers.get("stripe-signature");
    if (signature) {
      let event: Stripe.Event;
      try {
        event = await stripe.webhooks.constructEventAsync(
          await req.text(), signature, env("STRIPE_WEBHOOK_SECRET"), undefined, verifier,
        );
      } catch {
        throw new RequestError(400, "Signature Stripe invalide");
      }
      if (event.livemode !== live) throw new RequestError(400, "Mode Stripe incompatible");
      switch (event.type) {
        case "checkout.session.completed":
        case "checkout.session.async_payment_succeeded": {
          const id = event.data.object.subscription;
          if (typeof id === "string") await syncSubscription(stripe, id);
          break;
        }
        case "customer.subscription.created":
        case "customer.subscription.updated":
        case "customer.subscription.deleted":
          await syncSubscription(stripe, event.data.object.id);
          break;
        case "invoice.paid":
        case "invoice.payment_failed": {
          const id = event.data.object.parent?.subscription_details?.subscription;
          if (typeof id === "string") await syncSubscription(stripe, id);
          break;
        }
      }
      return respond({ received: true });
    }

    if (req.headers.get("origin") !== origin) throw new RequestError(403, "Origine refusée");
    const authorization = req.headers.get("authorization") ?? "";
    if (!authorization.startsWith("Bearer ")) throw new RequestError(401, "Connexion requise");
    const input = await req.json().catch(() => null);
    if (!input || typeof input.club !== "string" || !uuid.test(input.club)) {
      throw new RequestError(400, "Espace invalide");
    }

    const client = createClient(supabaseUrl, publicKey, {
      global: { headers: { Authorization: authorization, "x-cruza-club": input.club } },
      auth: { persistSession: false },
    });
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user?.email_confirmed_at) throw new RequestError(401, "Connexion requise");
    const { data: offer, error: scopeError } = await client.rpc("cruza_billing_scope", {
      p_club: input.club,
    });
    if (scopeError) throw scopeError;
    if (!offer) throw new RequestError(403, "Droits de facturation requis");
    const back = new URL(site + "/");
    if (offer === "educateur") back.searchParams.set("essai", input.club);
    else if (typeof input.personal === "string" && uuid.test(input.personal)) {
      const { data: personalOffer, error: personalError } = await client.rpc("cruza_billing_scope", {
        p_club: input.personal,
      });
      if (personalError) throw personalError;
      if (personalOffer !== "educateur") throw new RequestError(403, "Espace personnel invalide");
      back.searchParams.set("essai", input.personal);
    } else {
      back.searchParams.set("club", input.club);
    }
    const resultUrl = new URL(back);

    if (input.action === "portal") {
      const admin = createClient(supabaseUrl, serviceKey);
      const { data: row, error } = await admin.from("cruza_billing")
        .select("stripe_customer").eq("club_id", input.club).maybeSingle();
      if (error) throw error;
      if (!row?.stripe_customer) throw new RequestError(404, "Aucun abonnement");
      const session = await stripe.billingPortal.sessions.create({
        customer: row.stripe_customer, return_url: back.toString(),
      });
      return respond({ url: session.url });
    }

    if (input.action !== "checkout") throw new RequestError(400, "Action inconnue");
    let amount: number;
    try {
      amount = amountInCents(offer, input.cadence, input.seats);
    } catch {
      throw new RequestError(400, "Offre ou nombre de places invalide");
    }
    const { data: draft, error } = await client.rpc("cruza_billing_checkout", {
      p_club: input.club, p_cadence: input.cadence, p_seats: input.seats,
    });
    if (error?.code === "23505" || error?.code === "22023") {
      throw new RequestError(409, error.message);
    }
    if (error) throw error;

    resultUrl.searchParams.set("paiement", "confirmation");
    resultUrl.searchParams.set("abonnement", input.club);
    const metadata = { club: input.club, checkout: draft.id };
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      expires_at: draft.expires - 600,
      client_reference_id: input.club,
      line_items: [{ quantity: 1, price_data: {
        currency: "eur", unit_amount: amount,
        recurring: { interval: draft.cadence },
        product_data: { name: offer === "club" ? "Cruza Club · " + draft.seats + " places" : "Cruza Éducateur" },
      } }],
      subscription_data: { metadata },
      success_url: resultUrl.toString(),
      cancel_url: back.toString(),
    }, { idempotencyKey: "cruza-" + mode + "-" + draft.id });

    if (session.status !== "open" || !session.url) {
      throw new RequestError(409, "Paiement déjà traité. Rechargez votre espace.");
    }
    return respond({ url: session.url });
  } catch (error) {
    if (error instanceof RequestError) return respond({ message: error.message }, error.status);
    if (error instanceof Stripe.errors.StripeError && error.param === "expires_at") {
      return respond({ message: "La session de paiement précédente expire bientôt. Réessayez après son expiration." }, 409);
    }
    console.error("Cruza billing failure", error instanceof Error ? error.name : "database");
    return respond({ message: "Le service de paiement est momentanément indisponible" }, 500);
  }
});
