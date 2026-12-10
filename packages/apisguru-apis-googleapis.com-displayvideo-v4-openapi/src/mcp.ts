import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GoogleBytestreamMedia,
  type Operation,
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

/** Semantic MCP server exposing every operation of the Display & Video 360 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-displayvideo-v4-openapi";
const SERVER_VERSION = "4.0.0";

const googleQueryShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key identifying the calling project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Indent the JSON response"),
  quotaUser: z.string().max(40).optional().describe("Quota identifier (max 40 characters)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media"),
};

const downloadSchema = z
  .object({
    resourceName: z
      .string()
      .min(1)
      .describe("Name of the media being downloaded, e.g. files/abc123"),
    ...googleQueryShape,
  })
  .strict();

const uploadSchema = z
  .object({
    resourceName: z.string().min(1).describe("Name of the media resource being written"),
    body: z
      .string()
      .optional()
      .describe("Media payload sent as application/octet-stream (UTF-8 text or base64 bytes)"),
    ...googleQueryShape,
  })
  .strict();

const operationSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource, e.g. operations/12345"),
    ...googleQueryShape,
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
      name: "download_media",
      description:
        "Download media from GET /download/{resourceName} with alt=media. Returns the media resource descriptor.",
      method: "GET",
      path: "/download/{resourceName}",
      operationId: "displayvideo.media.download",
      inputSchema: downloadSchema,
      handler: (input) =>
        run(
          downloadSchema,
          input,
          async (parsed): Promise<GoogleBytestreamMedia> => client.downloadMedia(parsed)
        ),
    },
    {
      name: "upload_media",
      description:
        "Upload media to POST /media/{resourceName} with uploadType=media. Returns the stored media resource descriptor.",
      method: "POST",
      path: "/media/{resourceName}",
      operationId: "displayvideo.media.upload",
      inputSchema: uploadSchema,
      handler: (input) =>
        run(
          uploadSchema,
          input,
          async (parsed): Promise<GoogleBytestreamMedia> => client.uploadMedia(parsed)
        ),
    },
    {
      name: "get_sdf_download_operation",
      description:
        "Get the latest state of an asynchronous SDF download task operation from GET /v4/{name}. Poll every 30 seconds.",
      method: "GET",
      path: "/v4/{name}",
      operationId: "displayvideo.sdfdownloadtasks.operations.get",
      inputSchema: operationSchema,
      handler: (input) =>
        run(operationSchema, input, async (parsed): Promise<Operation> => client.getOperation(parsed)),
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
