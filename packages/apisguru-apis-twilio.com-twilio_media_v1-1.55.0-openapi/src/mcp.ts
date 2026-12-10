import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Twilio Media API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_media_v1-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const httpMethodSchema = z.enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"]);
const orderSchema = z.enum(["asc", "desc"]);
const processorSidSchema = z
  .string()
  .regex(/^ZX[0-9a-fA-F]{32}$/, "must be a MediaProcessor SID (ZX + 32 hex chars)");
const recordingSidSchema = z
  .string()
  .regex(/^KV[0-9a-fA-F]{32}$/, "must be a MediaRecording SID (KV + 32 hex chars)");
const streamerSidSchema = z
  .string()
  .regex(/^VJ[0-9a-fA-F]{32}$/, "must be a PlayerStreamer SID (VJ + 32 hex chars)");
const sourceSidSchema = z
  .string()
  .regex(/^[a-zA-Z]{2}[0-9a-fA-F]{32}$/, "must be a Twilio resource SID");
const pageSchema = {
  pageSize: z.number().int().min(1).max(1000).optional().describe("Resources per page, 1-1000 (default 50)"),
  page: z.number().int().min(0).optional().describe("Page index, client state only"),
  pageToken: z.string().min(1).optional().describe("Page token provided by the API"),
};
const callbackSchema = {
  statusCallback: z.string().url().optional().describe("Webhook URL receiving asynchronous status events"),
  statusCallbackMethod: httpMethodSchema.optional().describe("HTTP method Twilio uses for the callback"),
};

const listMediaProcessorSchema = z
  .object({
    order: orderSchema.optional().describe("Sort order by date_created (default desc)"),
    status: z.enum(["failed", "started", "ended"]).optional().describe("Status filter"),
    ...pageSchema,
  })
  .strict();

const createMediaProcessorSchema = z
  .object({
    extension: z.string().min(1).describe("Media Extension name or URL, e.g. video-composer-v2"),
    extensionContext: z.string().min(1).describe("JSON dictionary context for the Media Extension"),
    extensionEnvironment: z
      .string()
      .optional()
      .describe("JSON dictionary of user-defined environment variables for the extension"),
    maxDuration: z
      .number()
      .int()
      .min(1)
      .max(90000)
      .optional()
      .describe("Maximum runtime in seconds (default 300, max 90000)"),
    ...callbackSchema,
  })
  .strict();

const fetchMediaProcessorSchema = z.object({ sid: processorSidSchema }).strict();

const updateMediaProcessorSchema = z
  .object({
    sid: processorSidSchema,
    status: z.enum(["ended"]).describe("Target status, only ended is supported"),
  })
  .strict();

const listMediaRecordingSchema = z
  .object({
    order: orderSchema.optional().describe("Sort order by date_created (default desc)"),
    status: z.enum(["processing", "completed", "deleted", "failed"]).optional().describe("Status filter"),
    processorSid: processorSidSchema.optional().describe("Filter by MediaProcessor SID"),
    sourceSid: sourceSidSchema.optional().describe("Filter by source resource SID"),
    ...pageSchema,
  })
  .strict();

const fetchMediaRecordingSchema = z.object({ sid: recordingSidSchema }).strict();

const deleteMediaRecordingSchema = z.object({ sid: recordingSidSchema }).strict();

const listPlayerStreamerSchema = z
  .object({
    order: orderSchema.optional().describe("Sort order by date_created (default desc)"),
    status: z.enum(["created", "started", "ended", "failed"]).optional().describe("Status filter"),
    ...pageSchema,
  })
  .strict();

const createPlayerStreamerSchema = z
  .object({
    maxDuration: z
      .number()
      .int()
      .min(1)
      .max(90000)
      .optional()
      .describe("Maximum active time in seconds (default 300, max 90000)"),
    video: z.boolean().optional().describe("Whether the PlayerStreamer streams video (default true)"),
    ...callbackSchema,
  })
  .strict();

const fetchPlayerStreamerSchema = z.object({ sid: streamerSidSchema }).strict();

