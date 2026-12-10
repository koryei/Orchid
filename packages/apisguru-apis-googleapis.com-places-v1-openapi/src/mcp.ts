import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AutocompletePlacesResponse,
  type ClientOptions,
  type PhotoMedia,
  type SearchNearbyResponse,
  type SearchTextResponse,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Places API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-places-v1-openapi";
const SERVER_VERSION = "1.0.0";

const latLngSchema = z
  .object({
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  })
  .strict();

const circleSchema = z
  .object({
    center: latLngSchema.optional(),
    radius: z.number().min(0).max(50_000).optional(),
  })
  .strict();

const viewportSchema = z
  .object({
    low: latLngSchema.optional(),
    high: latLngSchema.optional(),
  })
  .strict();

const commonSchema = {
  xgafv: z.enum(["1", "2"]).optional(),
  accessToken: z.string().min(1).optional(),
  alt: z.enum(["json", "media", "proto"]).optional(),
  callback: z.string().min(1).optional(),
  fields: z.string().min(1).optional(),
  key: z.string().min(1).optional(),
  oauthToken: z.string().min(1).optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().max(40).optional(),
  uploadProtocol: z.string().min(1).optional(),
  uploadType: z.string().min(1).optional(),
} as const;

const autocompleteSchema = z
  .object({
    input: z.string().min(1).describe("Required. The text string on which to search."),
    includeQueryPredictions: z.boolean().optional(),
    includedPrimaryTypes: z.array(z.string().min(1)).max(5).optional(),
    includedRegionCodes: z.array(z.string().min(1)).max(15).optional(),
    inputOffset: z.number().int().min(0).optional(),
    languageCode: z.string().min(1).optional(),
    locationBias: z
      .object({ circle: circleSchema.optional(), rectangle: viewportSchema.optional() })
      .strict()
      .optional(),
    locationRestriction: z
      .object({ circle: circleSchema.optional(), rectangle: viewportSchema.optional() })
      .strict()
      .optional(),
    origin: latLngSchema.optional(),
    regionCode: z.string().min(1).optional(),
    sessionToken: z.string().max(36).optional(),
    ...commonSchema,
  })
  .strict();

const nearbySchema = z
  .object({
    locationRestriction: z
      .object({ circle: circleSchema.optional() })
      .strict()
      .describe("Required. The region to search."),
    includedTypes: z.array(z.string().min(1)).max(50).optional(),
    excludedTypes: z.array(z.string().min(1)).max(50).optional(),
    includedPrimaryTypes: z.array(z.string().min(1)).max(50).optional(),
    excludedPrimaryTypes: z.array(z.string().min(1)).max(50).optional(),
    maxResultCount: z.number().int().min(1).max(20).optional(),
    languageCode: z.string().min(1).optional(),
    regionCode: z.string().min(1).optional(),
    rankPreference: z.enum(["RANK_PREFERENCE_UNSPECIFIED", "DISTANCE", "POPULARITY"]).optional(),
    ...commonSchema,
  })
  .strict();

const textSchema = z
  .object({
    textQuery: z.string().min(1).describe("Required. The text query for textual search."),
    includedType: z.string().min(1).optional(),
    languageCode: z.string().min(1).optional(),
    locationBias: z
      .object({ circle: circleSchema.optional(), rectangle: viewportSchema.optional() })
      .strict()
      .optional(),
    locationRestriction: z.object({ rectangle: viewportSchema.optional() }).strict().optional(),
    maxResultCount: z.number().int().min(1).max(20).optional(),
    minRating: z.number().min(0).max(5).optional(),
    openNow: z.boolean().optional(),
    priceLevels: z
      .array(
        z.enum([
          "PRICE_LEVEL_UNSPECIFIED",
          "PRICE_LEVEL_FREE",
          "PRICE_LEVEL_INEXPENSIVE",
          "PRICE_LEVEL_MODERATE",
          "PRICE_LEVEL_EXPENSIVE",
          "PRICE_LEVEL_VERY_EXPENSIVE",
        ])
      )
      .optional(),
    rankPreference: z.enum(["RANK_PREFERENCE_UNSPECIFIED", "DISTANCE", "RELEVANCE"]).optional(),
    regionCode: z.string().min(1).optional(),
    strictTypeFiltering: z.boolean().optional(),
    ...commonSchema,
  })
  .strict();

const photoMediaSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Required. Photo media resource name: places/{place_id}/photos/{photo_reference}/media"),
    maxHeightPx: z.number().int().min(1).max(4800).optional(),
    maxWidthPx: z.number().int().min(1).max(4800).optional(),
    skipHttpRedirect: z.boolean().optional(),
    ...commonSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "places_autocomplete",
      description:
        "Returns place and query predictions for the given input text. POST /v1/places:autocomplete",
      method: "POST",
      path: "/v1/places:autocomplete",
      operationId: "places.places.autocomplete",
      inputSchema: autocompleteSchema,
      handler: (input) =>
        run(autocompleteSchema, input, async (parsed): Promise<AutocompletePlacesResponse> => {
          const { input: text, ...rest } = parsed;
          const response = await client.autocompletePlaces({ input: text, ...rest }, rest);
          return response;
        }),
    },
    {
      name: "places_search_nearby",
      description: "Search for places near a location restricted to a circle. POST /v1/places:searchNearby",
      method: "POST",
      path: "/v1/places:searchNearby",
      operationId: "places.places.searchNearby",
      inputSchema: nearbySchema,
      handler: (input) =>
        run(nearbySchema, input, async (parsed): Promise<SearchNearbyResponse> => {
          const { locationRestriction, ...rest } = parsed;
          return client.searchNearby({ locationRestriction, ...rest }, rest);
        }),
    },
    {
      name: "places_search_text",
      description: "Text query based place search. POST /v1/places:searchText",
      method: "POST",
      path: "/v1/places:searchText",
      operationId: "places.places.searchText",
      inputSchema: textSchema,
      handler: (input) =>
        run(textSchema, input, async (parsed): Promise<SearchTextResponse> => {
          const { textQuery, ...rest } = parsed;
          return client.searchText({ textQuery, ...rest }, rest);
        }),
    },
    {
      name: "places_photos_get_media",
      description:
        "Get photo media for a photo reference string. GET /v1/{name}",
      method: "GET",
      path: "/v1/{name}",
      operationId: "places.places.photos.getMedia",
      inputSchema: photoMediaSchema,
      handler: (input) =>
        run(photoMediaSchema, input, async (parsed): Promise<PhotoMedia> => {
          const { name, ...rest } = parsed;
          return client.getPhotoMedia(name, rest);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
