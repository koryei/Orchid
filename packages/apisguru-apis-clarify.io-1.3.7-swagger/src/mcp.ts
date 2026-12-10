import { z } from "zod";
import {
  ApiError,
  ClarifyClient,
  type AudioChannel,
  type AudioLanguage,
  type HalObject,
  type InsightName,
  type Language,
  type ReportInterval,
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

/** Semantic MCP server exposing every operation of the Clarify API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-clarify.io-1.3.7-swagger";
const SERVER_VERSION = "1.3.7";

const bundleId = z.string().min(1).max(128).describe("Identifier of an existing bundle");
const trackId = z.string().min(1).max(128).describe("Identifier of an existing track");
const insightId = z.string().min(1).max(128).describe("Identifier of an insight");

const audioChannel = z
  .enum(["left", "right"])
  .optional()
  .describe('Audio channel to use for a stereo file ("" means all channels)');
const audioLanguage = z
  .enum(["en-US", "en-UK", "es", "fr"])
  .optional()
  .describe("RFC5646 language code of the audio");
const startTime = z.number().min(0).optional().describe("Media start offset in seconds");
const partsPending = z
  .boolean()
  .optional()
  .describe("True when more media parts will be appended to the track");
const version = z.number().int().min(0).optional().describe("Object version for optimistic concurrency");
const mediaUrl = z.string().url().max(2083).describe("Publicly accessible media URL");
const language = z
  .enum(["en", "en-UK", "en-US", "es", "fr"])
  .optional()
  .describe('Language code (default "en")');
const filter = z.string().max(500).optional().describe("Boolean filter expression");
const limit = z.number().int().min(1).max(100).optional().describe("Page size (default 10, max 100)");
const embed = z
  .string()
  .optional()
  .describe("Space or comma separated link relations to embed: items, tracks, metadata, insights");
const iterator = z
  .string()
  .optional()
  .describe('Opaque iterator from a next/prev link, or "first"/"last"');
const interval = z
  .enum(["year", "quarter", "month", "week", "day", "hour"])
  .describe("Duration of each report period");
const insightName = z
  .enum(["transcript_r9", "captions_r9", "spoken_keywords", "spoken_topics", "spoken_words"])
  .describe("Insight to run on the bundle");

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

const listBundlesSchema = z.object({ limit, embed, iterator }).strict();
const createBundleSchema = z
  .object({
    name: z.string().max(128).optional().describe("Name of the bundle"),
    mediaUrl: z.string().url().max(2083).optional().describe("Publicly accessible media URL"),
    audioChannel,
    audioLanguage,
    startTime,
    partsPending,
    label: z.string().max(128).optional().describe("Label for the created track"),
    metadata: z.string().max(4000).optional().describe("Single-level JSON metadata object"),
    notifyUrl: z.string().url().max(2083).optional().describe("Webhook URL for bundle notifications"),
    externalId: z.string().max(128).optional().describe("Identifier in an external system"),
  })
  .strict();
const getBundleSchema = z
  .object({ bundleId, embed: z.string().optional().describe("Link relations to embed") })
  .strict();
const updateBundleSchema = z
  .object({
    bundleId,
    name: z.string().max(128).optional().describe("Name of the bundle"),
    notifyUrl: z.string().url().max(2083).optional().describe("Webhook URL for bundle notifications"),
    externalId: z.string().max(128).optional().describe("Identifier in an external system"),
    version,
  })
  .strict();
const bundleOnlySchema = z.object({ bundleId }).strict();
const requestInsightSchema = z.object({ bundleId, insight: insightName }).strict();
const insightSchema = z.object({ bundleId, insightId }).strict();
const updateMetadataSchema = z
  .object({ bundleId, data: z.string().max(4000).describe("JSON metadata object"), version })
  .strict();
const addTrackSchema = z
  .object({
    bundleId,
    mediaUrl,
    label: z.string().max(128).optional().describe("Label for the track"),
    audioChannel,
    audioLanguage,
    startTime,
    partsPending,
    track: z.number().int().min(0).max(11).optional().describe("Index where the track is inserted"),
    version,
  })
  .strict();
const updateTracksSchema = z
  .object({
    bundleId,
    partsComplete: z.boolean().describe("True when all media parts are complete"),
    version,
  })
  .strict();
const trackSchema = z.object({ bundleId, trackId }).strict();
const addTrackMediaSchema = z
  .object({ bundleId, trackId, mediaUrl, audioChannel, audioLanguage, startTime, partsPending, version })
  .strict();
const scoresSchema = z
  .object({
    interval,
    scoreField: z.string().min(1).describe("Bundle/insight/metadata field used as a score"),
    groupField: z.string().min(1).describe("Metadata field used to group scores"),
    filter,
    language,
  })
  .strict();
const trendsSchema = z
  .object({
    interval,
    content: z
      .string()
      .optional()
      .describe("Space or comma separated content: tracks, spoken_words, spoken_keywords"),
    filter,
    language,
  })
  .strict();
const searchSchema = z
  .object({
    query: z.string().max(120).optional().describe("Search terms"),
    queryFields: z.string().max(1024).optional().describe("Fields searched by the query"),
    filter,
    language,
    limit,
    embed,
    iterator,
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ClarifyClient): readonly McpTool[] {
  return [
    {
      name: "list_bundles",
      description:
        "List bundles with pagination links and optional embedded link relations (GET /v1/bundles).",
      method: "GET",
      path: "/v1/bundles",
      operationId: "listBundles",
      inputSchema: listBundlesSchema,
      handler: (input) =>
        run(listBundlesSchema, input, (p): Promise<HalObject> =>
          client.listBundles({ limit: p.limit, embed: p.embed, iterator: p.iterator })
        ),
    },
    {
      name: "create_bundle",
      description:
        "Create a bundle from a media URL with optional metadata and notification webhook (POST /v1/bundles).",
      method: "POST",
      path: "/v1/bundles",
      operationId: "createBundle",
      inputSchema: createBundleSchema,
      handler: (input) =>
        run(createBundleSchema, input, (p): Promise<HalObject> =>
          client.createBundle({
            name: p.name,
            mediaUrl: p.mediaUrl,
            audioChannel: p.audioChannel as AudioChannel | undefined,
            audioLanguage: p.audioLanguage as AudioLanguage | undefined,
            startTime: p.startTime,
            partsPending: p.partsPending,
            label: p.label,
            metadata: p.metadata,
            notifyUrl: p.notifyUrl,
            externalId: p.externalId,
          })
        ),
    },
    {
      name: "get_bundle",
      description: "Fetch a single bundle by id, optionally embedding link relations (GET /v1/bundles/{bundle_id}).",
      method: "GET",
      path: "/v1/bundles/{bundle_id}",
      operationId: "getBundle",
      inputSchema: getBundleSchema,
      handler: (input) =>
        run(getBundleSchema, input, (p): Promise<HalObject> =>
          client.getBundle(p.bundleId, { embed: p.embed })
        ),
    },
    {
      name: "update_bundle",
      description:
        "Update a bundle name, external id or notify URL with optional version check (PUT /v1/bundles/{bundle_id}).",
      method: "PUT",
      path: "/v1/bundles/{bundle_id}",
      operationId: "updateBundle",
      inputSchema: updateBundleSchema,
      handler: (input) =>
        run(updateBundleSchema, input, (p): Promise<HalObject> =>
          client.updateBundle(p.bundleId, {
            name: p.name,
            notifyUrl: p.notifyUrl,
            externalId: p.externalId,
            version: p.version,
          })
        ),
    },
    {
      name: "delete_bundle",
      description: "Delete a bundle together with its tracks and metadata (DELETE /v1/bundles/{bundle_id}).",
      method: "DELETE",
      path: "/v1/bundles/{bundle_id}",
      operationId: "deleteBundle",
      inputSchema: bundleOnlySchema,
      handler: (input) =>
        run(bundleOnlySchema, input, (p): Promise<HalObject> => client.deleteBundle(p.bundleId)),
    },
    {
      name: "get_bundle_insights",
      description: "List the insight link relations available for a bundle (GET /v1/bundles/{bundle_id}/insights).",
      method: "GET",
      path: "/v1/bundles/{bundle_id}/insights",
      operationId: "getBundleInsights",
      inputSchema: bundleOnlySchema,
      handler: (input) =>
        run(bundleOnlySchema, input, (p): Promise<HalObject> => client.getBundleInsights(p.bundleId)),
    },
    {
      name: "request_bundle_insight",
      description:
        "Request that an insight such as transcript_r9 or captions_r9 runs on a bundle (POST /v1/bundles/{bundle_id}/insights).",
      method: "POST",
      path: "/v1/bundles/{bundle_id}/insights",
      operationId: "requestBundleInsight",
      inputSchema: requestInsightSchema,
      handler: (input) =>
        run(requestInsightSchema, input, (p): Promise<HalObject> =>
          client.requestBundleInsight(p.bundleId, { insight: p.insight as InsightName })
        ),
    },
    {
      name: "get_bundle_insight",
      description:
        "Fetch one insight result including data and per-track data (GET /v1/bundles/{bundle_id}/insights/{insight_id}).",
      method: "GET",
      path: "/v1/bundles/{bundle_id}/insights/{insight_id}",
      operationId: "v1bundlesbundle_idinsightsinsight_id",
      inputSchema: insightSchema,
      handler: (input) =>
        run(insightSchema, input, (p): Promise<HalObject> =>
          client.getBundleInsight(p.bundleId, p.insightId)
        ),
    },
    {
      name: "get_bundle_metadata",
      description: "Read the metadata object of a bundle (GET /v1/bundles/{bundle_id}/metadata).",
      method: "GET",
      path: "/v1/bundles/{bundle_id}/metadata",
      operationId: "getBundleMetadata",
      inputSchema: bundleOnlySchema,
      handler: (input) =>
        run(bundleOnlySchema, input, (p): Promise<HalObject> => client.getBundleMetadata(p.bundleId)),
    },
    {
      name: "update_bundle_metadata",
      description:
        "Replace the metadata object of a bundle with a JSON string (PUT /v1/bundles/{bundle_id}/metadata).",
      method: "PUT",
      path: "/v1/bundles/{bundle_id}/metadata",
      operationId: "updateBundleMetadata",
      inputSchema: updateMetadataSchema,
      handler: (input) =>
        run(updateMetadataSchema, input, (p): Promise<HalObject> =>
          client.updateBundleMetadata(p.bundleId, { data: p.data, version: p.version })
        ),
    },
    {
      name: "delete_bundle_metadata",
      description: "Clear the metadata of a bundle by setting it to {} (DELETE /v1/bundles/{bundle_id}/metadata).",
      method: "DELETE",
      path: "/v1/bundles/{bundle_id}/metadata",
      operationId: "deleteBundleMetadata",
      inputSchema: bundleOnlySchema,
      handler: (input) =>
        run(bundleOnlySchema, input, (p): Promise<HalObject> =>
          client.deleteBundleMetadata(p.bundleId)
        ),
    },
    {
      name: "get_bundle_tracks",
      description: "List the tracks of a bundle with media details and status (GET /v1/bundles/{bundle_id}/tracks).",
      method: "GET",
      path: "/v1/bundles/{bundle_id}/tracks",
      operationId: "getBundleTracks",
      inputSchema: bundleOnlySchema,
      handler: (input) =>
        run(bundleOnlySchema, input, (p): Promise<HalObject> => client.getBundleTracks(p.bundleId)),
    },
    {
      name: "add_bundle_track",
      description: "Append or insert a new track with a media URL into a bundle (POST /v1/bundles/{bundle_id}/tracks).",
      method: "POST",
      path: "/v1/bundles/{bundle_id}/tracks",
      operationId: "addBundleTrack",
      inputSchema: addTrackSchema,
      handler: (input) =>
        run(addTrackSchema, input, (p): Promise<HalObject> =>
          client.addBundleTrack(p.bundleId, {
            mediaUrl: p.mediaUrl,
            label: p.label,
            audioChannel: p.audioChannel as AudioChannel | undefined,
            audioLanguage: p.audioLanguage as AudioLanguage | undefined,
            startTime: p.startTime,
            partsPending: p.partsPending,
            track: p.track,
            version: p.version,
          })
        ),
    },
    {
      name: "update_bundle_tracks",
      description:
        "Mark all media parts of a bundle's tracks complete so they can be processed (PUT /v1/bundles/{bundle_id}/tracks).",
      method: "PUT",
      path: "/v1/bundles/{bundle_id}/tracks",
      operationId: "updateBundleTracks",
      inputSchema: updateTracksSchema,
      handler: (input) =>
        run(updateTracksSchema, input, (p): Promise<HalObject> =>
          client.updateBundleTracks(p.bundleId, {
            partsComplete: p.partsComplete,
            version: p.version,
          })
        ),
    },
    {
      name: "delete_bundle_tracks",
      description: "Delete every track of a bundle (DELETE /v1/bundles/{bundle_id}/tracks).",
      method: "DELETE",
      path: "/v1/bundles/{bundle_id}/tracks",
      operationId: "deleteBundleTracks",
      inputSchema: bundleOnlySchema,
      handler: (input) =>
        run(bundleOnlySchema, input, (p): Promise<HalObject> => client.deleteBundleTracks(p.bundleId)),
    },
    {
      name: "get_bundle_track",
      description: "Fetch one track of a bundle by id (GET /v1/bundles/{bundle_id}/tracks/{track_id}).",
      method: "GET",
      path: "/v1/bundles/{bundle_id}/tracks/{track_id}",
      operationId: "getBundleTrack",
      inputSchema: trackSchema,
      handler: (input) =>
        run(trackSchema, input, (p): Promise<HalObject> =>
          client.getBundleTrack(p.bundleId, p.trackId)
        ),
    },
    {
      name: "add_track_media",
      description:
        "Add a media part to an existing track that has no media or parts pending (PUT /v1/bundles/{bundle_id}/tracks/{track_id}).",
      method: "PUT",
      path: "/v1/bundles/{bundle_id}/tracks/{track_id}",
      operationId: "addTrackMedia",
      inputSchema: addTrackMediaSchema,
      handler: (input) =>
        run(addTrackMediaSchema, input, (p): Promise<HalObject> =>
          client.addTrackMedia(p.bundleId, p.trackId, {
            mediaUrl: p.mediaUrl,
            audioChannel: p.audioChannel as AudioChannel | undefined,
            audioLanguage: p.audioLanguage as AudioLanguage | undefined,
            startTime: p.startTime,
            partsPending: p.partsPending,
            version: p.version,
          })
        ),
    },
    {
      name: "delete_bundle_track",
      description: "Delete one track of a bundle (DELETE /v1/bundles/{bundle_id}/tracks/{track_id}).",
      method: "DELETE",
      path: "/v1/bundles/{bundle_id}/tracks/{track_id}",
      operationId: "deleteBundleTrack",
      inputSchema: trackSchema,
      handler: (input) =>
        run(trackSchema, input, (p): Promise<HalObject> =>
          client.deleteBundleTrack(p.bundleId, p.trackId)
        ),
    },
    {
      name: "scores_report",
      description:
        "Generate a grouped score report over time periods using a score field and a grouping field (GET /v1/reports/scores).",
      method: "GET",
      path: "/v1/reports/scores",
      operationId: "v1reportsscores",
      inputSchema: scoresSchema,
      handler: (input) =>
        run(scoresSchema, input, (p): Promise<HalObject> =>
          client.scoresReport({
            interval: p.interval as ReportInterval,
            scoreField: p.scoreField,
            groupField: p.groupField,
            filter: p.filter,
            language: p.language as Language | undefined,
          })
        ),
    },
    {
      name: "trends_report",
      description:
        "Generate a trend report over time periods for optional content types (GET /v1/reports/trends).",
      method: "GET",
      path: "/v1/reports/trends",
      operationId: "v1reportstrends",
      inputSchema: trendsSchema,
      handler: (input) =>
        run(trendsSchema, input, (p): Promise<HalObject> =>
          client.trendsReport({
            interval: p.interval as ReportInterval,
            content: p.content,
            filter: p.filter,
            language: p.language as Language | undefined,
          })
        ),
    },
    {
      name: "search_bundles",
      description:
        "Search bundle audio and metadata with a Google-like query language and filter expression (GET /v1/search).",
      method: "GET",
      path: "/v1/search",
      operationId: "v1search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, (p): Promise<HalObject> =>
          client.search({
            query: p.query,
            queryFields: p.queryFields,
            filter: p.filter,
            language: p.language as Language | undefined,
            limit: p.limit,
            embed: p.embed,
            iterator: p.iterator,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ClarifyClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ClarifyClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ClarifyClient());
