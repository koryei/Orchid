import { z } from "zod";
import {
  ApiError,
  CloudAssetClient,
  type ClientOptions,
  type ListAssetsResponse,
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

/** Tool descriptor returned by {@link McpServer.listTools}. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Cloud Asset API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudasset-v1p5beta1-openapi";
const SERVER_VERSION = "0.0.1";

const CONTENT_TYPES = [
  "CONTENT_TYPE_UNSPECIFIED",
  "RESOURCE",
  "IAM_POLICY",
  "ORG_POLICY",
  "ACCESS_POLICY",
] as const;

const listAssetsSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe(
        'Required. Organization or project: "organizations/123", "projects/my-project-id" or "projects/12345".'
      ),
    assetTypes: z
      .array(z.string().min(1))
      .min(1)
      .optional()
      .describe('Asset types to snapshot, e.g. ["compute.googleapis.com/Disk"]; RE2 patterns allowed.'),
    contentType: z
      .enum(CONTENT_TYPES)
      .optional()
      .describe("Asset content type; when omitted only the asset names are returned."),
    pageSize: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("Maximum number of assets per page (default 100, maximum 1000)."),
    pageToken: z
      .string()
      .min(1)
      .optional()
      .describe("next_page_token from a previous ListAssetsResponse."),
    readTime: z
      .string()
      .min(1)
      .optional()
      .describe("RFC 3339 snapshot timestamp between now and now minus 35 days."),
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
export function createMcpTools(client: CloudAssetClient): readonly McpTool[] {
  return [
    {
      name: "cloudasset_assets_list",
      description:
        "Lists assets with time and resource types, returning paged results (GET /v1p5beta1/{parent}/assets).",
      method: "GET",
      path: "/v1p5beta1/{parent}/assets",
      operationId: "cloudasset.assets.list",
      inputSchema: listAssetsSchema,
      handler: (input) =>
        run(
          listAssetsSchema,
          input,
          async (parsed): Promise<ListAssetsResponse> =>
            client.listAssets({
              parent: parsed.parent,
              assetTypes: parsed.assetTypes,
              contentType: parsed.contentType,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
              readTime: parsed.readTime,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudAssetClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudAssetClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudAssetClient());

export type { ClientOptions };
