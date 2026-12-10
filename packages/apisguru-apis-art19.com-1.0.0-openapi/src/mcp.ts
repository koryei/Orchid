/**
 * Semantic MCP server for the ART19 Content API.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link Art19Client}.
 */
import { z } from "zod";
import { Art19Client, type ClientConfig } from "./client.js";

const uuid = z.string().uuid();
const resourceId = uuid.describe("The UUID of the resource.");
const pageNumber = z.number().int().min(1).describe("Which page of results to return, starting at 1.");
const pageSize = z.number().int().min(1).max(100).describe("How many records to return per page (max 100).");

const idsFilter = z
  .array(uuid)
  .describe("The list of IDs to filter by. Repeats the `ids[]` query parameter for each ID.");

const classificationType = z.enum(["AlternateFeedType", "Genre", "Industry", "Language", "MediaRating"]);
const classifiedType = z.enum(["Series", "Season", "Episode"]);
const adDealStatus = z.enum(["active", "inactive", "pending_active", "pending_inactive"]);

function sortParam(values: readonly [string, ...string[]]) {
  return z
    .union([z.enum(values), z.array(z.enum(values))])
    .optional()
    .describe(`Field(s) to sort by (${values.join(", ")}). Prefix a value with "-" for descending order.`);
}

const paginationShape = {
  ids: idsFilter.optional(),
  pageNumber: pageNumber.optional(),
  pageSize: pageSize.optional(),
};

