import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  pathParams,
  type EndpointSpec,
  type JsonObject,
  type JsonValue,
} from "./client";
import {
  DEFAULT_BOUNDS,
  MAX_PATH_PARAM,
  TokenProvider,
  UNSAFE_KEYS,
  containsUnsafeKey,
  isBoundedJson,
  isSafePathValue,
  redact,
  redactValue,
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

/** Input accepted by a generated tool: path parameters, options and an optional JSON body. */
export type ToolInput = Record<string, unknown>;

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ToolInput>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure IoT Hub API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType<ToolInput> }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-iothub-2018-04-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Convert an arbitrary parsed value into a JSON-safe value (drops undefined). */
export function toJson(value: unknown): JsonValue {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => toJson(entry));
  }
  if (typeof value === "object") {
    const out: JsonObject = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (entry !== undefined && !UNSAFE_KEYS.has(key)) {
        out[key] = toJson(entry);
      }
    }
    return out;
  }
  return null;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: redact(text) }] };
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

/** `IotHubResource_ListBySubscription` -> `iot_hub_resource_list_by_subscription`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

/** One human-readable sentence derived from the operation id. */
function descriptionOf(spec: EndpointSpec): string {
  const words = spec.operationId.split("_").join(" ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} (${spec.method} ${spec.path}).`;
}

const apiVersion = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/, "Expected an Azure api-version date")
  .optional()
  .describe("Azure API version, defaults to 2018-04-01");
const ifMatch = z
  .string()
  .min(1)
  .max(MAX_PATH_PARAM)
  .refine((value) => !/[\r\n]/.test(value), "CRLF is not allowed")
  .optional()
  .describe("ETag of the resource for optimistic concurrency");

/**
 * JSON body validated on the raw value (no `record()` copy), so a hostile
 * `__proto__` key is still visible when the checks run and is refused.
 */
const body = z
  .unknown()
  .superRefine((value, ctx) => {
    if (value === undefined) {
      return;
    }
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Body must be a JSON object" });
      return;
    }
    if (containsUnsafeKey(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Body contains a prototype-polluting key" });
      return;
    }
    if (!isBoundedJson(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Body exceeds the allowed size, depth or keys" });
    }
  })
  .optional()
  .describe("JSON request body");

/** Build the strict Zod schema of one operation from its path template. */
function schemaFor(spec: EndpointSpec): z.ZodType<ToolInput> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(spec.path)) {
    shape[name] = z
      .string()
      .min(1)
      .max(MAX_PATH_PARAM)
      .refine(isSafePathValue, "Unsafe path parameter (traversal or control characters)")
      .describe(`Path parameter {${name}}`);
  }
  shape.apiVersion = apiVersion;
  shape.ifMatch = ifMatch;
  if (spec.method !== "GET" && spec.method !== "DELETE") {
    shape.body = body;
  }
  return z.object(shape).strict() as z.ZodType<ToolInput>;
}

function invoke(client: OrchidClient, spec: EndpointSpec, input: ToolInput): Promise<JsonValue | undefined> {
  const path: Record<string, string> = {};
  for (const name of pathParams(spec.path)) {
    path[name] = String(input[name]);
  }
  const version = input.apiVersion;
  const etag = input.ifMatch;
  return client.request<JsonValue | undefined>(spec.method, spec.path, {
    path,
    apiVersion: typeof version === "string" ? version : undefined,
    ifMatch: typeof etag === "string" ? etag : undefined,
    body: input.body,
  });
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec): McpTool => {
    const schema = schemaFor(spec);
    return {
      name: toolName(spec.operationId),
      description: descriptionOf(spec),
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema: schema,
      handler: async (input) => {
        if (containsUnsafeKey(input)) {
          return {
            content: [{ type: "text", text: `Invalid input for ${spec.operationId}: unsafe key` }],
            isError: true,
          };
        }
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return {
            content: [
              { type: "text", text: `Invalid input for ${spec.operationId} (${parsed.error.issues.length} issue(s))` },
            ],
            isError: true,
          };
        }
        try {
          return textResult(await invoke(client, spec, parsed.data));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool] as const));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = byName.get(name);
      if (tool === undefined) {
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export { DEFAULT_BOUNDS, TokenProvider, isBoundedJson, redact, redactValue, UNSAFE_KEYS };

export type { JsonObject, JsonValue };
