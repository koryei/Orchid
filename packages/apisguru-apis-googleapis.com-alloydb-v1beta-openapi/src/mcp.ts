import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type CommonQuery } from "./client";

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

const SERVER_NAME = "apisguru-apis-googleapis.com-alloydb-v1beta-openapi";
const SERVER_VERSION = "0.0.1";

const nameField = z.string().min(1).describe("Fully-qualified resource name, e.g. projects/p/locations/l");
const parentField = z
  .string()
  .min(1)
  .describe("Parent resource name, e.g. projects/p/locations/l or projects/p/locations/l/clusters/c");
const requestIdField = z.string().min(1).optional().describe("Optional UUID request id for idempotent retries");
const validateOnlyField = z.boolean().optional().describe("Validate the request without executing it");
const pageSizeField = z.number().int().positive().optional().describe("Maximum number of results to return");
const pageTokenField = z.string().min(1).optional().describe("Token from a previous page of results");
const filterField = z.string().min(1).optional().describe("Filtering expression for the list results");
const orderByField = z.string().min(1).optional().describe("Ordering hint for the list results");
const viewField = z
  .enum(["INSTANCE_VIEW_UNSPECIFIED", "INSTANCE_VIEW_BASIC", "INSTANCE_VIEW_FULL"])
  .optional()
  .describe("The view of the instance to return");
const bodyField = z.record(z.string(), z.unknown()).describe("JSON request body");
const objectIdField = z.string().min(1).optional().describe("Required. ID of the requesting object");

const commonFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token overriding the client token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().min(1).optional().describe("Quota user for server-side applications"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const pagedFields = { pageSize: pageSizeField, pageToken: pageTokenField };
const filteredFields = { ...pagedFields, filter: filterField, orderBy: orderByField };

const nameOnlySchema = z.object({ name: nameField, ...commonFields }).strict();
const nameViewSchema = z.object({ name: nameField, view: viewField, ...commonFields }).strict();
const nameBodySchema = z.object({ name: nameField, body: bodyField, ...commonFields }).strict();
const deleteSchema = z
  .object({ name: nameField, requestId: requestIdField, validateOnly: validateOnlyField, ...commonFields })
  .strict();
const patchUserSchema = z
  .object({
    name: nameField,
    body: bodyField,
    allowMissing: z.boolean().optional().describe("Allow missing fields in the update mask"),
    requestId: requestIdField,
    updateMask: z.string().min(1).optional().describe("Field mask of the fields to overwrite"),
    validateOnly: validateOnlyField,
    ...commonFields,
  })
  .strict();
const namedListSchema = z.object({ name: nameField, filter: filterField, ...pagedFields, ...commonFields }).strict();
const parentListSchema = z.object({ parent: parentField, ...filteredFields, ...commonFields }).strict();
const parentPagedSchema = z.object({ parent: parentField, ...pagedFields, ...commonFields }).strict();
const connectionInfoSchema = z.object({ parent: parentField, requestId: requestIdField, ...commonFields }).strict();
const parentBodySchema = z.object({ parent: parentField, body: bodyField, ...commonFields }).strict();

const createBaseFields = {
  parent: parentField,
  body: bodyField,
  requestId: requestIdField,
  validateOnly: validateOnlyField,
  ...commonFields,
};

const createBackupSchema = z.object({ ...createBaseFields, backupId: objectIdField }).strict();
const createClusterSchema = z.object({ ...createBaseFields, clusterId: objectIdField }).strict();
const createInstanceSchema = z.object({ ...createBaseFields, instanceId: objectIdField }).strict();
const createUserSchema = z.object({ ...createBaseFields, userId: objectIdField }).strict();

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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(detail));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function pick<T extends string>(parsed: Record<string, unknown>, key: string, allowed?: readonly T[]): T | undefined {
  const value = parsed[key];
  if (typeof value !== "string") {
    return undefined;
  }
  if (allowed !== undefined && !allowed.includes(value as T)) {
    return undefined;
  }
  return value as T;
}

function pickBool(parsed: Record<string, unknown>, key: string): boolean | undefined {
  const value = parsed[key];
  return typeof value === "boolean" ? value : undefined;
}

