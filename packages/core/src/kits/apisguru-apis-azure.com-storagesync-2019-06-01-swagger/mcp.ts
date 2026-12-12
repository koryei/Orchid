/**
 * Semantic MCP server for the Storage Sync API.
 *
 * The tool catalogue is generated from the same operation table as the SDK, so
 * every OpenAPI operation is exposed exactly once with a strict Zod schema
 * whose path parameters are derived from the row's path template.
 */

import { z } from "zod";
import { ApiError, OrchidClient } from "./engine";
import { SDK_ENDPOINTS, pathParameterNames, type EndpointSpec } from "./routes";
import { assertSafeJson, redactSecret } from "./security";
import type { ClientOptions } from "./client";
import type { Json } from "./models";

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

const SERVER_NAME = "apisguru-apis-azure.com-storagesync-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Upper bound on any single MCP string input (ReDoS / memory guard). */
const MAX_INPUT_LENGTH = 512;

/** Upper bound on the `api-version` query value. */
const MAX_API_VERSION_LENGTH = 32;

/** Upper bound on serialized JSON bodies accepted by MCP tools. */
const MAX_BODY_BYTES = 32_768;

const apiVersionSchema = z
  .string()
  .min(1)
  .max(MAX_API_VERSION_LENGTH)
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/)
  .optional()
  .describe("The API version to use for this operation, e.g. 2019-06-01");

const bodySchema = z
  .record(z.string(), z.unknown())
  .optional()
  .describe("JSON request body forwarded to the operation");

/** Anchor-free, linear-time guard against traversal and control characters. */
const SAFE_PATH_VALUE = /^(?![^]*?(?:^|\/)\.\.?(?:\/|$))(?!.*[\u0000-\u001f\u007f\\])(?!.*:\/\/).*$/;

function pathParam(description: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(MAX_INPUT_LENGTH)
    .regex(SAFE_PATH_VALUE, "must not contain traversal, control characters or a URL scheme")
    .describe(description);
}

/** Path parameter descriptors keyed by placeholder name. */
const PATH_PARAMETERS: Readonly<Record<string, z.ZodString>> = {
  subscriptionId: pathParam("The ID of the target subscription, e.g. 52b8da2f-61e0-4a1f-8dde-336911f367fb"),
  resourceGroupName: pathParam("The name of the resource group (case insensitive)"),
  locationName: pathParam("The desired Azure region, e.g. westus"),
  storageSyncServiceName: pathParam("Name of the Storage Sync Service resource"),
  syncGroupName: pathParam("Name of the Sync Group resource"),
  cloudEndpointName: pathParam("Name of the Cloud Endpoint resource"),
  serverEndpointName: pathParam("Name of the Server Endpoint resource"),
  serverId: pathParam("GUID identifying the on-premises registered server"),
  workflowId: pathParam("Workflow identifier"),
  operationId: pathParam("Operation identifier inside the workflow"),
};

/** Strict Zod object schema for the inputs of one operation. */
function buildInputSchema(path: string, acceptsBody: boolean): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParameterNames(path)) {
    shape[name] = PATH_PARAMETERS[name] ?? pathParam(`Path parameter ${name}`);
  }
  shape.apiVersion = apiVersionSchema;
  if (acceptsBody) {
    shape.body = bodySchema;
  }
  return z.object(shape).strict();
}

/** camelCase operationId to snake_case tool name. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/__+/g, "_")
    .toLowerCase();
}

/** Operations that accept a JSON request body according to the spec. */
const BODY_OPERATIONS: ReadonlySet<string> = new Set<string>([
  "StorageSyncServices_CheckNameAvailability",
  "StorageSyncServices_Update",
  "StorageSyncServices_Create",
  "RegisteredServers_Create",
  "RegisteredServers_triggerRollover",
  "SyncGroups_Create",
  "CloudEndpoints_Create",
  "CloudEndpoints_PostBackup",
  "CloudEndpoints_PostRestore",
  "CloudEndpoints_PreBackup",
  "CloudEndpoints_PreRestore",
  "CloudEndpoints_TriggerChangeDetection",
  "ServerEndpoints_Update",
  "ServerEndpoints_Create",
  "ServerEndpoints_recallAction",
]);

