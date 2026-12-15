// Valu8 — Generates ready-to-post car adverts using Lovable AI.
// Signed-in callers (JWT user): only for their own valuation, and only once its report is paid for while the
// report paywall is on (same switch as create-checkout-session); admins for any valuation. Without an account, only for a valuation whose £2.99 report is
// unlocked (paid purchase or redeemed referral):
//  - the guest who made it (guest token hash) can write and rewrite the advert, capped per valuation per day;
//  - anyone else holding the link to that paid report (the payer on another device, or a shared link) gets the
//    advert already kept with the report, or has the first one written. They can never rewrite it.
// Both build the prompt from the stored valuation, never from client-sent figures, and keep the result on the
// valuation so every later view (and the PDF) has it.
import { adminClient, checkLimit, corsHeaders, guard, isAdminUser, json, premiumEnforced } from "../_shared/guard.ts";
import { capturePosthogAiGeneration } from "../_shared/posthog.ts";
import { guestOwns, reportEntitlement, UUID_RE } from "../_shared/entitlement.ts";
import { accountAdvertAllowed, advertAccess, advertRequestFromValuation, advertUserText, cleanLocation, savedAdvert, type AdvertRequest } from "../_shared/advertRequest.ts";

const GUEST_ADVERTS_PER_VALUATION_PER_DAY = 5;
/** Link viewers only ever trigger the first advert; this caps retries if writing or saving it keeps failing. */
const LINK_ADVERTS_PER_VALUATION_PER_DAY = 3;

const SYSTEM_PROMPT = `You are Valu8's expert UK car-advert copywriter. You write adverts for PRIVATE sellers that sound natural, enthusiastic but never overhyped or salesy. Honest, warm, confident. UK English. Use £ for prices.

You will be given vehicle data and must produce three versions:
- short: 40-70 words. For Facebook Marketplace / Gumtree. Punchy, scannable, key facts.
- medium: 110-160 words. Balanced detail, a few short paragraphs.
- full: 220-320 words. AutoTrader-style with sections: a quick intro, a "Highlights" bullet list (use • bullets), a paragraph on condition/history, and a closing call-to-action with viewing/contact line.

Rules:
- Always include: year, make, model, mileage, MOT info if provided, asking price, location if provided.
- Never invent service history, owners, accidents, or features not implied by the data.
- Use only facts given in the data. Leave out anything marked "not provided" or "not assessed"; never state or imply a condition rating that was not given.
- No emojis except optionally a single 🚗 or ✅ in the full version.
- End each version with a clear call-to-action (e.g. "Viewings welcome", "Serious enquiries only please").
- Write in first person ("I'm selling...") — it's a private seller.
- Always reply by calling the provided function. Never write JSON in plain text.`;