/** Extract the common Google API query block from parsed tool input. */
function commonOf(parsed: Record<string, unknown>): CommonQuery {
  return {
    xgafv: pick(parsed, "xgafv", ["1", "2"] as const),
    accessToken: pick(parsed, "accessToken"),
    alt: pick(parsed, "alt", ["json", "media", "proto"] as const),
    callback: pick(parsed, "callback"),
    fields: pick(parsed, "fields"),
    key: pick(parsed, "key"),
    oauthToken: pick(parsed, "oauthToken"),
    prettyPrint: pickBool(parsed, "prettyPrint"),
    quotaUser: pick(parsed, "quotaUser"),
    uploadProtocol: pick(parsed, "uploadProtocol"),
    uploadType: pick(parsed, "uploadType"),
  };
}

function pagingOf(parsed: Record<string, unknown>): { pageSize?: number; pageToken?: string } {
  const size = parsed.pageSize;
  const token = parsed.pageToken;
  return {
    pageSize: typeof size === "number" ? size : undefined,
    pageToken: typeof token === "string" ? token : undefined,
  };
}

function filteringOf(parsed: Record<string, unknown>): {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
} {
  return {
    filter: pick(parsed, "filter"),
    orderBy: pick(parsed, "orderBy"),
    ...pagingOf(parsed),
  };
}

