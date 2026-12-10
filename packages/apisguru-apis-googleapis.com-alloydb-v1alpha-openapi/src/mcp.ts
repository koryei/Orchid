import { z } from "zod";
import {
  AlloyDbClient,
  ApiError,
  type ClientOptions,
  type JsonValue,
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

/** Parsed input shared by every AlloyDB MCP tool. */
export interface ToolInput {
  readonly name?: string;
  readonly parent?: string;
  readonly body?: Record<string, JsonValue>;
  readonly query?: Record<string, string | number | boolean>;
}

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

/** Semantic MCP server exposing every operation of the AlloyDB API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType<ToolInput> }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Static definition of one MCP tool. */
interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ToolInput>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-alloydb-v1alpha-openapi";
const SERVER_VERSION = "v1alpha";

/** Google Cloud resource name, e.g. `projects/p/locations/l/clusters/c`. */
const resourceName: z.ZodString = z
  .string()
  .min(1)
  .max(1024)
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9._/-]*$/,
    "resource name must start with an alphanumeric character and contain only letters, digits, '.', '_', '-' or '/'"
  )
  .describe("Google Cloud resource name, e.g. projects/my-project/locations/us-central1");

/** Recursive JSON value accepted in request bodies. */
const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValue),
    z.record(jsonValue),
  ])
);

const jsonBody: z.ZodType<Record<string, JsonValue>> = z.record(jsonValue);

const querySchema: z.ZodType<Record<string, string | number | boolean>> = z.record(
  z.union([z.string(), z.number(), z.boolean()])
);

const queryField = { query: querySchema.optional() };

const nameOnlySchema = z.object({ name: resourceName, ...queryField }).strict();
const nameBodySchema = z.object({ name: resourceName, body: jsonBody.optional(), ...queryField }).strict();
const parentOnlySchema = z.object({ parent: resourceName, ...queryField }).strict();
const parentBodySchema = z
  .object({ parent: resourceName, body: jsonBody.optional(), ...queryField })
  .strict();

