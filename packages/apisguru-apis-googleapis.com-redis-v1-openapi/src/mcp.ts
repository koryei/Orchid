import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Cluster,
  type CommonQuery,
  type Instance,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the Memorystore for Redis API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-redis-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Query parameters shared by every Google API operation. */
const commonFields = {
  dollarXgafv: z.string().optional().describe('V1 error format ("1" or "2")'),
  accessToken: z.string().min(1).optional().describe("OAuth access token query parameter"),
  alt: z.string().optional().describe('Data format for the response ("json", "media" or "proto")'),
  callback: z.string().optional().describe("JSONP callback name"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Arbitrary quota identifier of at most 40 characters"),
  uploadProtocol: z.string().optional().describe('Upload protocol for media ("raw" or "multipart")'),
  uploadType: z.string().optional().describe('Legacy upload protocol for media ("media" or "multipart")'),
};

const nameField = z.string().min(1).describe("Resource name");
const parentField = z.string().min(1).describe("Parent resource name, e.g. projects/p/locations/l");
const pageFields = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of items to return"),
  pageToken: z.string().optional().describe("Page token from a previous response"),
};

const nameOnlySchema = z.object({ name: nameField, ...commonFields }).strict();
const listChildrenSchema = z.object({ parent: parentField, ...pageFields, ...commonFields }).strict();

const deleteOperationSchema = z
  .object({ name: nameField, requestId: z.string().optional().describe("Idempotent request UUID"), ...commonFields })
  .strict();

const patchInstanceSchema = z
  .object({
    name: nameField,
    updateMask: z.string().optional().describe("Mask of instance fields to update"),
    body: z.record(z.unknown()).describe("Instance fields to update, e.g. { displayName, labels }"),
    ...commonFields,
  })
  .strict();

const listLocationsSchema = z
  .object({
    name: nameField,
    filter: z.string().optional().describe('Filter such as "displayName=tokyo"'),
    ...pageFields,
    ...commonFields,
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: nameField,
    filter: z.string().optional().describe("Standard list filter"),
    ...pageFields,
    ...commonFields,
  })
  .strict();

const createInstanceSchema = z
  .object({
    parent: parentField,
    instanceId: z.string().optional().describe("Logical name of the Redis instance"),
    body: z.record(z.unknown()).describe("Instance to create, e.g. { displayName, memorySizeGb, tier }"),
    ...commonFields,
  })
  .strict();

const createClusterSchema = z
  .object({
    parent: parentField,
    clusterId: z.string().optional().describe("Logical name of the Redis cluster"),
    requestId: z.string().optional().describe("Idempotent request UUID"),
    body: z.record(z.unknown()).describe("Cluster to create, e.g. { shardCount, replicaCount, pscConfigs }"),
    ...commonFields,
  })
  .strict();

/** Schema shared by every `POST /v1/{name}:verb` operation carrying a body. */
function bodyActionSchema(bodyDescription: string) {
  return z
    .object({ name: nameField, body: z.record(z.unknown()).describe(bodyDescription), ...commonFields })
    .strict();
}

type BodyActionParsed = z.infer<ReturnType<typeof bodyActionSchema>>;

const exportSchema = bodyActionSchema("Export request, e.g. { outputConfig: { gcsDestination: { uri } } }");
const failoverSchema = bodyActionSchema("Failover request, e.g. { dataProtectionMode: 'LIMITED_DATA_LOSS' }");
const importSchema = bodyActionSchema("Import request, e.g. { inputConfig: { gcsSource: { uri } } }");
const rescheduleSchema = bodyActionSchema("Reschedule request, e.g. { rescheduleType: 'IMMEDIATE' }");
const upgradeSchema = bodyActionSchema("Upgrade request, e.g. { redisVersion: 'REDIS_7_0' }");

/** Extract the shared Google query parameters from a parsed tool input. */
function commonArgs(input: CommonQuery): CommonQuery {
  return {
    dollarXgafv: input.dollarXgafv,
    accessToken: input.accessToken,
    alt: input.alt,
    callback: input.callback,
    fields: input.fields,
    key: input.key,
    oauthToken: input.oauthToken,
    prettyPrint: input.prettyPrint,
    quotaUser: input.quotaUser,
    uploadProtocol: input.uploadProtocol,
    uploadType: input.uploadType,
  };
}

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

function toJsonObject(value: Record<string, unknown>): JsonObject {
  return value;
}

function toInstance(value: Record<string, unknown>): Instance {
  return value;
}

function toCluster(value: Record<string, unknown>): Cluster {
  return value;
}

/** Definition of one body-carrying operation bound to a client call. */
interface BodyAction {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: ReturnType<typeof bodyActionSchema>;
  readonly invoke: (client: OrchidClient, input: BodyActionParsed) => Promise<unknown>;
}

