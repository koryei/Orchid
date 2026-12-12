import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  pathParameterNames,
  type ClientOptions,
  type EndpointSpec,
  type OperationId,
} from "./client";
import { CONTROL_CHARS, POLLUTED_KEYS, hasUnsafeStructure, isRecord, stripPollutedKeys } from "./guards";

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

/** Semantic MCP server exposing every operation of the Azure Compute API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-2017-12-01-swagger";
const SERVER_VERSION = "2017-12-01";
const MAX_PATH_PARAM_LENGTH = 256;
const MAX_QUERY_KEY_LENGTH = 256;
const MAX_QUERY_VALUE_LENGTH = 4096;
const MAX_BODY_DEPTH = 32;
const UNSAFE_PATH_SEGMENT = /[\/\\]/;
const INLINE_CREDENTIAL = /([a-z][a-z0-9+.-]*:\/\/)[^/?#\s@]+@/gi;
const BEARER_VALUE = /\b(bearer)\s+[A-Za-z0-9._~+/-]+=*/gi;
const SECRET_QUERY = /([?&](?:sig|code|access_token|refresh_token|id_token|token|key|api[-_]?key|password|secret)=)[^&#]*/gi;

const queryValueSchema = z.union([z.string().max(MAX_QUERY_VALUE_LENGTH), z.number().finite(), z.boolean()]);

const querySchema = z
  .record(z.string().min(1).max(MAX_QUERY_KEY_LENGTH), queryValueSchema)
  .refine((record) => Object.keys(record).every((key) => !POLLUTED_KEYS.has(key) && !CONTROL_CHARS.test(key)), {
    message: "Query parameter names must be plain and free of control characters",
  })
  .optional()
  .describe("Query-string parameters such as $filter, $top or $expand");

const pathParamSchema = z
  .string()
  .min(1)
  .max(MAX_PATH_PARAM_LENGTH)
  .refine((value) => !UNSAFE_PATH_SEGMENT.test(value) && !value.includes("..") && !CONTROL_CHARS.test(value), {
    message: "Path parameter must not contain slashes, control characters or traversal sequences",
  });

const bodySchema = z
  .unknown()
  .refine((value) => value === undefined || isRecord(value), {
    message: "Request body must be a JSON object",
  })
  .refine((value) => !hasUnsafeStructure(value, MAX_BODY_DEPTH), {
    message: "Request body must not contain prototype-polluting keys or excessive nesting",
  })
  .optional()
  .describe("JSON request body for the operation");

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

function schemaFor(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = { query: querySchema };
  for (const name of pathParameterNames(endpoint.path)) {
    shape[name] =
      name === "subscriptionId"
        ? pathParamSchema.optional().describe("Azure subscription id; defaults to the client subscription")
        : pathParamSchema.describe(`Path parameter {${name}}`);
  }
  if (endpoint.method === "PUT" || endpoint.method === "POST" || endpoint.method === "PATCH") {
    shape.body = bodySchema;
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
}

function redact(text: string): string {
  return text
    .replace(INLINE_CREDENTIAL, "$1[redacted]@")
    .replace(BEARER_VALUE, "$1 [redacted]")
    .replace(SECRET_QUERY, "$1[redacted]");
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redact(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const inputSchema = schemaFor(endpoint);
  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      if (hasUnsafeStructure(input, MAX_BODY_DEPTH)) {
        return errorResult(new Error("Input contains prototype-polluting keys or excessive nesting"));
      }
      const parsed = inputSchema.safeParse(stripPollutedKeys(input ?? {}));
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string | number> = {};
      for (const name of pathParameterNames(endpoint.path)) {
        const value = values[name];
        if (typeof value === "string" || typeof value === "number") {
          pathParams[name] = value;
        }
      }
      const query: Record<string, string | number | boolean> = {};
      const rawQuery = values.query;
      if (rawQuery && typeof rawQuery === "object" && !Array.isArray(rawQuery)) {
        for (const [key, value] of Object.entries(rawQuery as Record<string, string | number | boolean>)) {
          if (!POLLUTED_KEYS.has(key)) {
            query[key] = value;
          }
        }
      }
      try {
        const data = await client.invoke(endpoint, {
          path: pathParams,
          query,
          body: values.body,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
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
        return { content: [{ type: "text", text: `Unknown tool: ${redact(String(name))}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions, OperationId };
