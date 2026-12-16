// Valu8 — is the Full Report for this valuation unlocked? Reads report_purchases (written only by
// stripe-webhook) and referral_shares (written only by the referral function) via the service role.
// The report unlocks from THIS, never from a return URL.
// Public: the valuation UUID is unguessable and only a boolean (plus how) is returned.
import { adminClient, corsHeaders, guard, json } from "../_shared/guard.ts";
import { reportEntitlement } from "../_shared/entitlement.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  // Polled after payment, so the cap is generous; it stops scripts walking ids, not people.
  const g = await guard(req, { feature: "entitlement", ipPerHour: 300 });
  if (g.response) return g.response;
  let body: any = {};
  try { body = await req.json(); } catch { /* empty */ }
  const db = adminClient();
  if (!db) return json({ paid: false });
  return json(await reportEntitlement(db, String(body?.valuationId ?? "")));
});
