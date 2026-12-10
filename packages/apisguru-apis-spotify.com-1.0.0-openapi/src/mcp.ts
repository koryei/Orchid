/**
 * Semantic MCP server for the Spotify Web API.
 *
 * Every one of the 88 OpenAPI operations is exposed as an MCP tool with a
 * strict Zod input schema and a handler that executes the matching SDK call.
 */

import { z } from "zod";
import {
  RawBody,
  SpotifyApiError,
  SpotifyClient,
  type Json,
  type JsonObject,
  type PathValue,
  type QueryParams,
  type QueryValue,
} from "./client";
import { ENDPOINT_TABLE, type EndpointSpec } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Spotify Web API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-spotify.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

// --- Reusable parameter schemas -------------------------------------------

const marketSchema = z
  .string()
  .regex(/^[A-Za-z]{2}$/, "market must be an ISO 3166-1 alpha-2 country code")
  .describe("ISO 3166-1 alpha-2 country code, e.g. ES")
  .optional();

const limitSchema = z
  .number()
  .int()
  .min(0)
  .max(50)
  .describe("Maximum number of items to return (0-50)")
  .optional();

const offsetSchema = z
  .number()
  .int()
  .min(0)
  .describe("Index of the first item to return")
  .optional();

const idsSchema = z
  .string()
  .min(1)
  .describe("Comma-separated Spotify IDs (see the endpoint limits)");

const deviceSchema = z.string().min(1).describe("Target device id").optional();

const fieldsSchema = z
  .string()
  .min(1)
  .describe("Comma-separated projection of the fields to return")
  .optional();

const additionalTypesSchema = z
  .string()
  .min(1)
  .describe("Comma-separated item types besides track, e.g. episode")
  .optional();

const countrySchema = z
  .string()
  .regex(/^[A-Za-z]{2}$/, "country must be an ISO 3166-1 alpha-2 country code")
  .describe("ISO 3166-1 alpha-2 country code")
  .optional();

const localeSchema = z
  .string()
  .min(2)
  .describe("Language and country joined by an underscore, e.g. sv_SE")
  .optional();

const followTypeSchema = z.enum(["artist", "user"]).describe("ID type: artist or user");

const itemTypeSchema = z.enum(["artists", "tracks"]).describe("Top item type");

const unitSchema = z.number().min(0).max(1);

function tuning(attribute: string, schema: z.ZodTypeAny): Record<string, z.ZodTypeAny> {
  return {
    [`min_${attribute}`]: schema.optional(),
    [`max_${attribute}`]: schema.optional(),
    [`target_${attribute}`]: schema.optional(),
  };
}

// --- Per-endpoint query and body schemas -----------------------------------

