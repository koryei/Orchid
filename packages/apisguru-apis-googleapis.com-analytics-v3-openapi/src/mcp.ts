import { z } from "zod";
import {
  AnalyticsClient,
  ApiError,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type PathValue,
  type QueryValue,
} from "./client";
import {
  MAX_PATH_PARAM_LENGTH,
  MAX_STRING_LENGTH,
  assertBoundedJson,
  redactSecrets,
  sanitizeQueryValue,
} from "./security";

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

/** Summary entry returned by `listTools()`. */
export interface McpToolSummary {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Analytics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolSummary[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-analytics-v3-openapi";
const SERVER_VERSION = "v3";

/** Value accepted as a query-string parameter. */
type QuerySchemaMap = Readonly<Record<string, z.ZodTypeAny>>;

const QUERY_SCHEMAS: QuerySchemaMap = {
  alt: z.enum(["json"]).optional(),
  fields: z.string().max(4096).optional(),
  key: z.string().max(512).optional(),
  oauth_token: z.string().max(4096).optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().max(40).optional(),
  userIp: z.string().max(64).optional(),
  "max-results": z.number().int().min(1).max(10000).optional(),
  "start-index": z.number().int().min(1).optional(),
  ids: z.string().min(1).max(512).optional(),
  "start-date": z.string().min(1).max(64).optional(),
  "end-date": z.string().min(1).max(64).optional(),
  metrics: z.string().min(1).max(4096).optional(),
  dimensions: z.string().max(4096).optional(),
  filters: z.string().max(4096).optional(),
  "include-empty-rows": z.boolean().optional(),
  output: z.enum(["dataTable", "json"]).optional(),
  samplingLevel: z.enum(["DEFAULT", "FASTER", "HIGHER_PRECISION"]).optional(),
  segment: z.string().max(4096).optional(),
  sort: z.string().max(4096).optional(),
  ignoreCustomDataSourceLinks: z.boolean().optional(),
  type: z.string().max(128).optional(),
};

const STANDARD_QUERY = [
  "alt",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "userIp",
] as const;

const PAGING_QUERY = ["max-results", "start-index"] as const;

const DATA_GA_QUERY = [
  "ids",
  "start-date",
  "end-date",
  "metrics",
  "dimensions",
  "filters",
  "include-empty-rows",
  "max-results",
  "output",
  "samplingLevel",
  "segment",
  "sort",
  "start-index",
] as const;

const DATA_MCF_QUERY = [
  "ids",
  "start-date",
  "end-date",
  "metrics",
  "dimensions",
  "filters",
  "max-results",
  "samplingLevel",
  "sort",
  "start-index",
] as const;

const DATA_REALTIME_QUERY = ["ids", "metrics", "dimensions", "filters", "max-results", "sort"] as const;

/** Query parameter names for one operation, derived from the OpenAPI document. */
function queryNamesFor(operationId: string): readonly string[] {
  const names: string[] = [...STANDARD_QUERY];
  if (operationId.endsWith(".list")) {
    names.push(...PAGING_QUERY);
  }
  if (operationId === "analytics.management.remarketingAudience.list") {
    names.push("type");
  }
  if (operationId === "analytics.data.ga.get") {
    names.push(...DATA_GA_QUERY);
  } else if (operationId === "analytics.data.mcf.get") {
    names.push(...DATA_MCF_QUERY);
  } else if (operationId === "analytics.data.realtime.get") {
    names.push(...DATA_REALTIME_QUERY);
  }
  if (
    operationId === "analytics.management.customDimensions.patch" ||
    operationId === "analytics.management.customDimensions.update" ||
    operationId === "analytics.management.customMetrics.patch" ||
    operationId === "analytics.management.customMetrics.update"
  ) {
    names.push("ignoreCustomDataSourceLinks");
  }
  return [...new Set(names)];
}

/** Path parameter names extracted from an OpenAPI path template. */
function pathNamesFor(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

const pathSegment = z
  .string()
  .min(1)
  .max(MAX_PATH_PARAM_LENGTH)
  .regex(/^[A-Za-z0-9~._:-]+$/, "must be a plain identifier (no slashes or traversal)")
  .refine((value) => !value.includes(".."), "must not contain dot segments");

const bodySchema = z.unknown().superRefine((value, ctx) => {
  try {
    assertBoundedJson(value);
  } catch (error) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: error instanceof Error ? error.message : "Invalid JSON body",
    });
  }
});

/** Tool name derived from the OpenAPI operation id. */
function toolNameFor(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/** Human readable label derived from the OpenAPI operation id. */
function humanize(operationId: string): string {
  return operationId
    .split(/[.:]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

interface ParsedInput {
  readonly path: Record<string, PathValue>;
  readonly query: Record<string, QueryValue> | undefined;
  readonly body: unknown;
}

/** Build one MCP tool bound to a client and an OpenAPI operation. */
function buildTool(client: AnalyticsClient, endpoint: EndpointSpec): McpTool {
  const pathNames = pathNamesFor(endpoint.path);
  const queryNames = queryNamesFor(endpoint.operationId);
  const hasBody = endpoint.method !== "GET" && endpoint.method !== "DELETE";

  const shape: Record<string, z.ZodTypeAny> = {};
  if (pathNames.length > 0) {
    const pathShape: Record<string, z.ZodTypeAny> = {};
    for (const name of pathNames) {
      pathShape[name] = pathSegment.describe(`Path parameter \`${name}\` of ${endpoint.path}`);
    }
    shape.path = z.object(pathShape).strict();
  }
  if (queryNames.length > 0) {
    const queryShape: Record<string, z.ZodTypeAny> = {};
    for (const name of queryNames) {
      const schema = QUERY_SCHEMAS[name];
      if (schema) {
        queryShape[name] = schema;
      }
    }
    shape.query = z.object(queryShape).strict().optional();
  }
  if (hasBody) {
    shape.body = bodySchema.describe("JSON request body (see the OpenAPI document)").optional();
  }
  const inputSchema = z.object(shape).strict();

  const requestHint = pathNames.length > 0 ? ` Requires path: ${pathNames.join(", ")}.` : "";
  const description = `${humanize(endpoint.operationId)}. Calls ${endpoint.method} ${endpoint.path} on the Google Analytics API v3.${requestHint}`;

  return {
    name: toolNameFor(endpoint.operationId),
    description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: ParsedInput;
      try {
        const raw = inputSchema.parse(input ?? {}) as {
          path?: Record<string, string>;
          query?: Record<string, unknown>;
          body?: unknown;
        };
        const query: Record<string, QueryValue> = {};
        for (const [key, value] of Object.entries(raw.query ?? {})) {
          if (typeof value === "string") {
            query[key] = sanitizeQueryValue(value);
          } else if (typeof value === "number" || typeof value === "boolean") {
            query[key] = value;
          }
        }
        parsed = { path: raw.path ?? {}, query, body: raw.body };
      } catch (error) {
        return errorResult(error);
      }
      try {
        const result = await client.invoke(endpoint.operationId, {
          path: parsed.path,
          query: parsed.query,
          body: parsed.body,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AnalyticsClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AnalyticsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AnalyticsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AnalyticsClient());

export type { ClientOptions };
export { MAX_STRING_LENGTH };
