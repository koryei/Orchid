import { z } from "zod";
import {
  ApiError,
  PolyClient,
  type ClientOptions,
  type JsonObject,
  type PathValue,
  type QueryValue,
} from "./client";
import { SDK_ENDPOINTS } from "./client";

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

/** Semantic MCP server exposing every operation of the Poly API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-poly-v1-openapi";
const SERVER_VERSION = "v1";

/** Path parameter: an identifier, optionally with `/`-separated resource segments. */
const pathParam = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/, "must be a plain resource identifier")
  .describe("Path parameter value");

/** Query parameter: scalar JSON value. */
const queryValue = z.union([z.string().max(4096), z.number(), z.boolean()]);

/** Google API common query parameters shared by every operation. */
const commonQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional(),
  access_token: z.string().max(4096).optional(),
  alt: z.enum(["json", "media", "proto"]).optional(),
  callback: z.string().max(1024).optional(),
  fields: z.string().max(4096).optional(),
  key: z.string().max(1024).optional(),
  oauth_token: z.string().max(4096).optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().max(40).optional(),
  upload_protocol: z.string().max(256).optional(),
  uploadType: z.string().max(256).optional(),
};

const pagingQuery = {
  orderBy: z.string().max(256).optional(),
  pageSize: z.number().int().min(1).max(100).optional(),
  pageToken: z.string().max(4096).optional(),
  format: z.string().max(64).optional(),
};

/** Strict input schemas, one per operation. */
const listAssetsInput = z
  .object({
    path: z.object({}).strict().optional(),
    query: z
      .object({
        ...commonQuery,
        ...pagingQuery,
        category: z.string().max(256).optional(),
        curated: z.boolean().optional(),
        keywords: z.string().max(4096).optional(),
        maxComplexity: z
          .enum(["COMPLEXITY_UNSPECIFIED", "COMPLEX", "MEDIUM", "SIMPLE"])
          .optional(),
      })
      .strict()
      .optional(),
    body: z.unknown().optional(),
    signal: z.custom<AbortSignal>((value) => typeof value === "object" && value !== null).optional(),
  })
  .strict();

const getAssetInput = z
  .object({
    path: z.object({ name: pathParam }).strict(),
    query: z.object({ ...commonQuery }).strict().optional(),
    body: z.unknown().optional(),
    signal: z.custom<AbortSignal>((value) => typeof value === "object" && value !== null).optional(),
  })
  .strict();

const listUserAssetsInput = z
  .object({
    path: z.object({ name: pathParam }).strict(),
    query: z
      .object({
        ...commonQuery,
        ...pagingQuery,
        visibility: z.enum(["VISIBILITY_UNSPECIFIED", "PUBLISHED", "PRIVATE"]).optional(),
      })
      .strict()
      .optional(),
    body: z.unknown().optional(),
    signal: z.custom<AbortSignal>((value) => typeof value === "object" && value !== null).optional(),
  })
  .strict();

const listLikedAssetsInput = z
  .object({
    path: z.object({ name: pathParam }).strict(),
    query: z
      .object({
        ...commonQuery,
        ...pagingQuery,
      })
      .strict()
      .optional(),
    body: z.unknown().optional(),
    signal: z.custom<AbortSignal>((value) => typeof value === "object" && value !== null).optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

/** Tool names for the four Poly operations. */
export const TOOL_NAMES = {
  "poly.assets.list": "assets_list",
  "poly.assets.get": "assets_get",
  "poly.users.assets.list": "users_assets_list",
  "poly.users.likedassets.list": "users_liked_assets_list",
} as const;

/** Convert an operation id such as `poly.users.assets.list` into `users_assets_list`. */
export function toolNameFor(operationId: string): string {
  const known = TOOL_NAMES[operationId as keyof typeof TOOL_NAMES];
  if (known !== undefined) {
    return known;
  }
  const parts = operationId.split(".").filter((part) => part.length > 0);
  const withoutService = parts[0] === "poly" && parts.length > 1 ? parts.slice(1) : parts;
  return withoutService
    .join("_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

const SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  "poly.assets.list": listAssetsInput,
  "poly.assets.get": getAssetInput,
  "poly.users.assets.list": listUserAssetsInput,
  "poly.users.likedassets.list": listLikedAssetsInput,
};

const DESCRIPTIONS: Readonly<Record<string, string>> = {
  "poly.assets.list":
    "Lists all public, remixable 3D assets from Poly. Optional filters: category, curated, format, keywords, maxComplexity, orderBy, pageSize, pageToken.",
  "poly.assets.get":
    "Returns detailed information about one Poly asset by name (`assets/{ASSET_ID}`). Private assets require the author's OAuth token.",
  "poly.users.assets.list":
    "Lists assets authored by a user. Only the value `me` is supported for name and requires an OAuth token.",
  "poly.users.likedassets.list":
    "Lists assets liked by a user. Only the value `me` is supported for name and requires an OAuth token.",
};

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PolyClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const inputSchema = SCHEMAS[endpoint.operationId] ?? z.object({}).strict();
    return {
      name: toolNameFor(endpoint.operationId),
      description: DESCRIPTIONS[endpoint.operationId] ?? `Call ${endpoint.operationId}.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data as {
          path?: Record<string, PathValue>;
          query?: Record<string, QueryValue>;
          body?: unknown;
          signal?: AbortSignal;
        };
        try {
          const result = await client.call<JsonObject>(endpoint.operationId, {
            path: data.path,
            query: data.query,
            body: data.body,
            signal: data.signal,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PolyClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PolyClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PolyClient());

export type { ClientOptions };
