import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { toValuationDetail, type McpValuationRow } from "../valuation";

export default defineTool({
  name: "get_valuation",
  title: "Get a saved valuation",
  description: "Read one of the signed-in user's saved valuations, including its private-sale estimate and DVSA MOT summary.",
  inputSchema: {
    valuation_id: z.string().uuid().describe("The valuation ID returned by list_valuations."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ valuation_id }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("valuations")
      .select("id,make,model,year,mileage,registration,mot_expiry,private_value,condition_score,created_at,report")
      .eq("id", valuation_id)
      .maybeSingle();
    if (error) return { content: [{ type: "text", text: `Could not load valuation: ${error.message}` }], isError: true };
    if (!data) return { content: [{ type: "text", text: "Valuation not found or not accessible." }], isError: true };
    const valuation = toValuationDetail(data as unknown as McpValuationRow);
    const car = valuation.vehicle;
    return {
      content: [{ type: "text", text: `${car.year} ${car.make} ${car.model}: saved valuation ${valuation.id}.` }],
      structuredContent: { valuation },
    };
  },
});