const querySchemas: Record<string, Record<string, z.ZodTypeAny>> = {
  "GET /albums": { ids: idsSchema, market: marketSchema },
  "GET /albums/{id}": { market: marketSchema },
  "GET /albums/{id}/tracks": { market: marketSchema, limit: limitSchema, offset: offsetSchema },
  "GET /artists": { ids: idsSchema },
  "GET /artists/{id}/albums": {
    include_groups: z
      .string()
      .min(1)
      .describe("Filter: album, single, appears_on, compilation")
      .optional(),
    market: marketSchema,
    limit: limitSchema,
    offset: offsetSchema,
  },
  "GET /artists/{id}/top-tracks": { market: marketSchema },
  "GET /audio-features": { ids: idsSchema },
  "GET /audiobooks": { ids: idsSchema, market: marketSchema },
  "GET /audiobooks/{id}": { market: marketSchema },
  "GET /audiobooks/{id}/chapters": {
    market: marketSchema,
    limit: limitSchema,
    offset: offsetSchema,
  },
  "GET /browse/categories": {
    country: countrySchema,
    locale: localeSchema,
    limit: limitSchema,
    offset: offsetSchema,
  },
  "GET /browse/categories/{category_id}": { country: countrySchema, locale: localeSchema },
  "GET /browse/categories/{category_id}/playlists": {
    country: countrySchema,
    limit: limitSchema,
    offset: offsetSchema,
  },
  "GET /browse/featured-playlists": {
    country: countrySchema,
    locale: localeSchema,
    timestamp: z
      .string()
      .min(1)
      .describe("ISO 8601 timestamp, e.g. 2014-10-23T09:00:00")
      .optional(),
    limit: limitSchema,
    offset: offsetSchema,
  },
  "GET /browse/new-releases": {
    country: countrySchema,
    limit: limitSchema,
    offset: offsetSchema,
  },
  "GET /chapters": { ids: idsSchema, market: marketSchema },
  "GET /chapters/{id}": { market: marketSchema },
  "GET /episodes": { ids: idsSchema, market: marketSchema },
  "GET /episodes/{id}": { market: marketSchema },
  "DELETE /me/albums": { ids: idsSchema },
  "GET /me/albums": { limit: limitSchema, offset: offsetSchema, market: marketSchema },
  "PUT /me/albums": { ids: idsSchema },
  "GET /me/albums/contains": { ids: idsSchema },
  "DELETE /me/audiobooks": { ids: idsSchema },
  "GET /me/audiobooks": { limit: limitSchema, offset: offsetSchema },
  "PUT /me/audiobooks": { ids: idsSchema },
  "GET /me/audiobooks/contains": { ids: idsSchema },
  "DELETE /me/episodes": { ids: idsSchema },
  "GET /me/episodes": { market: marketSchema, limit: limitSchema, offset: offsetSchema },
  "PUT /me/episodes": { ids: idsSchema },
  "GET /me/episodes/contains": { ids: idsSchema },
  "DELETE /me/following": { type: followTypeSchema, ids: idsSchema },
  "GET /me/following": {
    type: z.enum(["artist"]).describe("ID type: currently only artist"),
    after: z.string().min(1).describe("Last artist ID of the previous page").optional(),
    limit: limitSchema,
  },
  "PUT /me/following": { type: followTypeSchema, ids: idsSchema },
  "GET /me/following/contains": { type: followTypeSchema, ids: idsSchema },
  "GET /me/player": { market: marketSchema, additional_types: additionalTypesSchema },
  "GET /me/player/currently-playing": {
    market: marketSchema,
    additional_types: additionalTypesSchema,
  },
  "POST /me/player/next": { device_id: deviceSchema },
  "PUT /me/player/pause": { device_id: deviceSchema },
  "PUT /me/player/play": { device_id: deviceSchema },
  "POST /me/player/previous": { device_id: deviceSchema },
  "POST /me/player/queue": {
    uri: z.string().min(1).describe("Spotify URI of a track or episode"),
    device_id: deviceSchema,
  },
  "GET /me/player/recently-played": {
    limit: limitSchema,
    after: z.number().int().describe("Unix timestamp in milliseconds").optional(),
    before: z.number().int().describe("Unix timestamp in milliseconds").optional(),
  },
  "PUT /me/player/repeat": {
    state: z.enum(["track", "context", "off"]),
    device_id: deviceSchema,
  },
  "PUT /me/player/seek": { position_ms: z.number().int().min(0), device_id: deviceSchema },
  "PUT /me/player/shuffle": { state: z.boolean(), device_id: deviceSchema },
  "PUT /me/player/volume": {
    volume_percent: z.number().int().min(0).max(100),
    device_id: deviceSchema,
  },
  "GET /me/playlists": { limit: limitSchema, offset: offsetSchema },
  "DELETE /me/shows": { ids: idsSchema, market: marketSchema },
  "GET /me/shows": { limit: limitSchema, offset: offsetSchema },
  "PUT /me/shows": { ids: idsSchema },
  "GET /me/shows/contains": { ids: idsSchema },
  "GET /me/top/{type}": {
    time_range: z.enum(["long_term", "medium_term", "short_term"]).optional(),
    limit: limitSchema,
    offset: offsetSchema,
  },
  "DELETE /me/tracks": { ids: idsSchema },
  "GET /me/tracks": { market: marketSchema, limit: limitSchema, offset: offsetSchema },
  "PUT /me/tracks": { ids: idsSchema },
  "GET /me/tracks/contains": { ids: idsSchema },
  "GET /playlists/{playlist_id}": {
    market: marketSchema,
    fields: fieldsSchema,
    additional_types: additionalTypesSchema,
  },
  "GET /playlists/{playlist_id}/followers/contains": { ids: idsSchema },
  "GET /playlists/{playlist_id}/tracks": {
    market: marketSchema,
    fields: fieldsSchema,
    limit: limitSchema,
    offset: offsetSchema,
    additional_types: additionalTypesSchema,
  },
  "POST /playlists/{playlist_id}/tracks": {
    position: z.number().int().min(0).optional(),
    uris: z.string().min(1).describe("Comma-separated Spotify URIs").optional(),
  },
  "PUT /playlists/{playlist_id}/tracks": {
    uris: z.string().min(1).describe("Comma-separated Spotify URIs").optional(),
  },
  "GET /recommendations": {
    limit: z.number().int().min(1).max(100).optional(),
    market: marketSchema,
    seed_artists: z.string().min(1).describe("Comma-separated artist IDs").optional(),
    seed_genres: z.string().min(1).describe("Comma-separated genre seeds").optional(),
    seed_tracks: z.string().min(1).describe("Comma-separated track IDs").optional(),
    ...tuning("acousticness", unitSchema),
    ...tuning("danceability", unitSchema),
    ...tuning("duration_ms", z.number().int().min(0)),
    ...tuning("energy", unitSchema),
    ...tuning("instrumentalness", unitSchema),
    ...tuning("key", z.number().int().min(0).max(11)),
    ...tuning("liveness", unitSchema),
    ...tuning("loudness", z.number()),
    ...tuning("mode", z.number().int().min(0).max(1)),
    ...tuning("popularity", z.number().int().min(0).max(100)),
    ...tuning("speechiness", unitSchema),
    ...tuning("tempo", z.number()),
    ...tuning("time_signature", z.number().int().min(0).max(11)),
    ...tuning("valence", unitSchema),
  },
  "GET /search": {
    q: z.string().min(1).describe("Search query, may include field filters"),
    type: z
      .union([
        z.enum(["album", "artist", "playlist", "track", "show", "episode", "audiobook"]),
        z
          .array(z.enum(["album", "artist", "playlist", "track", "show", "episode", "audiobook"]))
          .min(1),
      ])
      .describe("Item types to search across"),
    market: marketSchema,
    limit: limitSchema,
    offset: z.number().int().min(0).max(1000).optional(),
    include_external: z.literal("audio").optional(),
  },
  "GET /shows": { market: marketSchema, ids: idsSchema },
  "GET /shows/{id}": { market: marketSchema },
  "GET /shows/{id}/episodes": { market: marketSchema, limit: limitSchema, offset: offsetSchema },
  "GET /tracks": { market: marketSchema, ids: idsSchema },
  "GET /tracks/{id}": { market: marketSchema },
  "GET /users/{user_id}/playlists": { limit: limitSchema, offset: offsetSchema },
};

