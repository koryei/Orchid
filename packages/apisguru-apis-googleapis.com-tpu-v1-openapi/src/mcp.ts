import { z } from "zod";
import {
  ApiError,
  SDK_ENDPOINTS,
  TpuClient,
  type ClientOptions,
  type JsonObject,
  type PathValue,
  type QueryValue,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Cloud TPU API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-tpu-v1-openapi";
const SERVER_VERSION = "v1";

/** Path parameter: a Google resource name or identifier, never traversal. */
const pathParam = z
  .string()
  .min(1)
  .max(512)
  .refine(
    (value) =>
      !/[\u0000-\u001f\u007f\\]/.test(value) &&
      !/%2e|%2f|%5c/i.test(value) &&
      value.split("/").every((segment) => segment.length > 0 && segment !== "." && segment !== ".."),
    "must be a safe resource name"
  )
  .describe("Path parameter value");

/** Query parameter: scalar JSON value. */
const queryValue = z.union([z.string().max(4096), z.number(), z.boolean()]);

/** Common Google API system query parameters accepted by every operation. */
const commonQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Partial response field selector"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().max(40).optional().describe("Quota identifier"),
  uploadType: z.string().optional().describe("Legacy upload protocol"),
  upload_protocol: z.string().optional().describe("Upload protocol"),
};

/** Optional pagination / filtering query parameters shared by list calls. */
const listQuery = {
  filter: z.string().optional().describe("Filter expression"),
  orderBy: z.string().optional().describe("Sort order"),
  pageSize: z.number().int().optional().describe("Maximum number of results"),
  pageToken: z.string().optional().describe("Continuation token"),
  nodeId: z.string().optional().describe("Unqualified resource name"),
};

/** JSON body of a TPU node creation request. */
const nodeBody = z
  .object({
    name: z.string().optional(),
    description: z.string().max(512).optional(),
    acceleratorType: z.string().optional(),
    tensorflowVersion: z.string().optional(),
    network: z.string().optional(),
    cidrBlock: z.string().optional(),
    useServiceNetworking: z.boolean().optional(),
    labels: z.record(z.string(), z.string()).optional(),
    schedulingConfig: z
      .object({ preemptible: z.boolean().optional(), reserved: z.boolean().optional() })
      .strict()
      .optional(),
  })
  .strict();

type SchemaShape = {
  path: z.ZodObject<Record<string, typeof pathParam>>;
  query?: z.ZodObject<Record<string, z.ZodTypeAny>>;
  body?: z.ZodTypeAny;
};

function buildSchema(shape: SchemaShape): z.ZodTypeAny {
  const fields: Record<string, z.ZodTypeAny> = { path: shape.path.strict() };
  if (shape.query) {
    fields.query = shape.query.strict().optional();
  }
  if (shape.body) {
    fields.body = shape.body.optional();
  }
  return z.object(fields).strict();
}

const NAME_PATH = z.object({ name: pathParam });
const PARENT_PATH = z.object({ parent: pathParam });

/** Schema-specific definitions keyed by operation id. */
const SCHEMAS: Record<string, z.ZodTypeAny> = {
  "tpu.projects.locations.operations.delete": buildSchema({
    path: NAME_PATH,
    query: z.object(commonQuery),
  }),
  "tpu.projects.locations.tensorflowVersions.get": buildSchema({
    path: NAME_PATH,
    query: z.object(commonQuery),
  }),
  "tpu.projects.locations.list": buildSchema({
    path: NAME_PATH,
    query: z.object({ ...commonQuery, ...listQuery }),
  }),
  "tpu.projects.locations.operations.list": buildSchema({
    path: NAME_PATH,
    query: z.object({ ...commonQuery, ...listQuery }),
  }),
  "tpu.projects.locations.operations.cancel": buildSchema({
    path: NAME_PATH,
    query: z.object(commonQuery),
    body: z.object({}).strict(),
  }),
  "tpu.projects.locations.nodes.reimage": buildSchema({
    path: NAME_PATH,
    query: z.object(commonQuery),
    body: z.object({ tensorflowVersion: z.string().optional() }).strict(),
  }),
  "tpu.projects.locations.nodes.start": buildSchema({
    path: NAME_PATH,
    query: z.object(commonQuery),
    body: z.object({}).strict(),
  }),
  "tpu.projects.locations.nodes.stop": buildSchema({
    path: NAME_PATH,
    query: z.object(commonQuery),
    body: z.object({}).strict(),
  }),
  "tpu.projects.locations.acceleratorTypes.list": buildSchema({
    path: PARENT_PATH,
    query: z.object({ ...commonQuery, ...listQuery }),
  }),
  "tpu.projects.locations.nodes.list": buildSchema({
    path: PARENT_PATH,
    query: z.object({ ...commonQuery, pageSize: listQuery.pageSize, pageToken: listQuery.pageToken }),
  }),
  "tpu.projects.locations.nodes.create": buildSchema({
    path: PARENT_PATH,
    query: z.object({ ...commonQuery, nodeId: listQuery.nodeId }),
    body: nodeBody,
  }),
  "tpu.projects.locations.tensorflowVersions.list": buildSchema({
    path: PARENT_PATH,
    query: z.object({ ...commonQuery, ...listQuery }),
  }),
};

const FALLBACK_SCHEMA = buildSchema({ path: NAME_PATH, query: z.object(commonQuery) });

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

/** Convert `tpu.projects.locations.nodes.list` into `locations_nodes_list`. */
export function toolNameFor(operationId: string): string {
  const parts = operationId.split(".").filter((part) => part.length > 0);
  const withoutService = parts[0] === "tpu" && parts.length > 1 ? parts.slice(1) : parts;
  return withoutService
    .join("_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function schemaFor(operationId: string): z.ZodTypeAny {
  return SCHEMAS[operationId] ?? FALLBACK_SCHEMA;
}

interface ParsedInput {
  path?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TpuClient): readonly McpTool[] {
  const used = new Set<string>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const base = toolNameFor(endpoint.operationId);
    const name = used.has(base) ? `${base}_${endpoint.method.toLowerCase()}` : base;
    used.add(name);
    const inputSchema = schemaFor(endpoint.operationId);
    return {
      name,
      description: `Call ${endpoint.operationId} (${endpoint.method} ${endpoint.path}) on the Cloud TPU API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data as ParsedInput;
        try {
          const response = await client.call<JsonObject>(endpoint.operationId, {
            path: data.path,
            query: data.query,
            body: data.body,
          });
          return textResult(response);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TpuClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TpuClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TpuClient());

export type { ClientOptions };
