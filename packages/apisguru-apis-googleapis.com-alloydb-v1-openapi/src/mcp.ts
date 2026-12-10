import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the AlloyDB API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-alloydb-v1-openapi";
const SERVER_VERSION = "1.0.0";

const nameField = z
  .string()
  .min(1)
  .describe("Resource name, e.g. projects/p/locations/us-central1/operations/op-1");
const parentField = z
  .string()
  .min(1)
  .describe("Parent resource name, e.g. projects/p/locations/us-central1");
const requestIdField = z
  .string()
  .optional()
  .describe("Optional UUID identifying the request so retries are idempotent");
const validateOnlyField = z
  .boolean()
  .optional()
  .describe("Optional. Validate the request without executing it");
const pageSizeField = z.number().int().optional().describe("Maximum number of results to return");
const pageTokenField = z.string().optional().describe("Page token from a previous response");
const filterField = z.string().optional().describe("Filter expression narrowing down the results");
const orderByField = z.string().optional().describe("Hint for how to order the results");
const bodyField = z.record(z.string(), z.unknown()).optional().describe("JSON request body");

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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

type Handler = (input: unknown) => Promise<McpToolResult>;

interface ToolSeed {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly handle: Handler;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const seeds: ToolSeed[] = [
    {
      name: "alloydb_operations_delete",
      description: "Deletes a long-running operation with DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "alloydb.projects.locations.operations.delete",
      schema: z.object({ name: nameField, requestId: requestIdField, validateOnly: validateOnlyField }).strict(),
      handle: (input) =>
        run(
          z.object({ name: nameField, requestId: requestIdField, validateOnly: validateOnlyField }).strict(),
          input,
          (p) => client.deleteOperation(p)
        ),
    },
    {
      name: "alloydb_operations_get",
      description: "Gets the latest state of a long-running operation with GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "alloydb.projects.locations.operations.get",
      schema: z.object({ name: nameField, view: z.string().optional().describe("View of the instance to return") }).strict(),
      handle: (input) =>
        run(
          z.object({ name: nameField, view: z.string().optional() }).strict(),
          input,
          (p) => client.getOperation(p)
        ),
    },
    {
      name: "alloydb_users_patch",
      description: "Updates the parameters of a single AlloyDB user with PATCH /v1/{name}.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "alloydb.projects.locations.clusters.users.patch",
      schema: z
        .object({
          name: nameField,
          allowMissing: z.boolean().optional().describe("Allow missing fields in the update mask"),
          requestId: requestIdField,
          updateMask: z.string().optional().describe("Field mask of the User fields to overwrite"),
          validateOnly: validateOnlyField,
          body: bodyField.describe("User resource to apply"),
        })
        .strict(),
      handle: (input) =>
        run(
          z
            .object({
              name: nameField,
              allowMissing: z.boolean().optional(),
              requestId: requestIdField,
              updateMask: z.string().optional(),
              validateOnly: validateOnlyField,
              body: bodyField,
            })
            .strict(),
          input,
          (p) => client.patchUser(p)
        ),
    },
    {
      name: "alloydb_locations_list",
      description: "Lists supported AlloyDB locations with GET /v1/{name}/locations.",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "alloydb.projects.locations.list",
      schema: z
        .object({ name: nameField, filter: filterField, pageSize: pageSizeField, pageToken: pageTokenField })
        .strict(),
      handle: (input) =>
        run(
          z
            .object({ name: nameField, filter: filterField, pageSize: pageSizeField, pageToken: pageTokenField })
            .strict(),
          input,
          (p) => client.listLocations(p)
        ),
    },
    {
      name: "alloydb_operations_list",
      description: "Lists operations that match a filter with GET /v1/{name}/operations.",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "alloydb.projects.locations.operations.list",
      schema: z
        .object({ name: nameField, filter: filterField, pageSize: pageSizeField, pageToken: pageTokenField })
        .strict(),
      handle: (input) =>
        run(
          z
            .object({ name: nameField, filter: filterField, pageSize: pageSizeField, pageToken: pageTokenField })
            .strict(),
          input,
          (p) => client.listOperations(p)
        ),
    },
    {
      name: "alloydb_operations_cancel",
      description: "Starts asynchronous cancellation of an operation with POST /v1/{name}:cancel.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "alloydb.projects.locations.operations.cancel",
      schema: z.object({ name: nameField, body: bodyField.describe("CancelOperationRequest payload") }).strict(),
      handle: (input) =>
        run(
          z.object({ name: nameField, body: bodyField }).strict(),
          input,
          (p) => client.cancelOperation(p)
        ),
    },
    {
      name: "alloydb_instances_failover",
      description: "Forces a failover for a highly available instance with POST /v1/{name}:failover.",
      method: "POST",
      path: "/v1/{name}:failover",
      operationId: "alloydb.projects.locations.clusters.instances.failover",
      schema: z.object({ name: nameField, body: bodyField.describe("FailoverInstanceRequest payload") }).strict(),
      handle: (input) =>
        run(
          z.object({ name: nameField, body: bodyField }).strict(),
          input,
          (p) => client.failoverInstance(p)
        ),
    },
    {
      name: "alloydb_instances_inject_fault",
      description: "Injects a fault in an instance with POST /v1/{name}:injectFault.",
      method: "POST",
      path: "/v1/{name}:injectFault",
      operationId: "alloydb.projects.locations.clusters.instances.injectFault",
      schema: z.object({ name: nameField, body: bodyField.describe("InjectFaultRequest payload") }).strict(),
      handle: (input) =>
        run(
          z.object({ name: nameField, body: bodyField }).strict(),
          input,
          (p) => client.injectFault(p)
        ),
    },
    {
      name: "alloydb_clusters_promote",
      description: "Promotes a SECONDARY cluster with POST /v1/{name}:promote.",
      method: "POST",
      path: "/v1/{name}:promote",
      operationId: "alloydb.projects.locations.clusters.promote",
      schema: z.object({ name: nameField, body: bodyField.describe("PromoteClusterRequest payload") }).strict(),
      handle: (input) =>
        run(
          z.object({ name: nameField, body: bodyField }).strict(),
          input,
          (p) => client.promoteCluster(p)
        ),
    },
    {
      name: "alloydb_instances_restart",
      description: "Restarts an instance in a cluster with POST /v1/{name}:restart.",
      method: "POST",
      path: "/v1/{name}:restart",
      operationId: "alloydb.projects.locations.clusters.instances.restart",
      schema: z.object({ name: nameField, body: bodyField.describe("RestartInstanceRequest payload") }).strict(),
      handle: (input) =>
        run(
          z.object({ name: nameField, body: bodyField }).strict(),
          input,
          (p) => client.restartInstance(p)
        ),
    },
    {
      name: "alloydb_backups_list",
      description: "Lists backups in a given project and location with GET /v1/{parent}/backups.",
      method: "GET",
      path: "/v1/{parent}/backups",
      operationId: "alloydb.projects.locations.backups.list",
      schema: z
        .object({
          parent: parentField,
          filter: filterField,
          orderBy: orderByField,
          pageSize: pageSizeField,
          pageToken: pageTokenField,
        })
        .strict(),
      handle: (input) =>
        run(
          z
            .object({
              parent: parentField,
              filter: filterField,
              orderBy: orderByField,
              pageSize: pageSizeField,
              pageToken: pageTokenField,
            })
            .strict(),
          input,
          (p) => client.listBackups(p)
        ),
    },
    {
      name: "alloydb_backups_create",
      description: "Creates a new backup in a given project and location with POST /v1/{parent}/backups.",
      method: "POST",
      path: "/v1/{parent}/backups",
      operationId: "alloydb.projects.locations.backups.create",
      schema: z
        .object({
          parent: parentField,
          backupId: z.string().optional().describe("ID of the requesting object"),
          requestId: requestIdField,
          validateOnly: validateOnlyField,
          body: bodyField.describe("Backup resource to create"),
        })
        .strict(),
      handle: (input) =>
        run(
          z
            .object({
              parent: parentField,
              backupId: z.string().optional(),
              requestId: requestIdField,
              validateOnly: validateOnlyField,
              body: bodyField,
            })
            .strict(),
          input,
          (p) => client.createBackup(p)
        ),
    },
    {
      name: "alloydb_clusters_list",
      description: "Lists clusters in a given project and location with GET /v1/{parent}/clusters.",
      method: "GET",
      path: "/v1/{parent}/clusters",
      operationId: "alloydb.projects.locations.clusters.list",
      schema: z
        .object({
          parent: parentField,
          filter: filterField,
          orderBy: orderByField,
          pageSize: pageSizeField,
          pageToken: pageTokenField,
        })
        .strict(),
      handle: (input) =>
        run(
          z
            .object({
              parent: parentField,
              filter: filterField,
              orderBy: orderByField,
              pageSize: pageSizeField,
              pageToken: pageTokenField,
            })
            .strict(),
          input,
          (p) => client.listClusters(p)
        ),
    },
    {
      name: "alloydb_clusters_create",
      description: "Creates a new cluster in a given project and location with POST /v1/{parent}/clusters.",
      method: "POST",
      path: "/v1/{parent}/clusters",
      operationId: "alloydb.projects.locations.clusters.create",
      schema: z
        .object({
          parent: parentField,
          clusterId: z.string().optional().describe("ID of the requesting object"),
          requestId: requestIdField,
          validateOnly: validateOnlyField,
          body: bodyField.describe("Cluster resource to create"),
        })
        .strict(),
      handle: (input) =>
        run(
          z
            .object({
              parent: parentField,
              clusterId: z.string().optional(),
              requestId: requestIdField,
              validateOnly: validateOnlyField,
              body: bodyField,
            })
            .strict(),
          input,
          (p) => client.createCluster(p)
        ),
    },
    {
      name: "alloydb_clusters_create_secondary",
      description: "Creates a SECONDARY cluster with POST /v1/{parent}/clusters:createsecondary.",
      method: "POST",
      path: "/v1/{parent}/clusters:createsecondary",
      operationId: "alloydb.projects.locations.clusters.createsecondary",
      schema: z
        .object({
          parent: parentField,
          clusterId: z.string().optional().describe("ID of the requesting object"),
          requestId: requestIdField,
          validateOnly: validateOnlyField,
          body: bodyField.describe("Cluster resource to create"),
        })
        .strict(),
      handle: (input) =>
        run(
          z
            .object({
              parent: parentField,
              clusterId: z.string().optional(),
              requestId: requestIdField,
              validateOnly: validateOnlyField,
              body: bodyField,
            })
            .strict(),
          input,
          (p) => client.createSecondaryCluster(p)
        ),
    },
    {
      name: "alloydb_clusters_restore",
      description: "Restores a cluster from a backup or point in time with POST /v1/{parent}/clusters:restore.",
      method: "POST",
      path: "/v1/{parent}/clusters:restore",
      operationId: "alloydb.projects.locations.clusters.restore",
      schema: z.object({ parent: parentField, body: bodyField.describe("RestoreClusterRequest payload") }).strict(),
      handle: (input) =>
        run(
          z.object({ parent: parentField, body: bodyField }).strict(),
          input,
          (p) => client.restoreCluster(p)
        ),
    },
    {
      name: "alloydb_instances_connection_info",
      description: "Gets instance metadata used for a connection with GET /v1/{parent}/connectionInfo.",
      method: "GET",
      path: "/v1/{parent}/connectionInfo",
      operationId: "alloydb.projects.locations.clusters.instances.getConnectionInfo",
      schema: z.object({ parent: parentField, requestId: requestIdField }).strict(),
      handle: (input) =>
        run(
          z.object({ parent: parentField, requestId: requestIdField }).strict(),
          input,
          (p) => client.getConnectionInfo(p)
        ),
    },
    {
      name: "alloydb_instances_list",
      description: "Lists instances in a given project and location with GET /v1/{parent}/instances.",
      method: "GET",
      path: "/v1/{parent}/instances",
      operationId: "alloydb.projects.locations.clusters.instances.list",
      schema: z
        .object({
          parent: parentField,
          filter: filterField,
          orderBy: orderByField,
          pageSize: pageSizeField,
          pageToken: pageTokenField,
        })
        .strict(),
      handle: (input) =>
        run(
          z
            .object({
              parent: parentField,
              filter: filterField,
              orderBy: orderByField,
              pageSize: pageSizeField,
              pageToken: pageTokenField,
            })
            .strict(),
          input,
          (p) => client.listInstances(p)
        ),
    },
    {
      name: "alloydb_instances_create",
      description: "Creates a new instance in a given project and location with POST /v1/{parent}/instances.",
      method: "POST",
      path: "/v1/{parent}/instances",
      operationId: "alloydb.projects.locations.clusters.instances.create",
      schema: z
        .object({
          parent: parentField,
          instanceId: z.string().optional().describe("ID of the requesting object"),
          requestId: requestIdField,
          validateOnly: validateOnlyField,
          body: bodyField.describe("Instance resource to create"),
        })
        .strict(),
      handle: (input) =>
        run(
          z
            .object({
              parent: parentField,
              instanceId: z.string().optional(),
              requestId: requestIdField,
              validateOnly: validateOnlyField,
              body: bodyField,
            })
            .strict(),
          input,
          (p) => client.createInstance(p)
        ),
    },
    {
      name: "alloydb_instances_create_secondary",
      description: "Creates a SECONDARY instance with POST /v1/{parent}/instances:createsecondary.",
      method: "POST",
      path: "/v1/{parent}/instances:createsecondary",
      operationId: "alloydb.projects.locations.clusters.instances.createsecondary",
      schema: z
        .object({
          parent: parentField,
          instanceId: z.string().optional().describe("ID of the requesting object"),
          requestId: requestIdField,
          validateOnly: validateOnlyField,
          body: bodyField.describe("Instance resource to create"),
        })
        .strict(),
      handle: (input) =>
        run(
          z
            .object({
              parent: parentField,
              instanceId: z.string().optional(),
              requestId: requestIdField,
              validateOnly: validateOnlyField,
              body: bodyField,
            })
            .strict(),
          input,
          (p) => client.createSecondaryInstance(p)
        ),
    },
    {
      name: "alloydb_supported_database_flags_list",
      description: "Lists supported database flags with GET /v1/{parent}/supportedDatabaseFlags.",
      method: "GET",
      path: "/v1/{parent}/supportedDatabaseFlags",
      operationId: "alloydb.projects.locations.supportedDatabaseFlags.list",
      schema: z.object({ parent: parentField, pageSize: pageSizeField, pageToken: pageTokenField }).strict(),
      handle: (input) =>
        run(
          z.object({ parent: parentField, pageSize: pageSizeField, pageToken: pageTokenField }).strict(),
          input,
          (p) => client.listSupportedDatabaseFlags(p)
        ),
    },
    {
      name: "alloydb_users_list",
      description: "Lists users in a given project, location and cluster with GET /v1/{parent}/users.",
      method: "GET",
      path: "/v1/{parent}/users",
      operationId: "alloydb.projects.locations.clusters.users.list",
      schema: z
        .object({
          parent: parentField,
          filter: filterField,
          orderBy: orderByField,
          pageSize: pageSizeField,
          pageToken: pageTokenField,
        })
        .strict(),
      handle: (input) =>
        run(
          z
            .object({
              parent: parentField,
              filter: filterField,
              orderBy: orderByField,
              pageSize: pageSizeField,
              pageToken: pageTokenField,
            })
            .strict(),
          input,
          (p) => client.listUsers(p)
        ),
    },
    {
      name: "alloydb_users_create",
      description: "Creates a new user in a given project, location and cluster with POST /v1/{parent}/users.",
      method: "POST",
      path: "/v1/{parent}/users",
      operationId: "alloydb.projects.locations.clusters.users.create",
      schema: z
        .object({
          parent: parentField,
          requestId: requestIdField,
          userId: z.string().optional().describe("ID of the requesting object"),
          validateOnly: validateOnlyField,
          body: bodyField.describe("User resource to create"),
        })
        .strict(),
      handle: (input) =>
        run(
          z
            .object({
              parent: parentField,
              requestId: requestIdField,
              userId: z.string().optional(),
              validateOnly: validateOnlyField,
              body: bodyField,
            })
            .strict(),
          input,
          (p) => client.createUser(p)
        ),
    },
    {
      name: "alloydb_clusters_generate_client_certificate",
      description:
        "Generates a client certificate signed by the cluster CA with POST /v1/{parent}:generateClientCertificate.",
      method: "POST",
      path: "/v1/{parent}:generateClientCertificate",
      operationId: "alloydb.projects.locations.clusters.generateClientCertificate",
      schema: z
        .object({
          parent: parentField,
          body: bodyField.describe("GenerateClientCertificateRequest payload"),
        })
        .strict(),
      handle: (input) =>
        run(
          z.object({ parent: parentField, body: bodyField }).strict(),
          input,
          (p) => client.generateClientCertificate(p)
        ),
    },
  ];

  return seeds.map((seed) => ({
    name: seed.name,
    description: seed.description,
    method: seed.method,
    path: seed.path,
    operationId: seed.operationId,
    inputSchema: seed.schema,
    handler: seed.handle,
  }));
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

export type { ClientOptions, JsonObject };