const idArraySchema = z.array(z.string().min(1)).max(50);

const bodySchemas: Record<string, z.ZodTypeAny> = {
  "PUT /me/player": z
    .object({ device_ids: z.array(z.string().min(1)).min(1), play: z.boolean().optional() })
    .strict()
    .describe("Transfer playback to the given device ids"),
  "PUT /me/player/play": z
    .object({
      context_uri: z.string().min(1).optional(),
      uris: z.array(z.string().min(1)).optional(),
      offset: z
        .object({
          position: z.number().int().min(0).optional(),
          uri: z.string().min(1).optional(),
        })
        .strict()
        .optional(),
      position_ms: z.number().int().min(0).optional(),
    })
    .strict()
    .optional(),
  "DELETE /me/albums": z.object({ ids: idArraySchema }).strict().optional(),
  "PUT /me/albums": z.object({ ids: idArraySchema }).strict().optional(),
  "DELETE /me/episodes": z.object({ ids: idArraySchema }).strict().optional(),
  "PUT /me/episodes": z.object({ ids: idArraySchema }).strict().optional(),
  "DELETE /me/following": z.object({ ids: idArraySchema }).strict().optional(),
  "PUT /me/following": z.object({ ids: idArraySchema }).strict(),
  "DELETE /me/tracks": z.object({ ids: idArraySchema }).strict().optional(),
  "PUT /me/tracks": z.object({ ids: idArraySchema }).strict().optional(),
  "PUT /playlists/{playlist_id}": z
    .object({
      name: z.string().min(1).optional(),
      description: z.string().optional(),
      public: z.boolean().optional(),
      collaborative: z.boolean().optional(),
    })
    .strict()
    .optional(),
  "PUT /playlists/{playlist_id}/followers": z
    .object({ public: z.boolean().optional() })
    .strict()
    .optional(),
  "PUT /playlists/{playlist_id}/images": z
    .string()
    .min(1)
    .describe("Base64 encoded JPEG image data (max 256 KB)"),
  "DELETE /playlists/{playlist_id}/tracks": z
    .object({
      tracks: z.array(z.object({ uri: z.string().min(1) }).strict()).min(1).max(100),
      snapshot_id: z.string().min(1).optional(),
    })
    .strict(),
  "POST /playlists/{playlist_id}/tracks": z
    .object({
      uris: z.array(z.string().min(1)).max(100).optional(),
      position: z.number().int().min(0).optional(),
    })
    .strict()
    .optional(),
  "PUT /playlists/{playlist_id}/tracks": z
    .object({
      uris: z.array(z.string().min(1)).max(100).optional(),
      range_start: z.number().int().min(0).optional(),
      insert_before: z.number().int().min(0).optional(),
      range_length: z.number().int().min(0).optional(),
      snapshot_id: z.string().min(1).optional(),
    })
    .strict()
    .optional(),
  "POST /users/{user_id}/playlists": z
    .object({
      name: z.string().min(1),
      description: z.string().optional(),
      public: z.boolean().optional(),
      collaborative: z.boolean().optional(),
    })
    .strict(),
};

