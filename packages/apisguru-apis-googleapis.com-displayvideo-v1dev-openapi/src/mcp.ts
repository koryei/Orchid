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

const SERVER_NAME = "apisguru-apis-googleapis.com-displayvideo-v1dev-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  dollarXgafv: z
    .enum(["1", "2"])
    .optional()
    .describe("$.xgafv query parameter selecting the V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key identifying the project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return an indented response body"),
  quotaUser: z.string().max(40).optional().describe("Quota identity of at most 40 characters"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol, e.g. raw or multipart"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol, e.g. media"),
};

const resourceNameField = z
  .string()
  .min(1)
  .describe("Media resource name, e.g. files/abc123 (slashes keep the hierarchy)");

const downloadSchema = z
  .object({
    ...commonShape,
    resourceName: resourceNameField,
  })
  .strict();

const uploadSchema = z
  .object({
    ...commonShape,
    resourceName: resourceNameField,
    body: z.string().describe("Media payload uploaded as application/octet-stream"),
    contentType: z.string().min(1).optional().describe("Content type of the uploaded payload"),
  })
  .strict();

const operationSchema = z
  .object({
    ...commonShape,
    name: z.string().min(1).describe("The name of the operation resource, e.g. operations/123"),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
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
        "Download media from GET /download/{resourceName}; pass alt=media for a successful download.",
      method: "GET",
      path: "/download/{resourceName}",
      operationId: "displayvideo.media.download",
      inputSchema: downloadSchema,
      handler: (input) =>
        run(downloadSchema, input, async (parsed): Promise<GoogleBytestreamMedia> =>
          client.downloadMedia(parsed)
        ),
    },
    {
      name: "upload_media",
      description:
        "Upload media to POST /media/{resourceName}; pass uploadType=media for a successful upload.",
      method: "POST",
      path: "/media/{resourceName}",
      operationId: "displayvideo.media.upload",
      inputSchema: uploadSchema,
      handler: (input) =>
        run(uploadSchema, input, async (parsed): Promise<GoogleBytestreamMedia> =>
          client.uploadMedia(parsed)
        ),
    },
    {
      name: "get_sdf_download_operation",
      description:
        "Poll GET /v1dev/{name} for the latest state of an asynchronous SDF download task operation; poll every 30 seconds.",
      method: "GET",
      path: "/v1dev/{name}",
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
