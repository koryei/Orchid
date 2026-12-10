import { z } from "zod";
import {
  AmpUrlClient,
  ApiError,
  type BatchGetAmpUrlsResponse,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the AMP URL API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-acceleratedmobilepageurl-v1-openapi";
const SERVER_VERSION = "0.0.1";

const querySchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
    accessToken: z.string().min(1).optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
    callback: z.string().min(1).optional().describe("JSONP callback name."),
    fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
    key: z.string().min(1).optional().describe("API key identifying your project."),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
    quotaUser: z.string().max(40).optional().describe("Opaque quota identifier, at most 40 characters."),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol, e.g. raw or multipart."),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
  })
  .strict();

const batchGetSchema = z
  .object({
    lookupStrategy: z
      .enum(["FETCH_LIVE_DOC", "IN_INDEX_DOC"])
      .optional()
      .describe("The lookup strategy being requested."),
    urls: z
      .array(z.string().min(1))
      .max(50)
      .optional()
      .describe("Public URLs to look up, case-sensitive, up to 50 per request."),
    query: querySchema.optional().describe("API-wide query parameters."),
  })
  .strict();

type BatchGetInput = z.infer<typeof batchGetSchema>;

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

async function executeBatchGet(
  client: AmpUrlClient,
  parsed: BatchGetInput
): Promise<BatchGetAmpUrlsResponse> {
  return client.batchGetAmpUrls(
    { lookupStrategy: parsed.lookupStrategy, urls: parsed.urls },
    parsed.query ?? {}
  );
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AmpUrlClient): readonly McpTool[] {
  return [
    {
      name: "amp_urls_batch_get",
      description:
        "Returns AMP URL(s) and equivalent AMP Cache URL(s) for a batch of public URLs via POST /v1/ampUrls:batchGet.",
      method: "POST",
      path: "/v1/ampUrls:batchGet",
      operationId: "acceleratedmobilepageurl.ampUrls.batchGet",
      inputSchema: batchGetSchema,
      handler: async (input) => {
        const result = batchGetSchema.safeParse(input);
        if (!result.success) {
          return errorResult(result.error);
        }
        try {
          return textResult(await executeBatchGet(client, result.data));
        } catch (error) {
          return errorResult(error);
        }
      },
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AmpUrlClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AmpUrlClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AmpUrlClient());

export type { ClientOptions };