function collectionFields(values: readonly [string, ...string[]]) {
  return { ...paginationShape, sort: sortParam(values) };
}

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: Art19Client;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "art19_getClassificationInclusionCollection",
    description: "Get ClassificationInclusion records. Requires ids[], or classified/classification filters.",
    method: "GET",
    path: "/classification_inclusions",
    operationId: "getClassificationInclusionCollection",
    inputSchema: z
      .object({
        ...collectionFields(["classification_value", "created_at", "position"]),
        classificationId: uuid.optional().describe("Only inclusions linked to this classification ID."),
        classificationType: classificationType.optional().describe("Type of the linked classification."),
        classifiedId: uuid.optional().describe("Only inclusions linked to this classified resource ID."),
        classifiedType: classifiedType.optional().describe("Type of the classified entity."),
        q: z.string().optional().describe("Case-insensitive classification value search."),
      })
      .strict(),
    handler: (input, { client }) => client.getClassificationInclusions(input),
  }),
  defineTool({
    name: "art19_getClassificationInclusion",
    description: "Get a specific classification inclusion by ID.",
    method: "GET",
    path: "/classification_inclusions/{id}",
    operationId: "getClassificationInclusion",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, { client }) => client.getClassificationInclusion(input.id),
  }),
  defineTool({
    name: "art19_getClassificationCollection",
    description: "Get a list of classifications such as genres, languages or countries.",
    method: "GET",
    path: "/classifications",
    operationId: "getClassificationCollection",
    inputSchema: z
      .object({
        ...collectionFields(["created_at", "updated_at", "value"]),
        type: classificationType.optional().describe("Limit the result to classifications of this type."),
        q: z.string().optional().describe("Case-insensitive classification value search."),
        isCountry: z.boolean().optional().describe("Limit the result to country geography classifications."),
      })
      .strict(),
    handler: (input, { client }) => client.getClassifications(input),
  }),
  defineTool({
    name: "art19_getClassification",
    description: "Get a specific classification by ID.",
    method: "GET",
    path: "/classifications/{id}",
    operationId: "getClassification",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, { client }) => client.getClassification(input.id),
  }),
  defineTool({
    name: "art19_getCreditCollection",
    description: "Get a list of credits linking people to series, seasons or episodes.",
    method: "GET",
    path: "/credits",
    operationId: "getCreditCollection",
    inputSchema: z
      .object({
        ...collectionFields(["created_at", "position", "updated_at"]),
        creditableId: uuid.optional().describe("Only credits for the entity with this ID."),
        creditableType: classifiedType.optional().describe("Only credits linked to this type of entity."),
      })
      .strict(),
    handler: (input, { client }) => client.getCredits(input),
  }),
  defineTool({
    name: "art19_getCredit",
    description: "Get a specific credit by ID.",
    method: "GET",
    path: "/credits/{id}",
    operationId: "getCredit",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, { client }) => client.getCredit(input.id),
  }),
  defineTool({
    name: "art19_getEpisodeCollection",
    description: "Get a list of episodes. Requires one initial filter: ids[], series_id or season_id.",
    method: "GET",
    path: "/episodes",
    operationId: "getEpisodeCollection",
    inputSchema: z
      .object({
        ...collectionFields([
          "created_at",
          "earliest_released_at",
          "released_at",
          "released_or_created_at",
          "sort_title",
          "title",
          "updated_at",
        ]),
        pageNumber,
        pageSize,
        includedInInventoryCalendar: uuid
          .optional()
          .describe("Only episodes usable with an inventory calendar for this AdDeal ID."),
        month: z.string().optional().describe("Only episodes released in this month."),
        published: z.boolean().optional().describe("true for published episodes only, false for unpublished."),
        q: z.string().optional().describe("Case-insensitive episode title search."),
        releasedAfter: z.string().datetime().optional().describe("Only episodes released after this timestamp."),
        releasedBefore: z.string().datetime().optional().describe("Only episodes released before this timestamp."),
        rss: z.boolean().optional().describe("Only published, released episodes with an available media file."),
        seasonId: uuid.optional().describe("Only episodes linked to this season."),
        seriesId: uuid.optional().describe("Only episodes linked to this series."),
        year: z.string().optional().describe("Only episodes released in this year."),
      })
      .strict(),
    handler: (input, { client }) => client.getEpisodes(input),
  }),
  defineTool({
    name: "art19_getEpisode",
    description: "Get a specific episode by ID.",
    method: "GET",
    path: "/episodes/{id}",
    operationId: "getEpisode",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, { client }) => client.getEpisode(input.id),
  }),
  defineTool({
    name: "art19_getEpisodeNextSibling",
    description: "Get the episode released right after the specified one.",
    method: "GET",
    path: "/episodes/{id}/next_sibling",
    operationId: "getEpisodeNextSibling",
    inputSchema: z
      .object({
        id: resourceId.describe("The UUID of the episode to find the next sibling for."),
        rss: z.boolean().optional().describe("If true, only consider released, published episodes with media."),
      })
      .strict(),
    handler: (input, { client }) => client.getEpisodeNextSibling(input.id, { rss: input.rss }),
  }),
  defineTool({
    name: "art19_getEpisodePreviousSibling",
    description: "Get the episode released right before the specified one.",
    method: "GET",
    path: "/episodes/{id}/previous_sibling",
    operationId: "getEpisodePreviousSibling",
    inputSchema: z
      .object({
        id: resourceId.describe("The UUID of the episode to find the previous sibling for."),
        rss: z.boolean().optional().describe("If true, only consider released, published episodes with media."),
      })
      .strict(),
    handler: (input, { client }) => client.getEpisodePreviousSibling(input.id, { rss: input.rss }),
  }),
  defineTool({
    name: "art19_getImageCollection",
    description: "Get a list of images by ID.",
    method: "GET",
    path: "/images",
    operationId: "getImageCollection",
    inputSchema: z.object({ ids: idsFilter.describe("The image IDs to load (required).") }).strict(),
    handler: (input, { client }) => client.getImages({ ids: input.ids }),
  }),
  defineTool({
    name: "art19_getImage",
    description: "Get a specific image by ID.",
    method: "GET",
    path: "/images/{id}",
    operationId: "getImage",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, { client }) => client.getImage(input.id),
  }),
  defineTool({
    name: "art19_getMediaAssetCollection",
    description: "Get a list of media assets by ID.",
    method: "GET",
    path: "/media_assets",
    operationId: "getMediaAssetCollection",
    inputSchema: z.object({ ids: idsFilter.describe("The media asset IDs to load (required).") }).strict(),
    handler: (input, { client }) => client.getMediaAssets({ ids: input.ids }),
  }),
  defineTool({
    name: "art19_getMediaAsset",
    description: "Get a specific media asset by ID.",
    method: "GET",
    path: "/media_assets/{id}",
    operationId: "getMediaAsset",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, { client }) => client.getMediaAsset(input.id),
  }),
  defineTool({
    name: "art19_getNetworkCollection",
    description: "Get a list of networks.",
    method: "GET",
    path: "/networks",
    operationId: "getNetworkCollection",
    inputSchema: z
      .object({
        ...collectionFields(["created_at", "name", "updated_at"]),
        q: z.string().optional().describe("Case-insensitive network name search."),
        adRepAccountId: uuid.optional().describe("Networks with a series having an ad deal of this Ad Ops profile."),
        adDealStatus: z
          .union([adDealStatus, z.array(adDealStatus)])
          .optional()
          .describe("Networks with a series having an ad deal in one of these states."),
      })
      .strict(),
    handler: (input, { client }) => client.getNetworks(input),
  }),
  defineTool({
    name: "art19_getNetwork",
    description: "Get a specific network by ID.",
    method: "GET",
    path: "/networks/{id}",
    operationId: "getNetwork",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, { client }) => client.getNetwork(input.id),
  }),
  defineTool({
    name: "art19_getPersonCollection",
    description: "Get a list of people available for credits.",
    method: "GET",
    path: "/people",
    operationId: "getPersonCollection",
    inputSchema: z
      .object({
        ...collectionFields(["created_at", "first_name", "last_name", "updated_at"]),
        q: z.string().optional().describe("Case-insensitive full name search."),
      })
      .strict(),
    handler: (input, { client }) => client.getPeople(input),
  }),
  defineTool({
    name: "art19_getPerson",
    description: "Get a specific person by ID.",
    method: "GET",
    path: "/people/{id}",
    operationId: "getPerson",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, { client }) => client.getPerson(input.id),
  }),
  defineTool({
    name: "art19_getSeasonCollection",
    description: "Get a list of seasons, automatically filtered by credential privileges.",
    method: "GET",
    path: "/seasons",
    operationId: "getSeasonCollection",
    inputSchema: z
      .object({
        ...collectionFields(["created_at", "sort_title", "title", "updated_at"]),
        seriesId: uuid.optional().describe("Only seasons owned by this series."),
        q: z.string().optional().describe("Case-insensitive season title search."),
      })
      .strict(),
    handler: (input, { client }) => client.getSeasons(input),
  }),
  defineTool({
    name: "art19_getSeason",
    description: "Get a specific season by ID.",
    method: "GET",
    path: "/seasons/{id}",
    operationId: "getSeason",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, { client }) => client.getSeason(input.id),
  }),
  defineTool({
    name: "art19_getSeriesCollection",
    description: "Get a list of series, automatically filtered by credential privileges.",
    method: "GET",
    path: "/series",
    operationId: "getSeriesCollection",
    inputSchema: z
      .object({
        ...collectionFields(["created_at", "episode_released_at", "sort_title", "title", "updated_at"]),
        adRepAccountId: uuid.optional().describe("Only series with an ad deal of this Ad Ops profile."),
        networkId: uuid.optional().describe("Only series owned by this network."),
        q: z.string().optional().describe("Case-insensitive title or slug search."),
      })
      .strict(),
    handler: (input, { client }) => client.getSeries(input),
  }),
  defineTool({
    name: "art19_getSeries",
    description: "Get a specific series by ID.",
    method: "GET",
    path: "/series/{id}",
    operationId: "getSeries",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, { client }) => client.getSeriesById(input.id),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new Art19Client(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
