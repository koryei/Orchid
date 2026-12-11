import { z } from "zod";
import { ApiError, EventHubClient, SDK_ENDPOINTS, assertSafePayload, type EndpointSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the Event Hub management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventhub-eventhub-preview-2018-01-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_INPUT_BYTES = 262_144;
const MAX_INPUT_DEPTH = 16;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Short allow-listed token pattern: linear time, no ReDoS ambiguity. */
const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

const PARAM_BOUNDS: Readonly<Record<string, readonly [number, number, string]>> = {
  subscriptionId: [1, 64, "Subscription credentials that uniquely identify a Microsoft Azure subscription."],
  resourceGroupName: [1, 90, "Name of the resource group within the Azure subscription."],
  namespaceName: [6, 50, "The Event Hubs Namespace name."],
  clusterName: [6, 50, "The name of the Event Hubs Cluster."],
  ipFilterRuleName: [1, 50, "The IP Filter Rule name."],
  virtualNetworkRuleName: [1, 50, "The Virtual Network Rule name."],
};

/**
 * Guard a Zod string field with a length cap, a path-safe allow-list and a
 * linear-time pattern so hostile payloads cannot traverse, inject or blow up.
 */
function safeName(min: number, max: number, description: string): z.ZodType<string, z.ZodTypeDef, string> {
  return z
    .string()
    .min(min)
    .max(max)
    .regex(NAME_PATTERN, "must be a path-safe name (letters, digits, dot, dash, underscore)")
    .refine((value) => !CONTROL_CHARS.test(value), "control characters are not allowed")
    .refine((value) => !value.includes(".."), "path traversal segments are not allowed")
    .describe(description);
}

const paramSchemas: Record<string, z.ZodType<string, z.ZodTypeDef, string>> = {};
for (const [name, [min, max, description]] of Object.entries(PARAM_BOUNDS)) {
  paramSchemas[name] = safeName(min, max, description);
}

function paramNames(path: string): string[] {
  return [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
}

/** Request-body schema: a bounded JSON object for PUT/PATCH operations. */
const bodySchema = z.record(z.unknown()).describe("Request body sent to the Azure Event Hub management API.");

/**
 * Enforce the request-size, nesting-depth and prototype-pollution limits on a
 * raw MCP tool input before any schema work happens.
 */
export function assertSafeMcpInput(input: unknown): void {
  let serialized: string;
  try {
    serialized = JSON.stringify(input) ?? "";
  } catch {
    throw new Error("Input is not JSON-serializable");
  }
  if (serialized.length > MAX_INPUT_BYTES) {
    throw new Error("Input exceeds the maximum payload size");
  }
  const seen: unknown[] = [];
  const walk = (value: unknown, depth: number): void => {
    if (depth > MAX_INPUT_DEPTH) {
      throw new Error("Input nesting exceeds the maximum depth");
    }
    if (value === null || typeof value !== "object") {
      return;
    }
    if (seen.includes(value)) {
      throw new Error("Cyclic input rejected");
    }
    seen.push(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item, depth + 1);
      }
    } else {
      for (const key of Object.keys(value)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Prototype pollution key rejected: ${key}`);
        }
        walk((value as Record<string, unknown>)[key], depth + 1);
      }
    }
    seen.pop();
  };
  walk(input, 0);
}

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

/** `Namespaces_CreateOrUpdateIpFilterRule` -> `namespaces_create_or_update_ip_filter_rule`. */
export function toolName(operationId: string): string {
  return operationId
    .split("_")
    .flatMap((part) => part.match(/[A-Z]+(?![a-z])|[A-Z][a-z]+/g) ?? [part])
    .map((word) => word.toLowerCase())
    .join("_");
}

function describe(endpoint: EndpointSpec): string {
  return `${endpoint.method} ${endpoint.path} (${endpoint.operationId}) of the Azure Event Hubs management API.`;
}

/** Build one semantic MCP tool from a route row, schema generated from its path. */
function buildTool(client: EventHubClient, endpoint: EndpointSpec): McpTool {
  const params = paramNames(endpoint.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of params) {
    shape[name] = paramSchemas[name] ?? safeName(1, 256, `Path parameter ${name}.`);
  }
  const hasBody = endpoint.method === "PUT" || endpoint.method === "PATCH";
  if (hasBody) {
    shape.body = bodySchema;
  }
  const schema = z.object(shape).strict();
  return {
    name: toolName(endpoint.operationId),
    description: describe(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      try {
        assertSafeMcpInput(input);
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const data = parsed.data as Record<string, unknown>;
        assertSafePayload(data);
        const values = params.map((name) => String(data[name]));
        const result = await client.call<unknown>(
          endpoint.operationId,
          values,
          hasBody ? data.body : undefined
        );
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: EventHubClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: EventHubClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new EventHubClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new EventHubClient());
