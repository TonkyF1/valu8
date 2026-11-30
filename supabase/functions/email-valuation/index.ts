// Valu8 — "Email me this valuation": sends one copy of a free valuation to an address the visitor typed,
// only when they ticked the consent box. Transactional (they asked for it): no marketing opt-in is set here.
// Same Resend sender, template and signed one-click unsubscribe as the report email (email-dispatch);
// suppressed addresses are never emailed. Only the valuation's owner can send it: the signed-in user who
// made it, or the guest whose device token made it. At most 3 copies per valuation, rate-limited by IP and email.
// The only thing stored is the email_log row recording the send (template valuation-copy-N, recipient).
import { adminClient, checkLimit, clientIp, corsHeaders, json, resolveUser } from "../_shared/guard.ts";
import { makeUnsubToken, sendEmail, unsubUrl } from "../_shared/email.ts";
import { buildReportEmail } from "../_shared/emailTemplates.ts";
import { reportEntitlement } from "../_shared/entitlement.ts";
import { GUEST_TOKEN_RE, sha256Hex } from "../_shared/adverts.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MAX_COPIES = 3;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const b = await req.json().catch(() => null);
    const valuationId = String(b?.valuationId ?? "");
    const email = typeof b?.email === "string" ? b.email.trim().toLowerCase() : "";
    if (!UUID.test(valuationId)) return json({ error: "Invalid valuation." }, 400);
    if (!EMAIL_RE.test(email) || email.length > 254) return json({ error: "Enter a valid email." }, 400);
    // Explicit consent: the box must have been ticked for this send.
    if (b?.consent !== true) return json({ error: "Tick the box to confirm you want this emailed to you." }, 400);

    const ip = clientIp(req);
    if (!(await checkLimit(`email-valuation:ip:${ip}:h`, 3600, 5))) return json({ error: "Too many attempts. Try again later." }, 429);
    if (!(await checkLimit(`email-valuation:email:${email}:d`, 86400, 3))) return json({ ok: true });

    const admin = adminClient();
    if (!admin) return json({ error: "Please try again later." }, 500);
    const { data: v } = await admin.from("valuations")
      .select("id, user_id, guest_token_hash, make, model, year, mileage, registration, private_value, report, photo_urls, mot_expiry")
      .eq("id", valuationId).maybeSingle();
    if (!v || !(Number(v.private_value) > 0)) return json({ error: "This valuation can't be emailed." }, 404);

    // Owner only.
    const uid = await resolveUser(req);
    const guestToken = typeof b?.guestToken === "string" && GUEST_TOKEN_RE.test(b.guestToken) ? b.guestToken : null;
    const owner = v.user_id ? uid === v.user_id : !!guestToken && !!v.guest_token_hash && (await sha256Hex(guestToken)) === v.guest_token_hash;
    if (!owner) return json({ error: "Only the person who made this valuation can email it." }, 403);

    // Unsubscribed addresses get nothing (and we don't say so).
    const { data: sup } = await admin.from("email_suppressions").select("email").eq("email", email).maybeSingle();
    if (sup) return json({ ok: true });

    let template: string | null = null;
    for (let n = 1; n <= MAX_COPIES && !template; n++) {
      const t = `valuation-copy-${n}`;
      const { error } = await admin.from("email_log").insert({ template: t, item_id: v.id, recipient: email });
      if (!error) template = t;
    }
    if (!template) return json({ error: "This valuation has already been emailed 3 times." }, 429);

    const unsubscribe = unsubUrl(await makeUnsubToken({ e: email, u: v.user_id ?? undefined }));
    const entitled = (await reportEntitlement(admin, String(v.id))).paid;
    const m = buildReportEmail("valuation", v, unsubscribe, entitled);
    const r = await sendEmail({ to: email, subject: m.subject, html: m.html, text: m.text, unsubscribe, idempotencyKey: `${template}-${v.id}` });
    if (!r.ok) {
      await admin.from("email_log").delete().eq("template", template).eq("item_id", v.id);
      return json({ error: "We couldn't send that just now. Please try again." }, 502);
    }
    if (r.id) await admin.from("email_log").update({ provider_id: r.id }).eq("template", template).eq("item_id", v.id);
    return json({ ok: true });
  } catch (e) {
    console.error("email-valuation", e);
    return json({ error: "Please try again later." }, 500);
  }
});