const TOOL = {
  type: "function",
  function: {
    name: "valu8_advert",
    description: "Return three advert versions for the vehicle.",
    parameters: {
      type: "object",
      properties: {
        short: { type: "string" },
        medium: { type: "string" },
        full: { type: "string" },
      },
      required: ["short", "medium", "full"],
      additionalProperties: false,
    },
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const g = await guard(req, { feature: "advert", requireUser: false, perMinute: 6, perDay: 40, ipPerHour: 60 });
  if (g.response) return g.response;
  try {
    const raw = (await req.json().catch(() => null)) as any;
    let body: AdvertRequest;
    let guestValuation: { id: string; report: any; firstOnly: boolean } | null = null;
    if (g.userId && raw?.linkView !== true) {
      // Checked before anything is sent to the AI: own valuation, and paid for while the report paywall is on.
      const valuationId = String(raw?.valuationId ?? "");
      if (!UUID_RE.test(valuationId)) return json({ error: "Please refresh the page and try again.", code: "valuation_required" }, 400);
      const db = adminClient();
      if (!db) return json({ error: "Service unavailable" }, 503);
      const { data: own } = await db.from("valuations").select("id, user_id").eq("id", valuationId).maybeSingle();
      if (!own) return json({ error: "Valuation not found." }, 404);
      const isOwner = (own as any).user_id === g.userId;
      const paywallOn = premiumEnforced() || (Deno.env.get("REPORT_CHECKOUT_ENABLED") ?? "true").toLowerCase() === "true";
      const paid = isOwner && paywallOn ? (await reportEntitlement(db, valuationId)).paid : false;
      const isAdmin = (isOwner && (paid || !paywallOn)) ? false : await isAdminUser(g.userId);
      if (!accountAdvertAllowed({ isOwner, isAdmin, paid, paywallOn })) {
        return isOwner
          ? json({ error: "The advert comes with the full report.", code: "not_paid" }, 402)
          : json({ error: "Not your valuation." }, 403);
      }
      body = raw as AdvertRequest;
    } else {
      // No-account path (and a signed-in viewer of someone else's shared link): the report must be paid for.
      const valuationId = String(raw?.valuationId ?? "");
      if (!UUID_RE.test(valuationId)) return json({ error: "Please sign in to continue." }, 401);
      const db = adminClient();
      if (!db) return json({ error: "Service unavailable" }, 503);
      const { data: row } = await db.from("valuations")
        .select("id, user_id, guest_token_hash, make, model, year, mileage, registration, mot_expiry, report")
        .eq("id", valuationId).maybeSingle();
      if (!row) return json({ error: "Valuation not found." }, 404);
      const ent = await reportEntitlement(db, valuationId);
      const saved = savedAdvert((row as any).report);
      const access = advertAccess({ guestOwner: await guestOwns(row, raw?.guestToken), paid: ent.paid, hasSaved: !!saved });
      if (access === "not_paid") return json({ error: "The advert comes with the full report.", code: "not_paid" }, 402);
      // Link viewer and an advert is already kept with the report: hand it back, nothing is written.
      if (access === "link_saved") return json({ advert: saved!.adverts, location: saved!.location, saved: true });
      const [key, cap] = access === "owner"
        ? [`advert:guest:v:${valuationId}:d`, GUEST_ADVERTS_PER_VALUATION_PER_DAY]
        : [`advert:link:v:${valuationId}:d`, LINK_ADVERTS_PER_VALUATION_PER_DAY];
      if (!(await checkLimit(key, 86400, cap))) {
        return json({ error: "You've made a few adverts for this car today. Edit the last one, or try again tomorrow." }, 429);
      }
      // A link viewer never sets the location: only the owner's own words go into an advert kept with the report.
      const built = advertRequestFromValuation(row, access === "owner" ? raw?.location : undefined);
      if (!built) return json({ error: "This valuation doesn't have enough detail for an advert." }, 400);
      body = built;
      guestValuation = { id: valuationId, report: (row as any).report ?? {}, firstOnly: access === "link_first" };
    }
    if (!body?.make || !body?.model || !body?.year || !body?.price) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = (Deno.env.get("AI_API_KEY") || Deno.env.get("LOVABLE_API_KEY"));
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const userText = advertUserText(body);

    const aiStart = Date.now();
    const aiModel = Deno.env.get("AI_MODEL") || "google/gemini-2.5-flash";
    const aiResp = await fetch(Deno.env.get("AI_GATEWAY_URL") || "https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: aiModel,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userText },
        ],
        tools: [TOOL],
        tool_choice: { type: "function", function: { name: "valu8_advert" } },
      }),
    });
    const aiLatency = Date.now() - aiStart;

    if (!aiResp.ok) {
      const txt = await aiResp.text();
      console.error("AI gateway error:", aiResp.status, txt);
      capturePosthogAiGeneration({
        model: aiModel, latencyMs: aiLatency, httpStatus: aiResp.status,
        isError: true, errorMessage: txt.slice(0, 300), feature: "generate-advert",
        distinctId: g.userId ?? null,
      });
      if (aiResp.status === 429) return new Response(JSON.stringify({ error: "Rate limit exceeded — please try again shortly." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (aiResp.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      return new Response(JSON.stringify({ error: "AI generation failed" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const data = await aiResp.json();
    const toolCall = data?.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) throw new Error("AI did not return advert");
    const advert = JSON.parse(toolCall.function.arguments);

    capturePosthogAiGeneration({
      model: aiModel, latencyMs: aiLatency, httpStatus: 200,
      inputTokens: data?.usage?.prompt_tokens,
      outputTokens: data?.usage?.completion_tokens,
      totalTokens: data?.usage?.total_tokens,
      feature: "generate-advert",
      distinctId: g.userId ?? null,
      extra: { make: body.make, model: body.model, year: body.year },
    });


    if (guestValuation) {
      // No account here, so the browser can't write to valuations (RLS): keep the advert on the valuation.
      // The owning guest's valuation has no user; a link viewer's first advert may belong to an account's valuation,
      // and is only kept when none has been saved in the meantime.
      const db = adminClient()!;
      const kept = { adverts: { short: String(advert.short ?? ""), medium: String(advert.medium ?? ""), full: String(advert.full ?? "") }, location: guestValuation.firstOnly ? "" : cleanLocation(raw?.location) ?? "", savedAt: new Date().toISOString() };
      if (guestValuation.firstOnly) {
        const { data: now } = await db.from("valuations").select("report").eq("id", guestValuation.id).maybeSingle();
        const already = savedAdvert((now as any)?.report);
        if (already) return json({ advert: already.adverts, location: already.location, saved: true });
        const { error: saveErr } = await db.from("valuations").update({ report: { ...((now as any)?.report ?? guestValuation.report), advert: kept } }).eq("id", guestValuation.id);
        if (saveErr) console.warn("link advert save failed", saveErr.message);
        return json({ advert: kept.adverts, location: kept.location, saved: !saveErr });
      }
      const { error: saveErr } = await db.from("valuations").update({ report: { ...guestValuation.report, advert: kept } }).eq("id", guestValuation.id).is("user_id", null);
      if (saveErr) console.warn("guest advert save failed", saveErr.message);
    }

    return new Response(JSON.stringify({ advert }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200,
    });
  } catch (e) {
    console.error("generate-advert error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
