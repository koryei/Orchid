import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions, type RequestBody } from "./client";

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

/** Semantic MCP server exposing every operation of the StorSimple management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storsimple1200series-storsimple-2016-10-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Query parameters declared by each operation of the OpenAPI document. */
const QUERY_PARAMS: Readonly<Record<string, readonly string[]>> = {
  Alerts_ListByManager: ["$filter"],
  Backups_ListByManager: ["$filter"],
  Backups_ListByDevice: ["forFailover", "$filter"],
  Devices_ListByManager: ["$expand"],
  Devices_Get: ["$expand"],
  Devices_ListFailoverTarget: ["$expand"],
  FileServers_ListMetrics: ["$filter"],
  FileShares_ListMetrics: ["$filter"],
  IscsiDisks_ListMetrics: ["$filter"],
  IscsiServers_ListMetrics: ["$filter"],
  Jobs_ListByDevice: ["$filter"],
  Jobs_ListByManager: ["$filter"],
  Devices_ListMetrics: ["$filter"],
  Managers_ListMetrics: ["$filter"],
};

/** Operations that accept a JSON request body. */
const BODY_OPERATIONS: ReadonlySet<string> = new Set([
  "Managers_Update",
  "Managers_CreateOrUpdate",
  "AccessControlRecords_CreateOrUpdate",
  "Managers_UploadRegistrationCertificate",
  "Alerts_Clear",
  "Devices_Patch",
  "Devices_CreateOrUpdateAlertSettings",
  "BackupScheduleGroups_CreateOrUpdate",
  "Backups_Clone",
  "ChapSettings_CreateOrUpdate",
  "Devices_Failover",
  "FileServers_CreateOrUpdate",
  "FileShares_CreateOrUpdate",
  "IscsiServers_CreateOrUpdate",
  "IscsiDisks_CreateOrUpdate",
  "Devices_CreateOrUpdateSecuritySettings",
  "Alerts_SendTestEmail",
  "Managers_UpdateExtendedInfo",
  "Managers_CreateExtendedInfo",
  "StorageAccountCredentials_CreateOrUpdate",
  "StorageDomains_CreateOrUpdate",
]);

/** Operation identifiers that address a device manager resource. */
const MANAGER_LEVEL_QUERY: Readonly<Record<string, string>> = {
  Managers_ListByResourceGroup: "resourceGroupName",
};

const pathParamSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9._()$@:+-]+$/)
  .describe("Resource path segment (no slashes or traversal sequences)");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-10-01)");

const bodySchema = z
  .record(z.unknown())
  .describe("JSON request body of the operation, as defined by the OpenAPI document");

const filterSchema = z.string().min(1).describe("OData filter expression");
const expandSchema = z.string().min(1).describe("OData $expand expression");
const forFailoverSchema = z
  .boolean()
  .describe("Set to true to retrieve backups usable for failover");

/** Build the strict input schema of one operation. */
function buildInputSchema(operationId: string, pathTemplate: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of pathTemplate.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) {
      shape[name] = pathParamSchema;
    }
  }
  for (const queryName of QUERY_PARAMS[operationId] ?? []) {
    if (queryName === "$filter") {
      shape.filter = filterSchema.optional();
    } else if (queryName === "$expand") {
      shape.expand = expandSchema.optional();
    } else if (queryName === "forFailover") {
      shape.forFailover = forFailoverSchema.optional();
    }
  }
  if (BODY_OPERATIONS.has(operationId)) {
    shape.body = bodySchema;
  }
  shape.apiVersion = apiVersionSchema;
  return z.object(shape).strict();
}

/** Convert an operationId such as `Devices_Get` into a tool name such as `devices_get`. */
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

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const inputSchema = buildInputSchema(endpoint.operationId, endpoint.path);
    return {
      name: toolName(endpoint.operationId),
      description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        let parsed: Record<string, unknown>;
        try {
          parsed = inputSchema.parse(input) as Record<string, unknown>;
        } catch (error) {
          return errorResult(error);
        }
        const pathValues: Record<string, string> = {};
        for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
          const name = match[1];
          if (!name) continue;
          const value = parsed[name];
          if (typeof value !== "string") {
            return errorResult(new Error(`Missing required path parameter: ${name}`));
          }
          pathValues[name] = value;
        }
        const query: Record<string, string | boolean> = {};
        if (typeof parsed.filter === "string") query.$filter = parsed.filter;
        if (typeof parsed.expand === "string") query.$expand = parsed.expand;
        if (typeof parsed.forFailover === "boolean") query.forFailover = parsed.forFailover;
        const body = parsed.body === undefined ? undefined : (parsed.body as RequestBody);
        const apiVersion = typeof parsed.apiVersion === "string" ? parsed.apiVersion : undefined;
        try {
          const result = await client.call(
            endpoint.method,
            endpoint.path,
            { path: pathValues, query },
            body,
            { apiVersion }
          );
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    } satisfies McpTool;
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
