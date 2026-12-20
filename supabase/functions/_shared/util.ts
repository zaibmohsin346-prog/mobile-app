// Shared helpers for BuildLink Edge Functions.
import Stripe from "npm:stripe@17";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { httpClient: Stripe.createFetchHttpClient() });

/** Service-role client: bypasses row level security, so every function checks permissions itself. */
export const admin: SupabaseClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** The signed-in caller, from the request's Authorization header. */
export async function caller(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Sign in again.");
  const { data: profile } = await admin.from("profiles").select("*").eq("id", data.user.id).single();
  if (!profile) throw new HttpError(403, "Finish setting up your account first.");
  return profile as { id: string; role: string; name: string; stripe_account_id: string | null; payouts_enabled: boolean };
}

/** Wraps a handler with CORS, JSON parsing and error responses. */
export function serve(handler: (req: Request, body: Record<string, unknown>) => Promise<Response>) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
    try {
      const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
      return await handler(req, body);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      console.error(e);
      return json({ error: e instanceof HttpError ? e.message : "Something went wrong. Please try again." }, status);
    }
  });
}

/** Money in fils (Stripe's smallest AED unit). */
export const fils = (aed: number) => Math.round(Number(aed) * 100);
export const feePct = () => Number(Deno.env.get("PLATFORM_FEE_PCT") ?? "10");