/** Human readable summary of each operation. */
const DESCRIPTIONS: Readonly<Record<string, string>> = {
  Operations_List: "Lists all of the available Storage Sync Rest API operations.",
  StorageSyncServices_CheckNameAvailability: "Check the given namespace name availability.",
  StorageSyncServices_ListBySubscription: "Get a StorageSyncService list by subscription.",
  OperationStatus_Get: "Get the status of a workflow operation.",
  StorageSyncServices_ListByResourceGroup: "Get a StorageSyncService list by resource group name.",
  StorageSyncServices_Delete: "Delete a given StorageSyncService.",
  StorageSyncServices_Get: "Get a given StorageSyncService.",
  StorageSyncServices_Update: "Patch a given StorageSyncService.",
  StorageSyncServices_Create: "Create a new StorageSyncService.",
  RegisteredServers_ListByStorageSyncService: "Get a given registered server list.",
  RegisteredServers_Delete: "Delete the given registered server.",
  RegisteredServers_Get: "Get a given registered server.",
  RegisteredServers_Create: "Add a new registered server.",
  RegisteredServers_triggerRollover: "Triggers server certificate rollover.",
  SyncGroups_ListByStorageSyncService: "Get a SyncGroup list.",
  SyncGroups_Delete: "Delete a given SyncGroup.",
  SyncGroups_Get: "Get a given SyncGroup.",
  SyncGroups_Create: "Create a new SyncGroup.",
  CloudEndpoints_ListBySyncGroup: "Get a CloudEndpoint list.",
  CloudEndpoints_Delete: "Delete a given CloudEndpoint.",
  CloudEndpoints_Get: "Get a given CloudEndpoint.",
  CloudEndpoints_Create: "Create a new CloudEndpoint.",
  CloudEndpoints_PostBackup: "Post Backup a given CloudEndpoint.",
  CloudEndpoints_PostRestore: "Post Restore a given CloudEndpoint.",
  CloudEndpoints_PreBackup: "Pre Backup a given CloudEndpoint.",
  CloudEndpoints_PreRestore: "Pre Restore a given CloudEndpoint.",
  CloudEndpoints_restoreheartbeat: "Restore heartbeat for a given CloudEndpoint.",
  CloudEndpoints_TriggerChangeDetection: "Trigger detection of changes on the Azure file share of a CloudEndpoint.",
  ServerEndpoints_ListBySyncGroup: "Get a ServerEndpoint list.",
  ServerEndpoints_Delete: "Delete a given ServerEndpoint.",
  ServerEndpoints_Get: "Get a ServerEndpoint.",
  ServerEndpoints_Update: "Patch a given ServerEndpoint.",
  ServerEndpoints_Create: "Create a new ServerEndpoint.",
  ServerEndpoints_recallAction: "Recall files to a server endpoint.",
  Workflows_ListByStorageSyncService: "Get a Workflow list.",
  Workflows_Get: "Get a Workflow resource.",
  Workflows_Abort: "Abort the given workflow.",
};

function textResult(data: Json): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecret(raw, undefined).replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint: EndpointSpec): McpTool => {
    const schema = buildInputSchema(endpoint.path, BODY_OPERATIONS.has(endpoint.operationId));
    const description = `${DESCRIPTIONS[endpoint.operationId] ?? endpoint.operationId} (${endpoint.method} ${endpoint.path})`;
    return {
      name: toolName(endpoint.operationId),
      description,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const values = parsed.data as Record<string, Json>;
        const pathParams: Record<string, string> = {};
        for (const name of pathParameterNames(endpoint.path)) {
          const value = values[name];
          if (typeof value === "string") {
            pathParams[name] = value;
          }
        }
        const apiVersion = values.apiVersion;
        const body = values.body;
        try {
          assertSafeJson(body);
          if (body !== undefined && JSON.stringify(body).length > MAX_BODY_BYTES) {
            return { content: [{ type: "text", text: "Invalid input: body: payload too large" }], isError: true };
          }
          const result = await client.call(endpoint.operationId, pathParams, {
            body,
            query: typeof apiVersion === "string" ? { "api-version": apiVersion } : undefined,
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

export type { ClientOptions };