function tool<Schema extends z.ZodTypeAny>(
  meta: { name: string; description: string; method: string; path: string; operationId: string },
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    ...meta,
    inputSchema,
    handler: (input) => run(inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      {
        name: "operations_delete",
        description: "Deletes a long-running operation from DELETE /v1beta/{name}.",
        method: "DELETE",
        path: "/v1beta/{name}",
        operationId: "alloydb.projects.locations.operations.delete",
      },
      deleteSchema,
      async (parsed) =>
        client.projectsLocationsOperationsDelete(parsed.name, {
          requestId: parsed.requestId,
          validateOnly: parsed.validateOnly,
          ...commonOf(parsed),
        })
    ),
    tool(
      {
        name: "operations_get",
        description: "Gets the latest state of a long-running operation from GET /v1beta/{name}.",
        method: "GET",
        path: "/v1beta/{name}",
        operationId: "alloydb.projects.locations.operations.get",
      },
      nameViewSchema,
      async (parsed) => client.projectsLocationsOperationsGet(parsed.name, { view: parsed.view, ...commonOf(parsed) })
    ),
    tool(
      {
        name: "users_patch",
        description: "Updates the parameters of a single User via PATCH /v1beta/{name}.",
        method: "PATCH",
        path: "/v1beta/{name}",
        operationId: "alloydb.projects.locations.clusters.users.patch",
      },
      patchUserSchema,
      async (parsed) =>
        client.projectsLocationsClustersUsersPatch(parsed.name, parsed.body, {
          allowMissing: parsed.allowMissing,
          requestId: parsed.requestId,
          updateMask: parsed.updateMask,
          validateOnly: parsed.validateOnly,
          ...commonOf(parsed),
        })
    ),
    tool(
      {
        name: "locations_list",
        description:
          "Lists information about the supported locations for this service from GET /v1beta/{name}/locations.",
        method: "GET",
        path: "/v1beta/{name}/locations",
        operationId: "alloydb.projects.locations.list",
      },
      namedListSchema,
      async (parsed) =>
        client.projectsLocationsList(parsed.name, {
          filter: parsed.filter,
          ...pagingOf(parsed),
          ...commonOf(parsed),
        })
    ),
    tool(
      {
        name: "operations_list",
        description: "Lists operations that match the specified filter from GET /v1beta/{name}/operations.",
        method: "GET",
        path: "/v1beta/{name}/operations",
        operationId: "alloydb.projects.locations.operations.list",
      },
      namedListSchema,
      async (parsed) =>
        client.projectsLocationsOperationsList(parsed.name, {
          filter: parsed.filter,
          ...pagingOf(parsed),
          ...commonOf(parsed),
        })
    ),
    tool(
      {
        name: "operations_cancel",
        description: "Starts asynchronous cancellation of a long-running operation via POST /v1beta/{name}:cancel.",
        method: "POST",
        path: "/v1beta/{name}:cancel",
        operationId: "alloydb.projects.locations.operations.cancel",
      },
      nameOnlySchema,
      async (parsed) => client.projectsLocationsOperationsCancel(parsed.name, commonOf(parsed))
    ),
    tool(
      {
        name: "instances_failover",
        description: "Forces a failover for a highly available instance via POST /v1beta/{name}:failover.",
        method: "POST",
        path: "/v1beta/{name}:failover",
        operationId: "alloydb.projects.locations.clusters.instances.failover",
      },
      nameBodySchema,
      async (parsed) => client.projectsLocationsClustersInstancesFailover(parsed.name, parsed.body, commonOf(parsed))
    ),
    tool(
      {
        name: "instances_inject_fault",
        description: "Injects a fault in an instance via POST /v1beta/{name}:injectFault.",
        method: "POST",
        path: "/v1beta/{name}:injectFault",
        operationId: "alloydb.projects.locations.clusters.instances.injectFault",
      },
      nameBodySchema,
      async (parsed) =>
        client.projectsLocationsClustersInstancesInjectFault(parsed.name, parsed.body, commonOf(parsed))
    ),
    tool(
      {
        name: "clusters_promote",
        description: "Promotes a SECONDARY cluster into a standalone cluster via POST /v1beta/{name}:promote.",
        method: "POST",
        path: "/v1beta/{name}:promote",
        operationId: "alloydb.projects.locations.clusters.promote",
      },
      nameBodySchema,
      async (parsed) => client.projectsLocationsClustersPromote(parsed.name, parsed.body, commonOf(parsed))
    ),
    tool(
      {
        name: "instances_restart",
        description: "Restarts an Instance in a cluster via POST /v1beta/{name}:restart.",
        method: "POST",
        path: "/v1beta/{name}:restart",
        operationId: "alloydb.projects.locations.clusters.instances.restart",
      },
      nameBodySchema,
      async (parsed) => client.projectsLocationsClustersInstancesRestart(parsed.name, parsed.body, commonOf(parsed))
    ),
    tool(
      {
        name: "backups_list",
        description: "Lists Backups in a given project and location from GET /v1beta/{parent}/backups.",
        method: "GET",
        path: "/v1beta/{parent}/backups",
        operationId: "alloydb.projects.locations.backups.list",
      },
      parentListSchema,
      async (parsed) => client.projectsLocationsBackupsList(parsed.parent, { ...filteringOf(parsed), ...commonOf(parsed) })
    ),
    tool(
      {
        name: "backups_create",
        description: "Creates a new Backup in a given project and location via POST /v1beta/{parent}/backups.",
        method: "POST",
        path: "/v1beta/{parent}/backups",
        operationId: "alloydb.projects.locations.backups.create",
      },
      createBackupSchema,
      async (parsed) =>
        client.projectsLocationsBackupsCreate(parsed.parent, parsed.body, {
          backupId: parsed.backupId,
          requestId: parsed.requestId,
          validateOnly: parsed.validateOnly,
          ...commonOf(parsed),
        })
    ),
    tool(
      {
        name: "clusters_list",
        description: "Lists Clusters in a given project and location from GET /v1beta/{parent}/clusters.",
        method: "GET",
        path: "/v1beta/{parent}/clusters",
        operationId: "alloydb.projects.locations.clusters.list",
      },
      parentListSchema,
      async (parsed) => client.projectsLocationsClustersList(parsed.parent, { ...filteringOf(parsed), ...commonOf(parsed) })
    ),
    tool(
      {
        name: "clusters_create",
        description: "Creates a new Cluster in a given project and location via POST /v1beta/{parent}/clusters.",
        method: "POST",
        path: "/v1beta/{parent}/clusters",
        operationId: "alloydb.projects.locations.clusters.create",
      },
      createClusterSchema,
      async (parsed) =>
        client.projectsLocationsClustersCreate(parsed.parent, parsed.body, {
          clusterId: parsed.clusterId,
          requestId: parsed.requestId,
          validateOnly: parsed.validateOnly,
          ...commonOf(parsed),
        })
    ),
    tool(
      {
        name: "clusters_create_secondary",
        description:
          "Creates a SECONDARY cluster using the primary cluster as source via POST /v1beta/{parent}/clusters:createsecondary.",
        method: "POST",
        path: "/v1beta/{parent}/clusters:createsecondary",
        operationId: "alloydb.projects.locations.clusters.createsecondary",
      },
      createClusterSchema,
      async (parsed) =>
        client.projectsLocationsClustersCreatesecondary(parsed.parent, parsed.body, {
          clusterId: parsed.clusterId,
          requestId: parsed.requestId,
          validateOnly: parsed.validateOnly,
          ...commonOf(parsed),
        })
    ),
    tool(
      {
        name: "clusters_restore",
        description:
          "Creates a Cluster restored from a backup or point-in-time source via POST /v1beta/{parent}/clusters:restore.",
        method: "POST",
        path: "/v1beta/{parent}/clusters:restore",
        operationId: "alloydb.projects.locations.clusters.restore",
      },
      parentBodySchema,
      async (parsed) => client.projectsLocationsClustersRestore(parsed.parent, parsed.body, commonOf(parsed))
    ),
    tool(
      {
        name: "instances_get_connection_info",
        description: "Gets instance metadata used for a connection from GET /v1beta/{parent}/connectionInfo.",
        method: "GET",
        path: "/v1beta/{parent}/connectionInfo",
        operationId: "alloydb.projects.locations.clusters.instances.getConnectionInfo",
      },
      connectionInfoSchema,
      async (parsed) =>
        client.projectsLocationsClustersInstancesGetConnectionInfo(parsed.parent, {
          requestId: parsed.requestId,
          ...commonOf(parsed),
        })
    ),
    tool(
      {
        name: "instances_list",
        description: "Lists Instances in a given project and location from GET /v1beta/{parent}/instances.",
        method: "GET",
        path: "/v1beta/{parent}/instances",
        operationId: "alloydb.projects.locations.clusters.instances.list",
      },
      parentListSchema,
      async (parsed) =>
        client.projectsLocationsClustersInstancesList(parsed.parent, { ...filteringOf(parsed), ...commonOf(parsed) })
    ),
    tool(
      {
        name: "instances_create",
        description: "Creates a new Instance in a given project and location via POST /v1beta/{parent}/instances.",
        method: "POST",
        path: "/v1beta/{parent}/instances",
        operationId: "alloydb.projects.locations.clusters.instances.create",
      },
      createInstanceSchema,
      async (parsed) =>
        client.projectsLocationsClustersInstancesCreate(parsed.parent, parsed.body, {
          instanceId: parsed.instanceId,
          requestId: parsed.requestId,
          validateOnly: parsed.validateOnly,
          ...commonOf(parsed),
        })
    ),
    tool(
      {
        name: "instances_create_secondary",
        description:
          "Creates a new SECONDARY Instance in a given project and location via POST /v1beta/{parent}/instances:createsecondary.",
        method: "POST",
        path: "/v1beta/{parent}/instances:createsecondary",
        operationId: "alloydb.projects.locations.clusters.instances.createsecondary",
      },
      createInstanceSchema,
      async (parsed) =>
        client.projectsLocationsClustersInstancesCreatesecondary(parsed.parent, parsed.body, {
          instanceId: parsed.instanceId,
          requestId: parsed.requestId,
          validateOnly: parsed.validateOnly,
          ...commonOf(parsed),
        })
    ),
    tool(
      {
        name: "supported_database_flags_list",
        description:
          "Lists SupportedDatabaseFlags for a given project and location from GET /v1beta/{parent}/supportedDatabaseFlags.",
        method: "GET",
        path: "/v1beta/{parent}/supportedDatabaseFlags",
        operationId: "alloydb.projects.locations.supportedDatabaseFlags.list",
      },
      parentPagedSchema,
      async (parsed) =>
        client.projectsLocationsSupportedDatabaseFlagsList(parsed.parent, {
          ...pagingOf(parsed),
          ...commonOf(parsed),
        })
    ),
    tool(
      {
        name: "users_list",
        description: "Lists Users in a given project and location from GET /v1beta/{parent}/users.",
        method: "GET",
        path: "/v1beta/{parent}/users",
        operationId: "alloydb.projects.locations.clusters.users.list",
      },
      parentListSchema,
      async (parsed) =>
        client.projectsLocationsClustersUsersList(parsed.parent, { ...filteringOf(parsed), ...commonOf(parsed) })
    ),
    tool(
      {
        name: "users_create",
        description: "Creates a new User in a given project, location and cluster via POST /v1beta/{parent}/users.",
        method: "POST",
        path: "/v1beta/{parent}/users",
        operationId: "alloydb.projects.locations.clusters.users.create",
      },
      createUserSchema,
      async (parsed) =>
        client.projectsLocationsClustersUsersCreate(parsed.parent, parsed.body, {
          requestId: parsed.requestId,
          userId: parsed.userId,
          validateOnly: parsed.validateOnly,
          ...commonOf(parsed),
        })
    ),
    tool(
      {
        name: "clusters_generate_client_certificate",
        description:
          "Generates a client certificate signed by the Cluster CA via POST /v1beta/{parent}:generateClientCertificate.",
        method: "POST",
        path: "/v1beta/{parent}:generateClientCertificate",
        operationId: "alloydb.projects.locations.clusters.generateClientCertificate",
      },
      parentBodySchema,
      async (parsed) =>
        client.projectsLocationsClustersGenerateClientCertificate(parsed.parent, parsed.body, commonOf(parsed))
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
