import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Cluster,
  type Empty,
  type ExportInstanceRequest,
  type FailoverInstanceRequest,
  type ImportInstanceRequest,
  type Instance,
  type InstanceAuthString,
  type ListClustersResponse,
  type ListInstancesResponse,
  type ListLocationsResponse,
  type ListOperationsResponse,
  type Operation,
  type RescheduleMaintenanceRequest,
  type UpgradeInstanceRequest,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-redis-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const googleQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().max(40).optional().describe("Quota identifier of at most 40 characters"),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const nameSchema = z
  .string()
  .min(1)
  .describe("Resource name, e.g. projects/p/locations/us-central1/instances/i or projects/p/locations/l/operations/op");

const operationNameSchema = z
  .object({
    name: nameSchema,
    requestId: z.string().min(1).optional().describe("Idempotent request UUID"),
    ...googleQuery,
  })
  .strict();

const readOperationSchema = z.object({ name: nameSchema, ...googleQuery }).strict();

const instanceNameSchema = z.object({ name: nameSchema, ...googleQuery }).strict();

const timeOfDaySchema = z
  .object({
    hours: z.number().int().min(0).max(24).optional(),
    minutes: z.number().int().min(0).max(59).optional(),
    seconds: z.number().int().min(0).max(60).optional(),
    nanos: z.number().int().min(0).optional(),
  })
  .strict();

