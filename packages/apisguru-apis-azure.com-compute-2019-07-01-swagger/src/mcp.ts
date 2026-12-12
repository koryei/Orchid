import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
} from "./client";
import {
  MAX_HEADER_VALUE_LENGTH,
  MAX_PATH_PARAM_LENGTH,
  MAX_QUERY_KEY_LENGTH,
  MAX_QUERY_VALUE_LENGTH,
  describeUnsafePayload,
  isSafeHeaderName,
  isSafePathParam,
  redactSecrets,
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

const SERVER_NAME = "apisguru-apis-azure.com-compute-2019-07-01-swagger";
const SERVER_VERSION = "2019-07-01";

/** Keys that would let an input mutate an object prototype. */
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
/** Characters that enable header/CRLF injection. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
/** Encoded (or literal) traversal sequences and separators. */
const TRAVERSAL = /(?:^|[/\\])\.\.?(?:[/\\]|$)|%(?:2e|2f|5c|00)/i;

const boundedString = (max: number): z.ZodString => z.string().min(1).max(max);

const pathValue = boundedString(MAX_PATH_PARAM_LENGTH)
  .refine((value) => !CONTROL_CHARS.test(value) && !value.includes("\\"), {
    message: "Path parameter contains control characters or a backslash",
  })
  .refine((value) => isSafePathParam(value) && !TRAVERSAL.test(value), {
    message: "Path parameter contains a traversal sequence",
  });

const queryKey = boundedString(MAX_QUERY_KEY_LENGTH)
  .refine((key) => !POLLUTION_KEYS.has(key), { message: "Query parameter name is not allowed" })
  .refine((key) => !CONTROL_CHARS.test(key), { message: "Query parameter name contains control characters" });

const queryValue = z
  .string()
  .max(MAX_QUERY_VALUE_LENGTH)
  .refine((value) => !CONTROL_CHARS.test(value), {
    message: "Query parameter value contains control characters",
  });

const querySchema = z
  .record(queryKey, z.union([queryValue, z.number(), z.boolean()]))
  .refine((entries) => Object.keys(entries).length <= 64, { message: "Too many query parameters" })
  .optional()
  .describe("Query-string parameters, e.g. {\"$expand\": \"instanceView\"}");

const bodySchema = z
  .unknown()
  .refine((value) => describeUnsafePayload(value) === null, {
    message: "Request body is unsafe (pollution key, cycle, or excessive depth/size)",
  })
  .optional()
  .describe("JSON request body payload");

const headerName = boundedString(64).refine(isSafeHeaderName, { message: "Invalid header name" });

const headerValue = z
  .string()
  .max(MAX_HEADER_VALUE_LENGTH)
  .refine((value) => !/[\r\n]/.test(value), { message: "Header value contains CRLF" })
  .refine((value) => !value.includes("\u0000"), { message: "Header value contains a NUL byte" });

const sharedFields = {
  query: querySchema,
  body: bodySchema,
  headers: z
    .record(headerName, headerValue)
    .refine((entries) => Object.keys(entries).length <= 32, { message: "Too many headers" })
    .optional()
    .describe("Additional request headers"),
};

/** Placeholder names of an endpoint path template, in declaration order. */
function pathPlaceholders(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Strict Zod schema for the path parameters of one endpoint. */
function buildPathSchema(template: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathPlaceholders(template)) {
    const field = pathValue.describe(`Path parameter ${name}`);
    shape[name] = name === "subscriptionId" ? field.optional() : field;
  }
  if (Object.keys(shape).length === 0) {
    return z.object({}).strict().optional();
  }
  return z.object(shape).strict();
}

/** Strict input schema for one endpoint tool. */
function buildInputSchema(template: string): z.ZodObject<z.ZodRawShape> {
  return z
    .object({
      path: buildPathSchema(template),
      ...sharedFields,
    })
    .strict();
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secret?: string): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw, secret);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

interface ToolInput {
  path?: Record<string, string>;
  query?: Record<string, string | number | boolean>;
  body?: unknown;
  headers?: Record<string, string>;
}

function buildTool(
  client: OrchidClient,
  endpoint: EndpointSpec,
  schema: z.ZodObject<z.ZodRawShape>,
  secret: string | undefined
): McpTool {
  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}) on the Azure Compute Management API.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")), secret);
      }
      const value = parsed.data as ToolInput;
      try {
        const data = await client.request(endpoint.method, endpoint.path, {
          path: value.path ?? {},
          query: value.query ?? {},
          body: value.body,
          headers: value.headers ?? {},
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error, secret);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient, secret?: string): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) =>
    buildTool(client, endpoint, buildInputSchema(endpoint.path), secret)
  );
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient, secret?: string): McpServer {
  const tools = createMcpTools(client, secret);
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
