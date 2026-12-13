import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listValuationsTool from "./tools/list-valuations";
import getValuationTool from "./tools/get-valuation";

// Vite inlines the stable ref; the published SUPABASE_URL may be a proxy.
const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "valu8-uk-car-valuations",
  title: "Valu8: UK Car Valuations",
  version: "0.1.0",
  instructions: "Read the signed-in user's own saved Valu8 valuations. Tools expose private-sale estimates and DVSA MOT summaries; full paid selling guidance remains in the app.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
    requireOAuthClientClaim: true,
  }),
  tools: [listValuationsTool, getValuationTool],
});
