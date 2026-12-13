import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { toValuationListItem, type McpValuationRow } from "../valuation";

export default defineTool({
  name: "list_valuations",
  title: "List saved valuations",
  description: "List the signed-in user's saved car valuations, newest first, with private-sale estimates and MOT expiry dates.",
  inputSchema: {
    limit: z.number().int().min(1).max(50).default(20).describe("Maximum number of valuations to return, from 1 to 50."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ limit }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("valuations")
      .select("id,make,model,year,mileage,registration,mot_expiry,private_value,condition_score,created_at,report")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) return { content: [{ type: "text", text: `Could not load valuations: ${error.message}` }], isError: true };
    const valuations = (data ?? []).map((row) => toValuationListItem(row as unknown as McpValuationRow));
    const text = valuations.length === 0
      ? "No saved valuations."
      : valuations.map((valuation) => {
        const car = valuation.vehicle;
        return `${valuation.id}: ${car.year} ${car.make} ${car.model} · ${valuation.mileageMiles.toLocaleString("en-GB")} miles`;
      }).join("\n");
    return { content: [{ type: "text", text }], structuredContent: { valuations } };
  },
});