const updatePlayerStreamerSchema = z
  .object({
    sid: streamerSidSchema,
    status: z.enum(["ended"]).describe("Target status, only ended is supported"),
  })
  .strict();

const fetchPlaybackGrantSchema = z.object({ sid: streamerSidSchema }).strict();

const createPlaybackGrantSchema = z
  .object({
    sid: streamerSidSchema,
    accessControlAllowOrigin: z
      .string()
      .optional()
      .describe("Full origin URL allowed to stream the livestream, any domain when omitted"),
    ttl: z.number().int().min(1).max(60).optional().describe("Time to live in seconds (default 15, max 60)"),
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
      name: "list_media_processor",
      description: "List MediaProcessor resources, optionally filtered by status, from GET /v1/MediaProcessors.",
      method: "GET",
      path: "/v1/MediaProcessors",
      operationId: "ListMediaProcessor",
      inputSchema: listMediaProcessorSchema,
      handler: (input) =>
        run(listMediaProcessorSchema, input, (parsed) =>
          client.listMediaProcessor({
            order: parsed.order,
            status: parsed.status,
            pageSize: parsed.pageSize,
            page: parsed.page,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_media_processor",
      description: "Create a MediaProcessor capturing content from a Media Extension via POST /v1/MediaProcessors.",
      method: "POST",
      path: "/v1/MediaProcessors",
      operationId: "CreateMediaProcessor",
      inputSchema: createMediaProcessorSchema,
      handler: (input) =>
        run(createMediaProcessorSchema, input, (parsed) =>
          client.createMediaProcessor({
            extension: parsed.extension,
            extensionContext: parsed.extensionContext,
            extensionEnvironment: parsed.extensionEnvironment,
            maxDuration: parsed.maxDuration,
            statusCallback: parsed.statusCallback,
            statusCallbackMethod: parsed.statusCallbackMethod,
          })
        ),
    },
    {
      name: "fetch_media_processor",
      description: "Fetch a single MediaProcessor resource by SID from GET /v1/MediaProcessors/{Sid}.",
      method: "GET",
      path: "/v1/MediaProcessors/{Sid}",
      operationId: "FetchMediaProcessor",
      inputSchema: fetchMediaProcessorSchema,
      handler: (input) => run(fetchMediaProcessorSchema, input, (parsed) => client.fetchMediaProcessor(parsed.sid)),
    },
    {
      name: "update_media_processor",
      description: "End a MediaProcessor resource by SID via POST /v1/MediaProcessors/{Sid}.",
      method: "POST",
      path: "/v1/MediaProcessors/{Sid}",
      operationId: "UpdateMediaProcessor",
      inputSchema: updateMediaProcessorSchema,
      handler: (input) =>
        run(updateMediaProcessorSchema, input, (parsed) =>
          client.updateMediaProcessor(parsed.sid, { status: parsed.status })
        ),
    },
    {
      name: "list_media_recording",
      description: "List MediaRecording resources, optionally filtered by status or processor, from GET /v1/MediaRecordings.",
      method: "GET",
      path: "/v1/MediaRecordings",
      operationId: "ListMediaRecording",
      inputSchema: listMediaRecordingSchema,
      handler: (input) =>
        run(listMediaRecordingSchema, input, (parsed) =>
          client.listMediaRecording({
            order: parsed.order,
            status: parsed.status,
            processorSid: parsed.processorSid,
            sourceSid: parsed.sourceSid,
            pageSize: parsed.pageSize,
            page: parsed.page,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "fetch_media_recording",
      description: "Fetch a single MediaRecording resource by SID from GET /v1/MediaRecordings/{Sid}.",
      method: "GET",
      path: "/v1/MediaRecordings/{Sid}",
      operationId: "FetchMediaRecording",
      inputSchema: fetchMediaRecordingSchema,
      handler: (input) => run(fetchMediaRecordingSchema, input, (parsed) => client.fetchMediaRecording(parsed.sid)),
    },
    {
      name: "delete_media_recording",
      description: "Delete a MediaRecording resource by SID via DELETE /v1/MediaRecordings/{Sid}.",
      method: "DELETE",
      path: "/v1/MediaRecordings/{Sid}",
      operationId: "DeleteMediaRecording",
      inputSchema: deleteMediaRecordingSchema,
      handler: (input) =>
        run(deleteMediaRecordingSchema, input, async (parsed) => {
          await client.deleteMediaRecording(parsed.sid);
          return { deleted: true, sid: parsed.sid };
        }),
    },
    {
      name: "list_player_streamer",
      description: "List PlayerStreamer resources, optionally filtered by status, from GET /v1/PlayerStreamers.",
      method: "GET",
      path: "/v1/PlayerStreamers",
      operationId: "ListPlayerStreamer",
      inputSchema: listPlayerStreamerSchema,
      handler: (input) =>
        run(listPlayerStreamerSchema, input, (parsed) =>
          client.listPlayerStreamer({
            order: parsed.order,
            status: parsed.status,
            pageSize: parsed.pageSize,
            page: parsed.page,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_player_streamer",
      description: "Create a PlayerStreamer delivering a livestream to Player SDKs via POST /v1/PlayerStreamers.",
      method: "POST",
      path: "/v1/PlayerStreamers",
      operationId: "CreatePlayerStreamer",
      inputSchema: createPlayerStreamerSchema,
      handler: (input) =>
        run(createPlayerStreamerSchema, input, (parsed) =>
          client.createPlayerStreamer({
            maxDuration: parsed.maxDuration,
            statusCallback: parsed.statusCallback,
            statusCallbackMethod: parsed.statusCallbackMethod,
            video: parsed.video,
          })
        ),
    },
    {
      name: "fetch_player_streamer",
      description: "Fetch a single PlayerStreamer resource by SID from GET /v1/PlayerStreamers/{Sid}.",
      method: "GET",
      path: "/v1/PlayerStreamers/{Sid}",
      operationId: "FetchPlayerStreamer",
      inputSchema: fetchPlayerStreamerSchema,
      handler: (input) => run(fetchPlayerStreamerSchema, input, (parsed) => client.fetchPlayerStreamer(parsed.sid)),
    },
    {
      name: "update_player_streamer",
      description: "End a PlayerStreamer resource by SID via POST /v1/PlayerStreamers/{Sid}.",
      method: "POST",
      path: "/v1/PlayerStreamers/{Sid}",
      operationId: "UpdatePlayerStreamer",
      inputSchema: updatePlayerStreamerSchema,
      handler: (input) =>
        run(updatePlayerStreamerSchema, input, (parsed) =>
          client.updatePlayerStreamer(parsed.sid, { status: parsed.status })
        ),
    },
    {
      name: "fetch_player_streamer_playback_grant",
      description: "Fetch the PlaybackGrant of a PlayerStreamer from GET /v1/PlayerStreamers/{Sid}/PlaybackGrant.",
      method: "GET",
      path: "/v1/PlayerStreamers/{Sid}/PlaybackGrant",
      operationId: "FetchPlayerStreamerPlaybackGrant",
      inputSchema: fetchPlaybackGrantSchema,
      handler: (input) =>
        run(fetchPlaybackGrantSchema, input, (parsed) => client.fetchPlayerStreamerPlaybackGrant(parsed.sid)),
    },
    {
      name: "create_player_streamer_playback_grant",
      description: "Create a PlaybackGrant authorizing a player SDK connection via POST /v1/PlayerStreamers/{Sid}/PlaybackGrant.",
      method: "POST",
      path: "/v1/PlayerStreamers/{Sid}/PlaybackGrant",
      operationId: "CreatePlayerStreamerPlaybackGrant",
      inputSchema: createPlaybackGrantSchema,
      handler: (input) =>
        run(createPlaybackGrantSchema, input, (parsed) =>
          client.createPlayerStreamerPlaybackGrant(parsed.sid, {
            accessControlAllowOrigin: parsed.accessControlAllowOrigin,
            ttl: parsed.ttl,
          })
        ),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