const maintenancePolicySchema = z
  .object({
    description: z.string().max(512).optional(),
    weeklyMaintenanceWindow: z
      .array(
        z
          .object({
            day: z
              .enum(["DAY_OF_WEEK_UNSPECIFIED", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"])
              .optional(),
            startTime: timeOfDaySchema.optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const persistenceConfigSchema = z
  .object({
    persistenceMode: z.enum(["PERSISTENCE_MODE_UNSPECIFIED", "DISABLED", "RDB"]).optional(),
    rdbSnapshotPeriod: z
      .enum(["SNAPSHOT_PERIOD_UNSPECIFIED", "ONE_HOUR", "SIX_HOURS", "TWELVE_HOURS", "TWENTY_FOUR_HOURS"])
      .optional(),
    rdbSnapshotStartTime: z.string().min(1).optional(),
  })
  .strict();

const instanceSchema = z
  .object({
    name: z.string().min(1).optional(),
    displayName: z.string().optional(),
    labels: z.record(z.string()).optional(),
    locationId: z.string().optional(),
    alternativeLocationId: z.string().optional(),
    redisVersion: z.string().optional(),
    reservedIpRange: z.string().optional(),
    secondaryIpRange: z.string().optional(),
    authorizedNetwork: z.string().optional(),
    connectMode: z.enum(["CONNECT_MODE_UNSPECIFIED", "DIRECT_PEERING", "PRIVATE_SERVICE_ACCESS"]).optional(),
    tier: z.enum(["TIER_UNSPECIFIED", "BASIC", "STANDARD_HA"]).optional(),
    memorySizeGb: z.number().int().optional(),
    redisConfigs: z.record(z.string()).optional(),
    replicaCount: z.number().int().optional(),
    readReplicasMode: z
      .enum(["READ_REPLICAS_MODE_UNSPECIFIED", "READ_REPLICAS_DISABLED", "READ_REPLICAS_ENABLED"])
      .optional(),
    persistenceConfig: persistenceConfigSchema.optional(),
    maintenancePolicy: maintenancePolicySchema.optional(),
    maintenanceVersion: z.string().optional(),
    authEnabled: z.boolean().optional(),
    transitEncryptionMode: z
      .enum(["TRANSIT_ENCRYPTION_MODE_UNSPECIFIED", "SERVER_AUTHENTICATION", "DISABLED"])
      .optional(),
    customerManagedKey: z.string().optional(),
  })
  .strict();

const pscConfigSchema = z.object({
  network: z.string().min(1).describe("projects/{network_project}/global/networks/{network_id}"),
});

const clusterSchema = z
  .object({
    name: z.string().min(1).optional(),
    shardCount: z.number().int().optional(),
    replicaCount: z.number().int().optional(),
    authorizationMode: z.enum(["AUTH_MODE_UNSPECIFIED", "AUTH_MODE_IAM_AUTH", "AUTH_MODE_DISABLED"]).optional(),
    transitEncryptionMode: z
      .enum([
        "TRANSIT_ENCRYPTION_MODE_UNSPECIFIED",
        "TRANSIT_ENCRYPTION_MODE_DISABLED",
        "TRANSIT_ENCRYPTION_MODE_SERVER_AUTHENTICATION",
      ])
      .optional(),
    pscConfigs: z.array(pscConfigSchema).optional(),
  })
  .strict();

const listSchema = z
  .object({
    filter: z.string().optional().describe("AIP-160 filter expression"),
    pageSize: z.number().int().positive().optional().describe("Maximum results per page"),
    pageToken: z.string().min(1).optional().describe("Page token from a previous response"),
    ...googleQuery,
  })
  .strict();

const patchSchema = z
  .object({
    name: nameSchema,
    updateMask: z.string().optional().describe("Required. Mask of fields to update"),
    instance: instanceSchema.describe("Instance fields to write"),
    ...googleQuery,
  })
  .strict();

const exportSchema = z
  .object({
    name: nameSchema,
    uri: z.string().min(1).describe("Cloud Storage destination URI (gs://bucket/object)"),
    ...googleQuery,
  })
  .strict();

const importSchema = z
  .object({
    name: nameSchema,
    uri: z.string().min(1).describe("Cloud Storage source URI (gs://bucket/object)"),
    ...googleQuery,
  })
  .strict();

const failoverSchema = z
  .object({
    name: nameSchema,
    dataProtectionMode: z
      .enum(["DATA_PROTECTION_MODE_UNSPECIFIED", "LIMITED_DATA_LOSS", "FORCE_DATA_LOSS"])
      .optional(),
    ...googleQuery,
  })
  .strict();

const rescheduleSchema = z
  .object({
    name: nameSchema,
    rescheduleType: z.enum(["RESCHEDULE_TYPE_UNSPECIFIED", "IMMEDIATE", "NEXT_AVAILABLE_WINDOW", "SPECIFIC_TIME"]),
    scheduleTime: z.string().min(1).optional().describe("RFC 3339 timestamp, required for SPECIFIC_TIME"),
    ...googleQuery,
  })
  .strict();

const upgradeSchema = z
  .object({
    name: nameSchema,
    redisVersion: z.string().min(1).describe("Target Redis version, e.g. REDIS_7_0"),
    ...googleQuery,
  })
  .strict();

const createClusterSchema = z
  .object({
    parent: z.string().min(1).describe("projects/{project}/locations/{location}"),
    clusterId: z.string().min(1).optional().describe("Logical name of the Redis cluster"),
    requestId: z.string().min(1).optional().describe("Idempotent request UUID"),
    cluster: clusterSchema.describe("Cluster definition"),
    ...googleQuery,
  })
  .strict();

const createInstanceSchema = z
  .object({
    parent: z.string().min(1).describe("projects/{project}/locations/{location}"),
    instanceId: z.string().min(1).optional().describe("Logical name of the Redis instance"),
    instance: instanceSchema.describe("Instance definition"),
    ...googleQuery,
  })
  .strict();

const parentListSchema = z
  .object({
    parent: z.string().min(1).describe("projects/{project}/locations/{location}"),
    ...listSchema.shape,
  })
  .strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_operation",
      description: "Deletes a long-running operation (DELETE /v1beta1/{name}).",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "redis.projects.locations.operations.delete",
      inputSchema: operationNameSchema,
      handler: (input) =>
        run(operationNameSchema, input, async (parsed): Promise<Empty> => {
          const { name, requestId, ...query } = parsed;
          return client.deleteOperation(name, { ...query, requestId });
        }),
    },
    {
      name: "get_operation",
      description: "Gets the latest state of a long-running operation (GET /v1beta1/{name}).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "redis.projects.locations.operations.get",
      inputSchema: readOperationSchema,
      handler: (input) =>
        run(readOperationSchema, input, async (parsed): Promise<Operation> => {
          const { name, ...query } = parsed;
          return client.getOperation(name, query);
        }),
    },
    {
      name: "patch_instance",
      description: "Updates the metadata and configuration of a Redis instance (PATCH /v1beta1/{name}).",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "redis.projects.locations.instances.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<Operation> => {
          const { name, updateMask, instance, ...query } = parsed;
          return client.patchInstance(name, instance as Instance, { ...query, updateMask });
        }),
    },
    {
      name: "get_instance_auth_string",
      description:
        "Gets the AUTH string for a Redis instance (GET /v1beta1/{name}/authString). Empty when AUTH is disabled.",
      method: "GET",
      path: "/v1beta1/{name}/authString",
      operationId: "redis.projects.locations.instances.getAuthString",
      inputSchema: instanceNameSchema,
      handler: (input) =>
        run(instanceNameSchema, input, async (parsed): Promise<InstanceAuthString> => {
          const { name, ...query } = parsed;
          return client.getInstanceAuthString(name, query);
        }),
    },
    {
      name: "list_locations",
      description: "Lists information about the supported locations for this service (GET /v1beta1/{name}/locations).",
      method: "GET",
      path: "/v1beta1/{name}/locations",
      operationId: "redis.projects.locations.list",
      inputSchema: z.object({ name: nameSchema, ...listSchema.shape }).strict(),
      handler: (input) =>
        run(
          z.object({ name: nameSchema, ...listSchema.shape }).strict(),
          input,
          async (parsed): Promise<ListLocationsResponse> => {
            const { name, ...query } = parsed;
            return client.listLocations(name, query);
          }
        ),
    },
    {
      name: "list_operations",
      description: "Lists operations that match the specified filter (GET /v1beta1/{name}/operations).",
      method: "GET",
      path: "/v1beta1/{name}/operations",
      operationId: "redis.projects.locations.operations.list",
      inputSchema: z.object({ name: nameSchema, ...listSchema.shape }).strict(),
      handler: (input) =>
        run(
          z.object({ name: nameSchema, ...listSchema.shape }).strict(),
          input,
          async (parsed): Promise<ListOperationsResponse> => {
            const { name, ...query } = parsed;
            return client.listOperations(name, query);
          }
        ),
    },
    {
      name: "cancel_operation",
      description: "Starts asynchronous cancellation of a long-running operation (POST /v1beta1/{name}:cancel).",
      method: "POST",
      path: "/v1beta1/{name}:cancel",
      operationId: "redis.projects.locations.operations.cancel",
      inputSchema: readOperationSchema,
      handler: (input) =>
        run(readOperationSchema, input, async (parsed): Promise<Empty> => {
          const { name, ...query } = parsed;
          return client.cancelOperation(name, query);
        }),
    },
    {
      name: "export_instance",
      description: "Exports Redis data into a Cloud Storage RDB file (POST /v1beta1/{name}:export).",
      method: "POST",
      path: "/v1beta1/{name}:export",
      operationId: "redis.projects.locations.instances.export",
      inputSchema: exportSchema,
      handler: (input) =>
        run(exportSchema, input, async (parsed): Promise<Operation> => {
          const { name, uri, ...query } = parsed;
          const body: ExportInstanceRequest = { outputConfig: { gcsDestination: { uri } } };
          return client.exportInstance(name, body, query);
        }),
    },
    {
      name: "failover_instance",
      description: "Initiates a failover of the primary node to a replica (POST /v1beta1/{name}:failover).",
      method: "POST",
      path: "/v1beta1/{name}:failover",
      operationId: "redis.projects.locations.instances.failover",
      inputSchema: failoverSchema,
      handler: (input) =>
        run(failoverSchema, input, async (parsed): Promise<Operation> => {
          const { name, dataProtectionMode, ...query } = parsed;
          const body: FailoverInstanceRequest = { dataProtectionMode };
          return client.failoverInstance(name, body, query);
        }),
    },
    {
      name: "import_instance",
      description: "Imports a Cloud Storage RDB snapshot into a Redis instance (POST /v1beta1/{name}:import).",
      method: "POST",
      path: "/v1beta1/{name}:import",
      operationId: "redis.projects.locations.instances.import",
      inputSchema: importSchema,
      handler: (input) =>
        run(importSchema, input, async (parsed): Promise<Operation> => {
          const { name, uri, ...query } = parsed;
          const body: ImportInstanceRequest = { inputConfig: { gcsSource: { uri } } };
          return client.importInstance(name, body, query);
        }),
    },
    {
      name: "reschedule_maintenance",
      description: "Reschedules maintenance for an instance (POST /v1beta1/{name}:rescheduleMaintenance).",
      method: "POST",
      path: "/v1beta1/{name}:rescheduleMaintenance",
      operationId: "redis.projects.locations.instances.rescheduleMaintenance",
      inputSchema: rescheduleSchema,
      handler: (input) =>
        run(rescheduleSchema, input, async (parsed): Promise<Operation> => {
          const { name, rescheduleType, scheduleTime, ...query } = parsed;
          const body: RescheduleMaintenanceRequest = { rescheduleType, scheduleTime };
          return client.rescheduleMaintenance(name, body, query);
        }),
    },
    {
      name: "upgrade_instance",
      description: "Upgrades a Redis instance to a newer Redis version (POST /v1beta1/{name}:upgrade).",
      method: "POST",
      path: "/v1beta1/{name}:upgrade",
      operationId: "redis.projects.locations.instances.upgrade",
      inputSchema: upgradeSchema,
      handler: (input) =>
        run(upgradeSchema, input, async (parsed): Promise<Operation> => {
          const { name, redisVersion, ...query } = parsed;
          const body: UpgradeInstanceRequest = { redisVersion };
          return client.upgradeInstance(name, body, query);
        }),
    },
    {
      name: "list_clusters",
      description: "Lists all Redis clusters owned by a project (GET /v1beta1/{parent}/clusters).",
      method: "GET",
      path: "/v1beta1/{parent}/clusters",
      operationId: "redis.projects.locations.clusters.list",
      inputSchema: parentListSchema,
      handler: (input) =>
        run(parentListSchema, input, async (parsed): Promise<ListClustersResponse> => {
          const { parent, ...query } = parsed;
          return client.listClusters(parent, query);
        }),
    },
    {
      name: "create_cluster",
      description: "Creates a Redis cluster asynchronously (POST /v1beta1/{parent}/clusters).",
      method: "POST",
      path: "/v1beta1/{parent}/clusters",
      operationId: "redis.projects.locations.clusters.create",
      inputSchema: createClusterSchema,
      handler: (input) =>
        run(createClusterSchema, input, async (parsed): Promise<Operation> => {
          const { parent, clusterId, requestId, cluster, ...query } = parsed;
          return client.createCluster(parent, cluster as Cluster, { ...query, clusterId, requestId });
        }),
    },
    {
      name: "list_instances",
      description: "Lists all Redis instances owned by a project (GET /v1beta1/{parent}/instances).",
      method: "GET",
      path: "/v1beta1/{parent}/instances",
      operationId: "redis.projects.locations.instances.list",
      inputSchema: parentListSchema,
      handler: (input) =>
        run(parentListSchema, input, async (parsed): Promise<ListInstancesResponse> => {
          const { parent, ...query } = parsed;
          return client.listInstances(parent, query);
        }),
    },
    {
      name: "create_instance",
      description: "Creates a Redis instance asynchronously (POST /v1beta1/{parent}/instances).",
      method: "POST",
      path: "/v1beta1/{parent}/instances",
      operationId: "redis.projects.locations.instances.create",
      inputSchema: createInstanceSchema,
      handler: (input) =>
        run(createInstanceSchema, input, async (parsed): Promise<Operation> => {
          const { parent, instanceId, instance, ...query } = parsed;
          return client.createInstance(parent, instance as Instance, { ...query, instanceId });
        }),
    },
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
