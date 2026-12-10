import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  pathParamsOf,
  type EndpointSpec,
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

/** Semantic MCP server exposing every operation of the Discovery Engine API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-discoveryengine-v1alpha-openapi";
const SERVER_VERSION = "1.0.0";

/** Google API system query parameters shared by every operation. */
const SYSTEM_QUERY_FIELDS = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSON-P callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

/** Per-operation query parameters declared by the OpenAPI document. */
const OP_QUERY_FIELDS: Record<string, z.ZodTypeAny> = {
  includeTailSuggestions: z.boolean().optional().describe("Return tail suggestions when nothing matches the full query"),
  query: z.string().max(128).optional().describe("Typeahead input used to fetch suggestions"),
  queryModel: z.string().min(1).optional().describe("Autocomplete data model override"),
  userPseudoId: z.string().max(128).optional().describe("Stable visitor identifier"),
  updateMask: z.string().min(1).optional().describe("Fields of the resource to update"),
  filter: z.string().min(1).optional().describe("Standard list filter expression"),
  pageSize: z.number().int().min(0).optional().describe("Maximum number of resources to return"),
  pageToken: z.string().min(1).optional().describe("Token for the next page of results"),
  orderBy: z.string().min(1).optional().describe("Comma-separated ordering expression"),
  createAdvancedSiteSearch: z.boolean().optional().describe("Create an advanced site search data store"),
  dataStoreId: z.string().min(1).optional().describe("Client-assigned data store id"),
  documentId: z.string().min(1).optional().describe("Client-assigned document id"),
  engineId: z.string().min(1).optional().describe("Client-assigned engine id"),
  schemaId: z.string().min(1).optional().describe("Client-assigned schema id"),
  ets: z.string().min(1).optional().describe("Event timestamp in milliseconds"),
  uri: z.string().max(5000).optional().describe("URL including cgi-parameters but excluding the hash fragment"),
  userEvent: z.string().min(1).optional().describe("URL encoded UserEvent proto"),
};

/** Mapping from camelCase schema fields to the wire query parameter names. */
const SYSTEM_QUERY_NAMES: Record<string, string> = {
  xgafv: "$.xgafv",
  accessToken: "access_token",
  alt: "alt",
  callback: "callback",
  fields: "fields",
  key: "key",
  oauthToken: "oauth_token",
  prettyPrint: "prettyPrint",
  quotaUser: "quotaUser",
  uploadProtocol: "upload_protocol",
  uploadType: "uploadType",
};

/** Deterministic snake_case MCP tool name derived from an `operationId`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/^discoveryengine\./, "")
    .replace(/\./g, "_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

function buildInputSchema(spec: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of pathParamsOf(spec.path)) {
    shape[param] = z.string().min(1).describe(`Required path parameter {${param}}`);
  }
  for (const [field, schema] of Object.entries(OP_QUERY_FIELDS)) {
    shape[field] = schema;
  }
  for (const [field, schema] of Object.entries(SYSTEM_QUERY_FIELDS)) {
    shape[field] = schema;
  }
  shape.body = z
    .record(z.unknown())
    .optional()
    .describe("JSON request body forwarded verbatim to the API");
  return z.object(shape).strict();
}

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

interface RequestInput {
  pathParams: Record<string, string>;
  query: Record<string, string | number | boolean>;
  body: Record<string, unknown> | undefined;
}

function toRequestInput(spec: EndpointSpec, parsed: Record<string, unknown>): RequestInput {
  const pathParamNames = new Set(pathParamsOf(spec.path));
  const pathParams: Record<string, string> = {};
  const query: Record<string, string | number | boolean> = {};
  let body: Record<string, unknown> | undefined;
  for (const [key, value] of Object.entries(parsed)) {
    if (value === undefined) continue;
    if (key === "body") {
      body = value as Record<string, unknown>;
    } else if (pathParamNames.has(key)) {
      pathParams[key] = String(value);
    } else {
      query[SYSTEM_QUERY_NAMES[key] ?? key] = value as string | number | boolean;
    }
  }
  return { pathParams, query, body };
}

function buildTool(client: OrchidClient, spec: EndpointSpec): McpTool {
  const inputSchema = buildInputSchema(spec);
  return {
    name: toolName(spec.operationId),
    description: `${spec.method} ${spec.path} — Discovery Engine operation ${spec.operationId}.`,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const { pathParams, query, body } = toRequestInput(spec, parsed.data as Record<string, unknown>);
      try {
        return textResult(
          await client.request(spec.method, client.fillPath(spec.path, pathParams), { query, body })
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec) => buildTool(client, spec));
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
