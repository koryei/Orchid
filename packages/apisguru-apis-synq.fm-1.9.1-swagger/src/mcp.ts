import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonObject,
  type StreamInformationObject,
  type UploaderInformationObject,
  type UploadParameterObject,
  type VideoObject,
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

/** Semantic MCP server exposing every operation of the SYNQ Video API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-synq.fm-1.9.1-swagger";
const SERVER_VERSION = "1.9.1";

const apiKeySchema = z.string().min(1).optional().describe("Per-call API key overriding the client key");

const videoIdSchema = z.string().min(1).describe("The ID of the video");

const createSchema = z
  .object({
    apiKey: apiKeySchema,
    userdata: z
      .union([z.string().min(1), z.record(z.unknown())])
      .optional()
      .describe("Additional metadata associated with the video (JSON string or object)"),
  })
  .strict();

const detailsSchema = z.object({ apiKey: apiKeySchema, videoId: videoIdSchema }).strict();

const querySchema = z
  .object({
    apiKey: apiKeySchema,
    filter: z.string().min(1).describe("JavaScript code run over each video object to decide matches"),
  })
  .strict();

const streamSchema = z.object({ apiKey: apiKeySchema, videoId: videoIdSchema }).strict();

const updateSchema = z
  .object({
    apiKey: apiKeySchema,
    videoId: videoIdSchema,
    source: z.string().min(1).describe("JavaScript code executed on the video object"),
  })
  .strict();

const uploadSchema = z.object({ apiKey: apiKeySchema, videoId: videoIdSchema }).strict();

const uploaderSchema = z
  .object({
    apiKey: apiKeySchema,
    videoId: videoIdSchema,
    timeout: z
      .string()
      .min(1)
      .optional()
      .describe("How long the uploader widget works, from '30 minutes' to '2 days'"),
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
      name: "create_video",
      description:
        "Create a new video, optionally setting metadata fields inside its userdata object (POST /video/create).",
      method: "POST",
      path: "/video/create",
      operationId: "create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<VideoObject> =>
          client.create({ userdata: parsed.userdata, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "video_details",
      description: "Return the metadata of a single video by ID (POST /video/details).",
      method: "POST",
      path: "/video/details",
      operationId: "details",
      inputSchema: detailsSchema,
      handler: (input) =>
        run(detailsSchema, input, async (parsed): Promise<VideoObject> =>
          client.details({ videoId: parsed.videoId, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "query_videos",
      description:
        "Find videos matching any criteria by running a JavaScript function over each video object (POST /video/query).",
      method: "POST",
      path: "/video/query",
      operationId: "query",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, async (parsed): Promise<JsonObject[]> =>
          client.query({ filter: parsed.filter, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "stream_video",
      description:
        "Return the stream URL for broadcasting software plus the playback URL for viewers (POST /video/stream).",
      method: "POST",
      path: "/video/stream",
      operationId: "stream",
      inputSchema: streamSchema,
      handler: (input) =>
        run(streamSchema, input, async (parsed): Promise<StreamInformationObject> =>
          client.stream({ videoId: parsed.videoId, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "update_video",
      description:
        "Update a video's metadata through JavaScript code, limited to fields inside userdata (POST /video/update).",
      method: "POST",
      path: "/video/update",
      operationId: "update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<VideoObject> =>
          client.update({ videoId: parsed.videoId, source: parsed.source, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "upload_video",
      description:
        "Return the parameters needed to upload a video file to Amazon S3 (POST /video/upload).",
      method: "POST",
      path: "/video/upload",
      operationId: "upload",
      inputSchema: uploadSchema,
      handler: (input) =>
        run(uploadSchema, input, async (parsed): Promise<UploadParameterObject> =>
          client.upload({ videoId: parsed.videoId, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "uploader_url",
      description:
        "Return an embeddable uploader widget URL for a video (POST /video/uploader).",
      method: "POST",
      path: "/video/uploader",
      operationId: "uploader",
      inputSchema: uploaderSchema,
      handler: (input) =>
        run(uploaderSchema, input, async (parsed): Promise<UploaderInformationObject> =>
          client.uploader({ videoId: parsed.videoId, timeout: parsed.timeout, apiKey: parsed.apiKey })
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
