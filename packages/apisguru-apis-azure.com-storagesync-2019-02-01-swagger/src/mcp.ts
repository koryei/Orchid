import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Storage Sync API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storagesync-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const MAX_SEGMENT_LENGTH = 512;
const MAX_STRING_LENGTH = 65_536;
const MAX_ARRAY_ITEMS = 1_000;
const MAX_JSON_DEPTH = 16;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const PARAM_DOC: Readonly<Record<string, string>> = {
  subscriptionId: "The ID of the target subscription",
  resourceGroupName: "The name of the resource group",
  storageSyncServiceName: "Name of Storage Sync Service resource",
  syncGroupName: "Name of Sync Group resource",
  cloudEndpointName: "Name of Cloud Endpoint object",
  serverEndpointName: "Name of Server Endpoint object",
  serverId: "GUID identifying the on-premises server",
  workflowId: "workflow Id",
  locationName: "The desired region for the name check",
};

/**
 * Bounded, regex-free path segment schema: linear scans only, so hostile
 * megabyte inputs cannot trigger ReDoS, and traversal payloads are rejected.
 */
function segmentSchema(name: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_SEGMENT_LENGTH)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), { message: "control characters are not allowed" })
    .refine((value) => !value.includes("..") && !value.includes("/") && !value.includes("\\"), {
      message: "path traversal sequences are not allowed",
    })
    .refine((value) => !/%2e|%2f|%5c|%00/i.test(value), { message: "encoded path traversal sequences are not allowed" })
    .describe(PARAM_DOC[name] ?? `Path parameter ${name}`);
}

function rejectForbiddenKeys(value: Record<string, unknown>, ctx: z.RefinementCtx): void {
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `prototype pollution key "${key}" is not allowed`, path: [key] });
    }
  }
}

/** Depth-bounded JSON schema: hostile nesting fails after MAX_JSON_DEPTH levels. */
function jsonValueSchema(depth: number): z.ZodTypeAny {
  const primitive = z.union([z.string().max(MAX_STRING_LENGTH), z.number().finite(), z.boolean(), z.null()]);
  if (depth <= 0) {
    return primitive;
  }
  return z.union([
    primitive,
    z.array(jsonValueSchema(depth - 1)).max(MAX_ARRAY_ITEMS),
    z.record(jsonValueSchema(depth - 1)).superRefine((value, ctx) => rejectForbiddenKeys(value, ctx)),
  ]);
}

const jsonBody = jsonValueSchema(MAX_JSON_DEPTH).optional().describe("JSON request body (depth and size bounded)");
const apiVersionField = z.string().min(1).max(64).optional().describe("Azure api-version, defaults to 2019-02-01");

/** Build the strict input schema of one tool from its path template. */
function toolSchema(path: string): z.ZodTypeAny {
  const shape: z.ZodRawShape = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "param";
    shape[name] = segmentSchema(name);
  }
  shape.apiVersion = apiVersionField;
  shape.body = jsonBody;
  return z.object(shape).strict();
}

/** `SyncGroups_ListByStorageSyncService` -> `sync_groups_list_by_storage_sync_service`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** `SyncGroups_Get` -> `SyncGroups Get`. */
function title(operationId: string): string {
  return operationId.replace(/_/g, " ");
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function redactSecrets(text: string): string {
  return text.replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]").replace(/eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g, "[REDACTED]");
}

function errorResult(error: unknown): McpToolResult {
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

function bindTool(client: OrchidClient, index: number): McpTool {
  const endpoint = SDK_ENDPOINTS[index];
  const method = endpoint?.method ?? "GET";
  const path = endpoint?.path ?? "/";
  const operationId = endpoint?.operationId ?? "Unknown";
  const schema = toolSchema(path);
  const pathArgs = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "param");
  return {
    name: toolName(operationId),
    description: `${title(operationId)} (${method} ${path}).`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      try {
        return textResult(
          await client.request(method, path, pathArgs.map((key) => String(values[key] ?? "")), {
            apiVersion: typeof values.apiVersion === "string" ? values.apiVersion : undefined,
            body: values.body,
          })
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue (100% of OpenAPI operations) for a client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((_endpoint, index) => bindTool(client, index));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      return tool ? tool.handler(input) : { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
