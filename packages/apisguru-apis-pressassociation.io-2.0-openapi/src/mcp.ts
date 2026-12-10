/**
 * Semantic MCP (Model Context Protocol) server surface for the Press Association TV API v2.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link TvClient}.
 */
import { z } from "zod";
import { TvClient } from "./client";

/** A single MCP tool exposing one TV API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: TvClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: TvClient) => Promise<unknown>;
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
    handler: (args: unknown, client: TvClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

const identifier = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(128)
    .regex(/^[A-Za-z0-9._:-]+$/, `${label} must not contain path separators`)
    .describe(`Press Association ${label}`);

const assetId = identifier("asset identifier");
const catalogueId = identifier("catalogue identifier");
const channelId = identifier("channel identifier");
const contributorId = identifier("contributor identifier");
const featureId = identifier("feature identifier");
const platformId = identifier("platform identifier");

const aliases = z.boolean().optional().describe("Flag to display Legacy and Provider Ids");
const updatedAfter = z.string().min(1).optional().describe("Only return items updated after this ISO-8601 timestamp");
const limit = z.number().int().positive().max(500).optional().describe("Maximum number of items returned per page");
const dateTime = z.string().min(1).optional().describe("ISO-8601 date or date-time filter value");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_assets",
    description: "Return a collection of Assets.",
    method: "GET",
    path: "/asset",
    inputSchema: z.object({ updatedAfter, limit, aliases }).strict(),
    handler: (input, client) => client.listAssets(input),
  }),
  defineTool({
    name: "get_asset",
    description: "Return the content of the selected asset.",
    method: "GET",
    path: "/asset/{assetId}",
    inputSchema: z.object({ assetId, aliases }).strict(),
    handler: (input, client) => client.getAsset(input.assetId, { aliases: input.aliases }),
  }),
  defineTool({
    name: "get_asset_contributors",
    description: "Return the contributors of the selected asset.",
    method: "GET",
    path: "/asset/{assetId}/contributor",
    inputSchema: z.object({ assetId, aliases }).strict(),
    handler: (input, client) => client.getAssetContributors(input.assetId, { aliases: input.aliases }),
  }),
  defineTool({
    name: "list_catalogues",
    description: "Return a collection of Catalogues.",
    method: "GET",
    path: "/catalogue",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.listCatalogues(),
  }),
  defineTool({
    name: "get_catalogue",
    description: "Return the content of the selected catalogue.",
    method: "GET",
    path: "/catalogue/{catalogueId}",
    inputSchema: z.object({ catalogueId }).strict(),
    handler: (input, client) => client.getCatalogue(input.catalogueId),
  }),
  defineTool({
    name: "get_catalogue_asset",
    description: "Return the assets of the selected catalogue, optionally filtered by title or date range.",
    method: "GET",
    path: "/catalogue/{catalogueId}/asset",
    inputSchema: z
      .object({
        catalogueId,
        title: z.string().min(1).optional().describe("The query string for a title search"),
        start: dateTime.describe("The start date for the catalogue date range"),
        end: dateTime.describe("The end date for the catalogue date range"),
        updatedAfter,
        limit: z.number().positive().max(500).optional().describe("Restrict number of returned items, max 500"),
        aliases,
      })
      .strict(),
    handler: (input, client) =>
      client.getCatalogueAsset(input.catalogueId, {
        title: input.title,
        start: input.start,
        end: input.end,
        updatedAfter: input.updatedAfter,
        limit: input.limit,
        aliases: input.aliases,
      }),
  }),
  defineTool({
    name: "get_catalogue_asset_detail",
    description: "Return the content of the selected catalogue asset.",
    method: "GET",
    path: "/catalogue/{catalogueId}/asset/{assetId}",
    inputSchema: z.object({ catalogueId, assetId }).strict(),
    handler: (input, client) => client.getCatalogueAssetDetail(input.catalogueId, input.assetId),
  }),
  defineTool({
    name: "list_channels",
    description:
      "Return a collection of Channels, optionally filtered to those whose schedules changed within a range.",
    method: "GET",
    path: "/channel",
    inputSchema: z
      .object({
        platformId: z.string().min(1).optional().describe("The identifier for the selected platform"),
        regionId: z.string().min(1).optional().describe("The platform region ID for the channel selection"),
        aliases,
        date: dateTime.describe("Date of the Channel State to select"),
        scheduleStart: dateTime.describe("The start date for the schedule"),
        scheduleEnd: dateTime.describe("The end date for the schedule"),
        scheduleUpdatedSince: dateTime.describe("Schedule updated since"),
      })
      .strict(),
    handler: (input, client) =>
      client.listChannels({
        platformId: input.platformId,
        regionId: input.regionId,
        aliases: input.aliases,
        date: input.date,
        scheduleStart: input.scheduleStart,
        scheduleEnd: input.scheduleEnd,
        scheduleUpdatedSince: input.scheduleUpdatedSince,
      }),
  }),
  defineTool({
    name: "get_channel",
    description: "Return the content of the selected channel.",
    method: "GET",
    path: "/channel/{channelId}",
    inputSchema: z.object({ channelId, aliases }).strict(),
    handler: (input, client) => client.getChannel(input.channelId, { aliases: input.aliases }),
  }),
  defineTool({
    name: "list_contributors",
    description: "Return a collection of Contributors.",
    method: "GET",
    path: "/contributor",
    inputSchema: z.object({ updatedAfter, limit, aliases }).strict(),
    handler: (input, client) => client.listContributor(input),
  }),
  defineTool({
    name: "get_contributor",
    description: "Return the content of the selected contributor.",
    method: "GET",
    path: "/contributor/{contributorId}",
    inputSchema: z.object({ contributorId, aliases }).strict(),
    handler: (input, client) => client.getContributor(input.contributorId, { aliases: input.aliases }),
  }),
  defineTool({
    name: "list_features",
    description: "Return a collection of Features for a feature type or date range.",
    method: "GET",
    path: "/feature",
    inputSchema: z
      .object({
        type: z.string().min(1).optional().describe("The namespace of the feature type"),
        date: dateTime.describe("Date of the collection of feature items"),
        start: dateTime.describe("Start date for a range of features"),
        end: dateTime.describe("End date for a range of features"),
      })
      .strict(),
    handler: (input, client) =>
      client.listFeatures({ type: input.type, date: input.date, start: input.start, end: input.end }),
  }),
  defineTool({
    name: "list_feature_types",
    description: "Return a collection of Feature Types.",
    method: "GET",
    path: "/feature-type",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.listFeatureTypes(),
  }),
  defineTool({
    name: "get_feature",
    description: "Return the content of the selected feature.",
    method: "GET",
    path: "/feature/{featureId}",
    inputSchema: z.object({ featureId }).strict(),
    handler: (input, client) => client.getFeature(input.featureId),
  }),
  defineTool({
    name: "list_platforms",
    description: "Return a list of available platforms.",
    method: "GET",
    path: "/platform",
    inputSchema: z.object({ aliases }).strict(),
    handler: (input, client) => client.listPlatforms({ aliases: input.aliases }),
  }),
  defineTool({
    name: "get_platform",
    description: "Return the content of the selected platform.",
    method: "GET",
    path: "/platform/{platformId}",
    inputSchema: z.object({ platformId }).strict(),
    handler: (input, client) => client.getPlatform(input.platformId),
  }),
  defineTool({
    name: "list_platform_regions",
    description: "Return a list of regions for a platform.",
    method: "GET",
    path: "/platform/{platformId}/region",
    inputSchema: z.object({ platformId, aliases }).strict(),
    handler: (input, client) => client.listPlatformRegions(input.platformId, { aliases: input.aliases }),
  }),
  defineTool({
    name: "list_schedule",
    description: "Produce the linear TV schedule for a channel over a date range of at most 21 days.",
    method: "GET",
    path: "/schedule",
    inputSchema: z
      .object({
        channelId,
        start: z.string().min(1).describe("The start date for the schedule"),
        end: dateTime.describe("The end date for the schedule, defaults to start + 24 hours"),
        aliases,
      })
      .strict(),
    handler: (input, client) =>
      client.listSchedule({
        channelId: input.channelId,
        start: input.start,
        end: input.end,
        aliases: input.aliases,
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: TvClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
