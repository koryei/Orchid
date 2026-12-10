/**
 * Semantic MCP (Model Context Protocol) server surface for the UK Parliament
 * Treaties API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link TreatiesClient}.
 */
import { z } from "zod";
import { TreatiesClient } from "./client";

/** A single MCP tool exposing one treaties operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: TreatiesClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: TreatiesClient) => Promise<unknown>;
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
    handler: (args: unknown, client: TreatiesClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const idParam = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[^/\\%\r\n]+$/, "Identifier must not contain path separators or control characters")
  .describe("Resource identifier");

const int32 = z.number().int().min(0).max(2147483647).describe("32-bit non-negative integer");

const houseEnum = z.enum(["Commons", "Lords"]).describe("Parliamentary house to filter by");

const parliamentaryProcessEnum = z
  .enum(["NotConcluded", "Concluded"])
  .describe("Whether the parliamentary process is concluded");

const seriesEnum = z
  .enum(["CountrySeriesMembership", "EuropeanUnionSeriesMembership", "MiscellaneousSeriesMembership"])
  .describe("Treaty series membership type");

const treatyListQuerySchema = z
  .object({
    SearchText: z.string().max(512).optional().describe("Treaties containing the search text"),
    GovernmentOrganisationId: z
      .number()
      .int()
      .min(1)
      .max(2147483647)
      .optional()
      .describe("Treaties with the government organisation id specified"),
    Series: seriesEnum.optional(),
    ParliamentaryProcess: parliamentaryProcessEnum.optional(),
    DebateScheduled: z.boolean().optional().describe("Treaties which contain a scheduled debate"),
    MotionToNotRatify: z.boolean().optional().describe("Treaties which contain a motion to not ratify"),
    RecommendedNotRatify: z.boolean().optional().describe("Treaties which are recommended to not ratify"),
    House: houseEnum.optional(),
    Skip: int32.optional().describe("The number of records to skip from the first, default is 0"),
    Take: int32.optional().describe("The number of records to return, default is 20"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_business_item_by_id",
    description: "Returns a treaty business item (procedure step) by its identifier.",
    method: "GET",
    path: "/api/BusinessItem/{id}",
    inputSchema: z.object({ id: idParam }).strict(),
    handler: (input, client) => client.getBusinessItemById(input.id),
  }),
  defineTool({
    name: "get_organisations",
    description: "Returns every government organisation that can lay treaties before Parliament.",
    method: "GET",
    path: "/api/GovernmentOrganisation",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getOrganisations(),
  }),
  defineTool({
    name: "get_series_memberships",
    description: "Returns every treaty series membership (country, EU and miscellaneous series).",
    method: "GET",
    path: "/api/SeriesMembership",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getSeriesMemberships(),
  }),
  defineTool({
    name: "get_treaties",
    description:
      "Returns a paged list of treaties laid before Parliament, filterable by search text, organisation, series, parliamentary process, debate flags, motion flags, house and paging.",
    method: "GET",
    path: "/api/Treaty",
    inputSchema: treatyListQuerySchema,
    handler: (input, client) => client.getTreaties(input),
  }),
  defineTool({
    name: "get_treaty_by_id",
    description: "Returns the full detail of a single treaty by its identifier.",
    method: "GET",
    path: "/api/Treaty/{id}",
    inputSchema: z.object({ id: idParam }).strict(),
    handler: (input, client) => client.getTreatyById(input.id),
  }),
  defineTool({
    name: "get_business_items_by_treaty_id",
    description: "Returns the business items (procedure steps) belonging to the treaty with the given identifier.",
    method: "GET",
    path: "/api/Treaty/{id}/BusinessItems",
    inputSchema: z.object({ id: idParam }).strict(),
    handler: (input, client) => client.getBusinessItemsByTreatyId(input.id),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: TreatiesClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