const BODY_ACTIONS: readonly BodyAction[] = [
  {
    name: "export_instance",
    description: "Export Redis instance data into an RDB file in Cloud Storage (POST /v1/{name}:export).",
    path: "/v1/{name}:export",
    operationId: "redis.projects.locations.instances.export",
    schema: exportSchema,
    invoke: (client, input) =>
      client.exportInstance({ name: input.name, body: toJsonObject(input.body), ...commonArgs(input) }),
  },
  {
    name: "failover_instance",
    description: "Fail over the primary node to a replica node (POST /v1/{name}:failover).",
    path: "/v1/{name}:failover",
    operationId: "redis.projects.locations.instances.failover",
    schema: failoverSchema,
    invoke: (client, input) =>
      client.failoverInstance({ name: input.name, body: toJsonObject(input.body), ...commonArgs(input) }),
  },
  {
    name: "import_instance",
    description: "Import an RDB snapshot from Cloud Storage into an instance (POST /v1/{name}:import).",
    path: "/v1/{name}:import",
    operationId: "redis.projects.locations.instances.import",
    schema: importSchema,
    invoke: (client, input) =>
      client.importInstance({ name: input.name, body: toJsonObject(input.body), ...commonArgs(input) }),
  },
  {
    name: "reschedule_maintenance",
    description: "Reschedule maintenance for an instance (POST /v1/{name}:rescheduleMaintenance).",
    path: "/v1/{name}:rescheduleMaintenance",
    operationId: "redis.projects.locations.instances.rescheduleMaintenance",
    schema: rescheduleSchema,
    invoke: (client, input) =>
      client.rescheduleMaintenance({ name: input.name, body: toJsonObject(input.body), ...commonArgs(input) }),
  },
  {
    name: "upgrade_instance",
    description: "Upgrade a Redis instance to a newer Redis version (POST /v1/{name}:upgrade).",
    path: "/v1/{name}:upgrade",
    operationId: "redis.projects.locations.instances.upgrade",
    schema: upgradeSchema,
    invoke: (client, input) =>
      client.upgradeInstance({ name: input.name, body: toJsonObject(input.body), ...commonArgs(input) }),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const bodyTools: McpTool[] = BODY_ACTIONS.map((action) => ({
    name: action.name,
    description: action.description,
    method: "POST",
    path: action.path,
    operationId: action.operationId,
    inputSchema: action.schema,
    handler: (input: unknown) => run(action.schema, input, async (parsed) => action.invoke(client, parsed)),
  }));

  const coreTools: McpTool[] = [
    {
      name: "delete_operation",
      description: "Delete a long-running operation (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "redis.projects.locations.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) => run(deleteOperationSchema, input, async (parsed) => client.deleteOperation(parsed)),
    },
    {
      name: "get_operation",
      description: "Get the latest state of a long-running operation (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "redis.projects.locations.operations.get",
      inputSchema: nameOnlySchema,
      handler: (input) => run(nameOnlySchema, input, async (parsed) => client.getOperation(parsed)),
    },
    {
      name: "patch_instance",
      description: "Update the metadata and configuration of a Redis instance (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "redis.projects.locations.instances.patch",
      inputSchema: patchInstanceSchema,
      handler: (input) =>
        run(patchInstanceSchema, input, async (parsed) =>
          client.patchInstance({ ...parsed, body: toInstance(parsed.body) })
        ),
    },
    {
      name: "get_auth_string",
      description: "Get the AUTH string of a Redis instance (GET /v1/{name}/authString).",
      method: "GET",
      path: "/v1/{name}/authString",
      operationId: "redis.projects.locations.instances.getAuthString",
      inputSchema: nameOnlySchema,
      handler: (input) => run(nameOnlySchema, input, async (parsed) => client.getAuthString(parsed)),
    },
    {
      name: "list_locations",
      description: "List information about supported locations (GET /v1/{name}/locations).",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "redis.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) => run(listLocationsSchema, input, async (parsed) => client.listLocations(parsed)),
    },
    {
      name: "list_operations",
      description: "List operations matching a filter (GET /v1/{name}/operations).",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "redis.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) => run(listOperationsSchema, input, async (parsed) => client.listOperations(parsed)),
    },
    {
      name: "cancel_operation",
      description: "Start asynchronous cancellation of a long-running operation (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "redis.projects.locations.operations.cancel",
      inputSchema: nameOnlySchema,
      handler: (input) => run(nameOnlySchema, input, async (parsed) => client.cancelOperation(parsed)),
    },
    {
      name: "list_clusters",
      description: "List Redis clusters owned by a project (GET /v1/{parent}/clusters).",
      method: "GET",
      path: "/v1/{parent}/clusters",
      operationId: "redis.projects.locations.clusters.list",
      inputSchema: listChildrenSchema,
      handler: (input) => run(listChildrenSchema, input, async (parsed) => client.listClusters(parsed)),
    },
    {
      name: "create_cluster",
      description: "Create a Redis cluster (POST /v1/{parent}/clusters).",
      method: "POST",
      path: "/v1/{parent}/clusters",
      operationId: "redis.projects.locations.clusters.create",
      inputSchema: createClusterSchema,
      handler: (input) =>
        run(createClusterSchema, input, async (parsed) =>
          client.createCluster({ ...parsed, body: toCluster(parsed.body) })
        ),
    },
    {
      name: "list_instances",
      description: "List Redis instances owned by a project (GET /v1/{parent}/instances).",
      method: "GET",
      path: "/v1/{parent}/instances",
      operationId: "redis.projects.locations.instances.list",
      inputSchema: listChildrenSchema,
      handler: (input) => run(listChildrenSchema, input, async (parsed) => client.listInstances(parsed)),
    },
    {
      name: "create_instance",
      description: "Create a Redis instance (POST /v1/{parent}/instances).",
      method: "POST",
      path: "/v1/{parent}/instances",
      operationId: "redis.projects.locations.instances.create",
      inputSchema: createInstanceSchema,
      handler: (input) =>
        run(createInstanceSchema, input, async (parsed) =>
          client.createInstance({ ...parsed, body: toInstance(parsed.body) })
        ),
    },
  ];

  return [...coreTools, ...bodyTools];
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