// --- Tool construction ----------------------------------------------------

function pathParam(name: string): z.ZodTypeAny {
  if (name === "type") {
    return itemTypeSchema;
  }
  return z
    .string()
    .min(1)
    .max(256)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${name} must be a plain identifier`)
    .describe(`Path parameter ${name}`);
}

function toolName(operationId: string): string {
  return operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function pathKeys(path: string): string[] {
  return Array.from(path.matchAll(/\{([^}]+)\}/g), (match) => match[1] as string);
}

function textResult(text: string): McpToolResult {
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof SpotifyApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function renderValue(result: Json | string | undefined): string {
  if (result === undefined) {
    return "null";
  }
  return typeof result === "string" ? result : JSON.stringify(result);
}

function buildTool(endpoint: EndpointSpec, client: SpotifyClient): McpTool {
  const key = `${endpoint.method} ${endpoint.path}`;
  const keys = pathKeys(endpoint.path);
  const queryShape = querySchemas[key] ?? {};
  const bodySchema = bodySchemas[key];

  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of keys) {
    shape[name] = pathParam(name);
  }
  for (const [name, schema] of Object.entries(queryShape)) {
    shape[name] = schema;
  }
  if (bodySchema) {
    shape.body = bodySchema;
  }

  const baseSchema = z.object(shape).strict();
  const inputSchema =
    key === "GET /recommendations"
      ? baseSchema.refine(
          (value) => Boolean(value.seed_artists ?? value.seed_genres ?? value.seed_tracks),
          "Provide at least one of seed_artists, seed_genres or seed_tracks"
        )
      : baseSchema;

  const handler = async (input: unknown): Promise<McpToolResult> => {
    const parsed = inputSchema.safeParse(input);
    if (!parsed.success) {
      return textResult(
        parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
          .join("; ")
      );
    }
    const data = parsed.data as Record<string, unknown>;
    const pathParams: Record<string, PathValue> = {};
    for (const name of keys) {
      pathParams[name] = data[name] as PathValue;
    }
    const query: QueryParams = {};
    for (const name of Object.keys(queryShape)) {
      const value = data[name];
      if (value !== undefined) {
        query[name] = value as QueryValue;
      }
    }
    const body = data.body;
    try {
      if (typeof body === "string") {
        const raw = await client.callRaw(
          endpoint.method,
          endpoint.path,
          pathParams,
          query,
          new RawBody(body, "image/jpeg")
        );
        return textResult(renderValue(raw));
      }
      const result = await client.call(
        endpoint.method,
        endpoint.path,
        pathParams,
        query,
        body as JsonObject | undefined
      );
      return textResult(renderValue(result));
    } catch (error) {
      return errorResult(error);
    }
  };

  return {
    name: toolName(endpoint.operationId),
    description: `Spotify Web API: ${endpoint.operationId} (${endpoint.method} ${endpoint.path}).`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SpotifyClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((endpoint) => buildTool(endpoint, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SpotifyClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SpotifyClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SpotifyClient());
