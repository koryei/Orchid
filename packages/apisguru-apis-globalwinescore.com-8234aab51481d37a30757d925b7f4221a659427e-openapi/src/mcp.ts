/**
 * Semantic MCP (Model Context Protocol) server surface for the GlobalWineScore API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link GlobalWineScoreClient}.
 */
import { z } from "zod";
import { GlobalWineScoreClient } from "./client";

/** A single MCP tool exposing one GlobalWineScore operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: GlobalWineScoreClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: GlobalWineScoreClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: GlobalWineScoreClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared query schemas ------------------------------------------------

const wineId = z
  .array(z.number().int().positive())
  .min(1)
  .describe("Exact wine id(s); repeat the parameter to filter on several wines");

const filters = {
  wine_id: wineId.optional(),
  vintage: z.string().min(1).max(16).describe("The vintage to search against").optional(),
  color: z.enum(["red", "white", "pink"]).describe("The lowercase colour of the wine").optional(),
  is_primeurs: z.boolean().describe("Only show en primeur GlobalWineScores").optional(),
  lwin: z.string().min(1).max(32).describe("L-WIN wine identifier").optional(),
  lwin_11: z.string().min(1).max(32).describe("L-WIN wine/vintage identifier").optional(),
  limit: z.number().int().nonnegative().describe("Number of results per page (default 100)").optional(),
  offset: z.number().int().nonnegative().describe("Initial index from which to return results").optional(),
  ordering: z
    .enum(["date", "-date", "score", "-score"])
    .describe("Field to order by; prefix with '-' for descending (default '-date')")
    .optional(),
  format: z.enum(["json", "xml"]).describe("Rendering format (default json)").optional(),
};

const scoreQuerySchema = z.object({ ...filters }).strict();

// ---- tools ---------------------------------------------------------------

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_historical_gws",
    description:
      "Returns the full history of GlobalWineScores. Requires a business plan. Supports filtering by wine id, vintage, colour, en primeur flag, L-WIN identifiers, pagination and ordering.",
    method: "GET",
    path: "/globalwinescores/",
    inputSchema: scoreQuerySchema,
    handler: (input, client) => client.listHistoricalGws(input),
  }),
  defineTool({
    name: "list_latest_gws",
    description:
      "Returns the latest GlobalWineScore available per wine/vintage. Supports the same filters, pagination and ordering as the historical listing.",
    method: "GET",
    path: "/globalwinescores/latest/",
    inputSchema: scoreQuerySchema,
    handler: (input, client) => client.listLatestGws(input),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: GlobalWineScoreClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