const TOOL_DEFS: readonly ToolDef[] = [
  {
    name: "delete_operation",
    description: "Deletes a long-running operation via DELETE /v1alpha/{name}.",
    method: "DELETE",
    path: "/v1alpha/{name}",
    operationId: "alloydb.projects.locations.operations.delete",
    inputSchema: nameOnlySchema,
  },
  {
    name: "get_operation",
    description: "Gets the latest state of a long-running operation via GET /v1alpha/{name}.",
    method: "GET",
    path: "/v1alpha/{name}",
    operationId: "alloydb.projects.locations.operations.get",
    inputSchema: nameOnlySchema,
  },
  {
    name: "update_user",
    description: "Updates the parameters of a single database user via PATCH /v1alpha/{name}.",
    method: "PATCH",
    path: "/v1alpha/{name}",
    operationId: "alloydb.projects.locations.clusters.users.patch",
    inputSchema: nameBodySchema,
  },
  {
    name: "list_locations",
    description: "Lists information about the supported locations for AlloyDB via GET /v1alpha/{name}/locations.",
    method: "GET",
    path: "/v1alpha/{name}/locations",
    operationId: "alloydb.projects.locations.list",
    inputSchema: nameOnlySchema,
  },
  {
    name: "list_operations",
    description: "Lists operations that match the specified filter via GET /v1alpha/{name}/operations.",
    method: "GET",
    path: "/v1alpha/{name}/operations",
    operationId: "alloydb.projects.locations.operations.list",
    inputSchema: nameOnlySchema,
  },
  {
    name: "cancel_operation",
    description: "Starts asynchronous cancellation of a long-running operation via POST /v1alpha/{name}:cancel.",
    method: "POST",
    path: "/v1alpha/{name}:cancel",
    operationId: "alloydb.projects.locations.operations.cancel",
    inputSchema: nameBodySchema,
  },
  {
    name: "failover_instance",
    description: "Forces a failover of a highly available instance via POST /v1alpha/{name}:failover.",
    method: "POST",
    path: "/v1alpha/{name}:failover",
    operationId: "alloydb.projects.locations.clusters.instances.failover",
    inputSchema: nameBodySchema,
  },
  {
    name: "inject_fault",
    description: "Injects a fault into an instance via POST /v1alpha/{name}:injectFault.",
    method: "POST",
    path: "/v1alpha/{name}:injectFault",
    operationId: "alloydb.projects.locations.clusters.instances.injectFault",
    inputSchema: nameBodySchema,
  },
  {
    name: "promote_cluster",
    description: "Promotes a secondary cluster to standalone via POST /v1alpha/{name}:promote.",
    method: "POST",
    path: "/v1alpha/{name}:promote",
    operationId: "alloydb.projects.locations.clusters.promote",
    inputSchema: nameBodySchema,
  },
  {
    name: "restart_instance",
    description: "Restarts an instance in a cluster via POST /v1alpha/{name}:restart.",
    method: "POST",
    path: "/v1alpha/{name}:restart",
    operationId: "alloydb.projects.locations.clusters.instances.restart",
    inputSchema: nameBodySchema,
  },
  {
    name: "list_backups",
    description: "Lists backups in a given project and location via GET /v1alpha/{parent}/backups.",
    method: "GET",
    path: "/v1alpha/{parent}/backups",
    operationId: "alloydb.projects.locations.backups.list",
    inputSchema: parentOnlySchema,
  },
  {
    name: "create_backup",
    description: "Creates a new backup in a given project and location via POST /v1alpha/{parent}/backups.",
    method: "POST",
    path: "/v1alpha/{parent}/backups",
    operationId: "alloydb.projects.locations.backups.create",
    inputSchema: parentBodySchema,
  },
  {
    name: "list_clusters",
    description: "Lists clusters in a given project and location via GET /v1alpha/{parent}/clusters.",
    method: "GET",
    path: "/v1alpha/{parent}/clusters",
    operationId: "alloydb.projects.locations.clusters.list",
    inputSchema: parentOnlySchema,
  },
  {
    name: "create_cluster",
    description: "Creates a new cluster in a given project and location via POST /v1alpha/{parent}/clusters.",
    method: "POST",
    path: "/v1alpha/{parent}/clusters",
    operationId: "alloydb.projects.locations.clusters.create",
    inputSchema: parentBodySchema,
  },
  {
    name: "create_secondary_cluster",
    description: "Creates a SECONDARY cluster from a primary cluster via POST /v1alpha/{parent}/clusters:createsecondary.",
    method: "POST",
    path: "/v1alpha/{parent}/clusters:createsecondary",
    operationId: "alloydb.projects.locations.clusters.createsecondary",
    inputSchema: parentBodySchema,
  },
  {
    name: "restore_cluster",
    description: "Creates a cluster restored from a backup or point in time via POST /v1alpha/{parent}/clusters:restore.",
    method: "POST",
    path: "/v1alpha/{parent}/clusters:restore",
    operationId: "alloydb.projects.locations.clusters.restore",
    inputSchema: parentBodySchema,
  },
  {
    name: "get_connection_info",
    description: "Gets instance metadata used for a connection via GET /v1alpha/{parent}/connectionInfo.",
    method: "GET",
    path: "/v1alpha/{parent}/connectionInfo",
    operationId: "alloydb.projects.locations.clusters.instances.getConnectionInfo",
    inputSchema: parentOnlySchema,
  },
  {
    name: "list_instances",
    description: "Lists instances in a given project and location via GET /v1alpha/{parent}/instances.",
    method: "GET",
    path: "/v1alpha/{parent}/instances",
    operationId: "alloydb.projects.locations.clusters.instances.list",
    inputSchema: parentOnlySchema,
  },
  {
    name: "create_instance",
    description: "Creates a new instance in a given project and location via POST /v1alpha/{parent}/instances.",
    method: "POST",
    path: "/v1alpha/{parent}/instances",
    operationId: "alloydb.projects.locations.clusters.instances.create",
    inputSchema: parentBodySchema,
  },
  {
    name: "create_secondary_instance",
    description: "Creates a new SECONDARY instance via POST /v1alpha/{parent}/instances:createsecondary.",
    method: "POST",
    path: "/v1alpha/{parent}/instances:createsecondary",
    operationId: "alloydb.projects.locations.clusters.instances.createsecondary",
    inputSchema: parentBodySchema,
  },
  {
    name: "list_supported_database_flags",
    description: "Lists supported database flags via GET /v1alpha/{parent}/supportedDatabaseFlags.",
    method: "GET",
    path: "/v1alpha/{parent}/supportedDatabaseFlags",
    operationId: "alloydb.projects.locations.supportedDatabaseFlags.list",
    inputSchema: parentOnlySchema,
  },
  {
    name: "list_users",
    description: "Lists users in a given project and location via GET /v1alpha/{parent}/users.",
    method: "GET",
    path: "/v1alpha/{parent}/users",
    operationId: "alloydb.projects.locations.clusters.users.list",
    inputSchema: parentOnlySchema,
  },
  {
    name: "create_user",
    description: "Creates a new user in a given project, location and cluster via POST /v1alpha/{parent}/users.",
    method: "POST",
    path: "/v1alpha/{parent}/users",
    operationId: "alloydb.projects.locations.clusters.users.create",
    inputSchema: parentBodySchema,
  },
  {
    name: "generate_client_certificate",
    description: "Generates a client certificate signed by the cluster CA via POST /v1alpha/{parent}:generateClientCertificate.",
    method: "POST",
    path: "/v1alpha/{parent}:generateClientCertificate",
    operationId: "alloydb.projects.locations.clusters.generateClientCertificate",
    inputSchema: parentBodySchema,
  },
];

function textResult(data: JsonValue): McpToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function validationResult(error: z.ZodError): McpToolResult {
  const text = error.issues
    .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
    .join("; ");
  return { content: [{ type: "text", text: `invalid input: ${text}` }], isError: true };
}

function createHandler(client: AlloyDbClient, def: ToolDef): (input: unknown) => Promise<McpToolResult> {
  return async (input) => {
    const parsed = def.inputSchema.safeParse(input);
    if (!parsed.success) {
      return validationResult(parsed.error);
    }
    const value = parsed.data;
    const pathParams: Record<string, PathValue> = {};
    if (value.name !== undefined) {
      pathParams["name"] = value.name;
    }
    if (value.parent !== undefined) {
      pathParams["parent"] = value.parent;
    }
    const query: Record<string, QueryValue> = { ...(value.query ?? {}) };
    try {
      const result = await client.call(def.method, def.path, {
        pathParams,
        body: value.body,
        query,
      });
      return textResult(result);
    } catch (error) {
      return errorResult(error);
    }
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AlloyDbClient): readonly McpTool[] {
  return TOOL_DEFS.map((def) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: createHandler(client, def),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AlloyDbClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AlloyDbClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AlloyDbClient());

export type { ClientOptions };
