import { z } from "zod";
import {
  KustoClient,
  type ApiError,
  type AttachedDatabaseConfiguration,
  type CheckNameResult,
  type ClientOptions,
  type Cluster,
  type ClusterCheckNameRequest,
  type ClusterUpdate,
  type Database,
  type DataConnection,
  type DatabasePrincipalListRequest,
  type DataConnectionCheckNameRequest,
  type CheckNameRequest,
  type DataConnectionValidation,
  type FollowerDatabaseDefinition,
} from "./client";

export type { ApiError };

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

/** Semantic MCP server exposing every operation of the Azure Kusto Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azure-kusto-2019-09-07-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum nesting depth accepted for any MCP tool input (DoS guard). */
const MAX_INPUT_DEPTH = 16;
/** Maximum number of entries accepted in a free-form record (DoS guard). */
const MAX_RECORD_KEYS = 64;
/** Maximum number of items accepted in any array input (DoS guard). */
const MAX_ARRAY_ITEMS = 256;
/** Maximum length of any free-form identifier or resource id string. */
const MAX_STRING_LENGTH = 2048;
/** Keys that would allow prototype pollution if they reached an object merge. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

/** Reject hostile nesting, oversized containers and prototype-polluting keys before Zod runs. */
function assertSafeInput(value: unknown, depth = 0): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_ITEMS) {
      throw new Error("Input array too large");
    }
    for (const item of value) {
      assertSafeInput(item, depth + 1);
    }
    return;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    throw new Error("Unsupported input object type");
  }
  const keys = Object.keys(value);
  if (keys.length > MAX_RECORD_KEYS) {
    throw new Error("Input object has too many keys");
  }
  for (const key of keys) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error("Prototype pollution key rejected");
    }
    assertSafeInput((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** A record with bounded key count and prototype-pollution rejection. */
function boundedRecord<Schema extends z.ZodTypeAny>(value: Schema): z.ZodType<Record<string, z.infer<Schema>>> {
  return z
    .record(z.string().min(1).max(256), value)
    .superRefine((record, ctx) => {
      const keys = Object.keys(record);
      if (keys.length > MAX_RECORD_KEYS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Record must have at most ${MAX_RECORD_KEYS} entries`,
        });
      }
      for (const key of keys) {
        if (FORBIDDEN_KEYS.has(key)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Prototype pollution key rejected" });
        }
      }
    });
}

/** An array with a hard item cap. */
function boundedArray<Schema extends z.ZodTypeAny>(value: Schema): z.ZodArray<Schema> {
  return z.array(value).max(MAX_ARRAY_ITEMS);
}

/** A bounded free-form string. */
function boundedString(): z.ZodString {
  return z.string().min(1).max(MAX_STRING_LENGTH);
}

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}";
const CLUSTER_COLLECTION = `${SUBSCRIPTION_BASE}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters`;
const CLUSTER_BASE = `${CLUSTER_COLLECTION}/{clusterName}`;
const DATABASE_BASE = `${CLUSTER_BASE}/databases/{databaseName}`;
const DATA_CONNECTION_BASE = `${DATABASE_BASE}/dataConnections/{dataConnectionName}`;
const ATTACHED_CONFIG_BASE = `${CLUSTER_BASE}/attachedDatabaseConfigurations/{attachedDatabaseConfigurationName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Gets subscription credentials which uniquely identify a Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2019-09-07)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group containing the Kusto cluster");

const clusterNameSchema = z
  .string()
  .min(1)
  .max(22)
  .describe("The name of the Kusto cluster");

const databaseNameSchema = z
  .string()
  .min(1)
  .max(260)
  .describe("The name of the database in the Kusto cluster");

const dataConnectionNameSchema = z
  .string()
  .min(1)
  .max(40)
  .describe("The name of the data connection");

const attachedDatabaseConfigurationNameSchema = z
  .string()
  .min(1)
  .max(260)
  .describe("The name of the attached database configuration");

const locationSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Azure location, for example wus or westus");

const skuSchema = z
  .object({
    name: boundedString().describe("SKU name, for example Standard_L8s"),
    tier: z.enum(["Basic", "Standard"]).describe("SKU tier"),
    capacity: z.number().int().positive().optional().describe("The number of instances of the cluster"),
  })
  .strict();

const keyVaultPropertiesSchema = z
  .object({
    keyName: boundedString().describe("The name of the key vault key"),
    keyVersion: boundedString().describe("The version of the key vault key"),
    keyVaultUri: boundedString().describe("The Uri of the key vault"),
  })
  .strict();

const optimizedAutoscaleSchema = z
  .object({
    version: z.number().int().positive().describe("The version of the template defined, for instance 1"),
    isEnabled: z.boolean().describe("Whether the optimized autoscale feature is enabled"),
    minimum: z.number().int().nonnegative().describe("Minimum allowed instances count"),
    maximum: z.number().int().positive().describe("Maximum allowed instances count"),
  })
  .strict();

const trustedExternalTenantSchema = z
  .object({ value: boundedString().optional().describe("GUID representing an external tenant") })
  .strict();

const virtualNetworkConfigurationSchema = z
  .object({
    subnetId: boundedString().describe("The subnet resource id"),
    enginePublicIpId: boundedString().describe("Engine service's public IP address resource id"),
    dataManagementPublicIpId: boundedString().describe("Data management's service public IP address resource id"),
  })
  .strict();

const identitySchema = z
  .object({
    type: z.enum(["None", "SystemAssigned"]).describe("The identity type"),
    userAssignedIdentities: boundedRecord(
      z.object({ clientId: boundedString().optional(), principalId: boundedString().optional() }).strict()
    )
      .optional()
      .describe("User assigned identities keyed by ARM resource id"),
  })
  .strict();

const clusterPropertiesSchema = z
  .object({
    enableDiskEncryption: z.boolean().optional().describe("Whether the cluster's disks are encrypted"),
    enableStreamingIngest: z.boolean().optional().describe("Whether streaming ingest is enabled"),
    keyVaultProperties: keyVaultPropertiesSchema.optional(),
    optimizedAutoscale: optimizedAutoscaleSchema.optional(),
    trustedExternalTenants: boundedArray(trustedExternalTenantSchema).optional(),
    virtualNetworkConfiguration: virtualNetworkConfigurationSchema.optional(),
  })
  .strict();

const clusterResourceSchema = z
  .object({
    location: boundedString().describe("The geo-location where the resource lives"),
    sku: skuSchema,
    tags: boundedRecord(z.string().max(256)).optional().describe("Resource tags"),
    identity: identitySchema.optional(),
    properties: clusterPropertiesSchema.optional(),
    zones: boundedArray(z.string().max(64)).optional().describe("The availability zones of the cluster"),
  })
  .strict();

const clusterUpdateSchema = z
  .object({
    location: boundedString().optional().describe("Resource location"),
    sku: skuSchema.optional(),
    tags: boundedRecord(z.string().max(256)).optional().describe("Resource tags"),
    identity: identitySchema.optional(),
    properties: clusterPropertiesSchema.optional(),
  })
  .strict();

const databasePropertiesSchema = z
  .object({
    softDeletePeriod: boundedString().optional().describe("The time the data should be kept, ISO 8601 duration"),
    hotCachePeriod: boundedString().optional().describe("The time the data should be kept in cache"),
  })
  .strict();

const databaseResourceSchema = z
  .object({
    location: boundedString().optional().describe("Resource location"),
    kind: z.enum(["ReadWrite", "ReadOnlyFollowing"]).describe("Kind of the database"),
    properties: databasePropertiesSchema.optional(),
  })
  .strict();

const databasePrincipalSchema = z
  .object({
    name: boundedString().describe("Database principal name"),
    role: z
      .enum(["Admin", "Ingestor", "Monitor", "User", "UnrestrictedViewers", "Viewer"])
      .describe("Database principal role"),
    type: z.enum(["App", "Group", "User"]).describe("Database principal type"),
    appId: boundedString().optional().describe("Application id - relevant only for application principal type"),
    email: boundedString().optional().describe("Database principal email if exists"),
    fqn: boundedString().optional().describe("Database principal fully qualified name"),
  })
  .strict();

const databasePrincipalListRequestSchema = z
  .object({
    value: boundedArray(databasePrincipalSchema).optional().describe("The list of Kusto database principals"),
  })
  .strict();

const dataConnectionPropertiesSchema = z
  .object({
    consumerGroup: boundedString().optional().describe("The event hub consumer group"),
    dataFormat: z
      .enum(["MULTIJSON", "JSON", "CSV", "TSV", "SCSV", "SOHSV", "PSV", "TXT", "RAW", "SINGLEJSON", "AVRO", "TSVE"])
      .optional()
      .describe("The data format of the message"),
    eventHubResourceId: boundedString().optional().describe("The resource ID of the event hub"),
    mappingRuleName: boundedString().optional().describe("The mapping rule used to ingest the data"),
    tableName: boundedString().optional().describe("The table where the data should be ingested"),
    eventSystemProperties: boundedArray(z.string().max(256)).optional().describe("System properties of the event hub"),
    storageAccountResourceId: boundedString().optional().describe("The resource ID of the storage account"),
    iotHubResourceId: boundedString().optional().describe("The resource ID of the Iot hub"),
    sharedAccessPolicyName: boundedString().optional().describe("The name of the shared access policy"),
  })
  .strict();

const dataConnectionResourceSchema = z
  .object({
    kind: z.enum(["EventHub", "EventGrid", "IotHub"]).describe("Kind of the endpoint for the data connection"),
    location: boundedString().optional().describe("Resource location"),
    properties: dataConnectionPropertiesSchema.optional(),
  })
  .strict();

const dataConnectionValidationSchema = z
  .object({
    dataConnectionName: boundedString().optional().describe("The name of the data connection"),
    properties: dataConnectionResourceSchema.optional(),
  })
  .strict();

const attachedDatabaseConfigurationSchema = z
  .object({
    location: boundedString().optional().describe("Resource location"),
    properties: z
      .object({
        clusterResourceId: boundedString().describe("The resource id of the cluster where the databases reside"),
        databaseName: boundedString().describe("The name of the database to attach, * follows all databases"),
        defaultPrincipalsModificationKind: z
          .enum(["Union", "Replace", "None"])
          .describe("The default principals modification kind"),
      })
      .strict()
      .optional(),
  })
  .strict();

const checkNameRequestSchema = z
  .object({
    name: boundedString().describe("Resource name"),
    type: z
      .enum(["Microsoft.Kusto/clusters/databases", "Microsoft.Kusto/clusters/attachedDatabaseConfigurations"])
      .describe("The type of resource"),
  })
  .strict();

const clusterCheckNameRequestSchema = z
  .object({
    name: boundedString().describe("Cluster name"),
    type: z.literal("Microsoft.Kusto/clusters").describe("The type of resource"),
  })
  .strict();

const dataConnectionCheckNameRequestSchema = z
  .object({
    name: boundedString().describe("Data connection name"),
    type: z.literal("Microsoft.Kusto/clusters/databases/dataConnections").describe("The type of resource"),
  })
  .strict();

const followerDatabaseDefinitionSchema = z
  .object({
    clusterResourceId: boundedString().describe("Resource id of the cluster that follows the database"),
    attachedDatabaseConfigurationName: boundedString().describe("Resource name of the attached configuration"),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const databaseParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    databaseName: databaseNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const dataConnectionParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    databaseName: databaseNameSchema,
    dataConnectionName: dataConnectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const attachedConfigParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    attachedDatabaseConfigurationName: attachedDatabaseConfigurationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = typeof (error as { status?: unknown }).status === "number" ? (error as { status: number }).status : 0;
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
    assertSafeInput(input);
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

type ClusterBody = z.infer<typeof clusterResourceSchema>;
type DatabaseBody = z.infer<typeof databaseResourceSchema>;

function toCluster(body: ClusterBody): Cluster {
  return {
    location: body.location,
    sku: body.sku,
    tags: body.tags,
    identity: body.identity,
    properties: body.properties,
    zones: body.zones,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: KustoClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists available operations for the Microsoft.Kusto provider.",
      method: "GET",
      path: "/providers/Microsoft.Kusto/operations",
      operationId: "Operations_List",
      inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
      handler: (input) =>
        run(z.object({ apiVersion: apiVersionSchema }).strict(), input, async (parsed) =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "clusters_list",
      description: "Lists all Kusto clusters within a subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/providers/Microsoft.Kusto/clusters`,
      operationId: "Clusters_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed) => client.clustersList({ apiVersion: parsed.apiVersion })),
    },
    {
      name: "clusters_check_name_availability",
      description: "Checks that the cluster name is valid and is not already in use.",
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability`,
      operationId: "Clusters_CheckNameAvailability",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          location: locationSchema,
          clusterCheckNameRequest: clusterCheckNameRequestSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              location: locationSchema,
              clusterCheckNameRequest: clusterCheckNameRequestSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<CheckNameResult> => {
            const body: ClusterCheckNameRequest = {
              name: parsed.clusterCheckNameRequest.name,
              type: parsed.clusterCheckNameRequest.type,
            };
            return client.clustersCheckNameAvailability(parsed.location, body, { apiVersion: parsed.apiVersion });
          }
        ),
    },
    {
      name: "clusters_list_skus",
      description: "Lists eligible SKUs for the Kusto resource provider.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/providers/Microsoft.Kusto/skus`,
      operationId: "Clusters_ListSkus",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed) =>
          client.clustersListSkus({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "clusters_list_by_resource_group",
      description: "Lists all Kusto clusters within a resource group.",
      method: "GET",
      path: CLUSTER_COLLECTION,
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed) =>
          client.clustersListByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "clusters_delete",
      description: "Deletes a Kusto cluster (long running operation).",
      method: "DELETE",
      path: CLUSTER_BASE,
      operationId: "Clusters_Delete",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<null> => {
          await client.clustersDelete(parsed.resourceGroupName, parsed.clusterName, {
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "clusters_get",
      description: "Gets a Kusto cluster.",
      method: "GET",
      path: CLUSTER_BASE,
      operationId: "Clusters_Get",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<Cluster> =>
          client.clustersGet(parsed.resourceGroupName, parsed.clusterName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "clusters_update",
      description: "Updates a Kusto cluster (long running operation).",
      method: "PATCH",
      path: CLUSTER_BASE,
      operationId: "Clusters_Update",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          clusterUpdate: clusterUpdateSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              clusterUpdate: clusterUpdateSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Cluster> => {
            const body: ClusterUpdate = {
              location: parsed.clusterUpdate.location,
              sku: parsed.clusterUpdate.sku,
              tags: parsed.clusterUpdate.tags,
              identity: parsed.clusterUpdate.identity,
              properties: parsed.clusterUpdate.properties,
            };
            return client.clustersUpdate(parsed.resourceGroupName, parsed.clusterName, body, {
              apiVersion: parsed.apiVersion,
            });
          }
        ),
    },
    {
      name: "clusters_create_or_update",
      description: "Creates or updates a Kusto cluster (long running operation).",
      method: "PUT",
      path: CLUSTER_BASE,
      operationId: "Clusters_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          cluster: clusterResourceSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              cluster: clusterResourceSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Cluster> =>
            client.clustersCreateOrUpdate(
              parsed.resourceGroupName,
              parsed.clusterName,
              toCluster(parsed.cluster),
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "attached_database_configurations_list_by_cluster",
      description: "Returns the list of attached database configurations of the given Kusto cluster.",
      method: "GET",
      path: `${CLUSTER_BASE}/attachedDatabaseConfigurations`,
      operationId: "AttachedDatabaseConfigurations_ListByCluster",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed) =>
          client.attachedDatabaseConfigurationsListByCluster(parsed.resourceGroupName, parsed.clusterName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "attached_database_configurations_delete",
      description: "Deletes the attached database configuration with the given name (long running operation).",
      method: "DELETE",
      path: ATTACHED_CONFIG_BASE,
      operationId: "AttachedDatabaseConfigurations_Delete",
      inputSchema: attachedConfigParamsSchema,
      handler: (input) =>
        run(attachedConfigParamsSchema, input, async (parsed): Promise<null> => {
          await client.attachedDatabaseConfigurationsDelete(
            parsed.resourceGroupName,
            parsed.clusterName,
            parsed.attachedDatabaseConfigurationName,
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "attached_database_configurations_get",
      description: "Returns an attached database configuration.",
      method: "GET",
      path: ATTACHED_CONFIG_BASE,
      operationId: "AttachedDatabaseConfigurations_Get",
      inputSchema: attachedConfigParamsSchema,
      handler: (input) =>
        run(attachedConfigParamsSchema, input, async (parsed): Promise<AttachedDatabaseConfiguration> =>
          client.attachedDatabaseConfigurationsGet(
            parsed.resourceGroupName,
            parsed.clusterName,
            parsed.attachedDatabaseConfigurationName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "attached_database_configurations_create_or_update",
      description: "Creates or updates an attached database configuration (long running operation).",
      method: "PUT",
      path: ATTACHED_CONFIG_BASE,
      operationId: "AttachedDatabaseConfigurations_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          attachedDatabaseConfigurationName: attachedDatabaseConfigurationNameSchema,
          attachedDatabaseConfiguration: attachedDatabaseConfigurationSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              attachedDatabaseConfigurationName: attachedDatabaseConfigurationNameSchema,
              attachedDatabaseConfiguration: attachedDatabaseConfigurationSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<AttachedDatabaseConfiguration> => {
            const props = parsed.attachedDatabaseConfiguration.properties;
            const body: AttachedDatabaseConfiguration = {
              location: parsed.attachedDatabaseConfiguration.location,
              properties:
                props === undefined
                  ? undefined
                  : {
                      clusterResourceId: props.clusterResourceId,
                      databaseName: props.databaseName,
                      defaultPrincipalsModificationKind: props.defaultPrincipalsModificationKind,
                    },
            };
            return client.attachedDatabaseConfigurationsCreateOrUpdate(
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.attachedDatabaseConfigurationName,
              body,
              { apiVersion: parsed.apiVersion }
            );
          }
        ),
    },
    {
      name: "databases_check_name_availability",
      description: "Checks that the database name is valid and is not already in use.",
      method: "POST",
      path: `${CLUSTER_BASE}/checkNameAvailability`,
      operationId: "Databases_CheckNameAvailability",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          checkNameRequest: checkNameRequestSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              checkNameRequest: checkNameRequestSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<CheckNameResult> => {
            const body: CheckNameRequest = {
              name: parsed.checkNameRequest.name,
              type: parsed.checkNameRequest.type,
            };
            return client.databasesCheckNameAvailability(
              parsed.resourceGroupName,
              parsed.clusterName,
              body,
              { apiVersion: parsed.apiVersion }
            );
          }
        ),
    },
    {
      name: "databases_list_by_cluster",
      description: "Returns the list of databases of the given Kusto cluster.",
      method: "GET",
      path: `${CLUSTER_BASE}/databases`,
      operationId: "Databases_ListByCluster",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed) =>
          client.databasesListByCluster(parsed.resourceGroupName, parsed.clusterName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "databases_delete",
      description: "Deletes the database with the given name (long running operation).",
      method: "DELETE",
      path: DATABASE_BASE,
      operationId: "Databases_Delete",
      inputSchema: databaseParamsSchema,
      handler: (input) =>
        run(databaseParamsSchema, input, async (parsed): Promise<null> => {
          await client.databasesDelete(parsed.resourceGroupName, parsed.clusterName, parsed.databaseName, {
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "databases_get",
      description: "Returns a database.",
      method: "GET",
      path: DATABASE_BASE,
      operationId: "Databases_Get",
      inputSchema: databaseParamsSchema,
      handler: (input) =>
        run(databaseParamsSchema, input, async (parsed): Promise<Database> =>
          client.databasesGet(parsed.resourceGroupName, parsed.clusterName, parsed.databaseName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "databases_update",
      description: "Updates a database (long running operation).",
      method: "PATCH",
      path: DATABASE_BASE,
      operationId: "Databases_Update",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          database: databaseResourceSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              database: databaseResourceSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Database> =>
            client.databasesUpdate(
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.database as DatabaseBody,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "databases_create_or_update",
      description: "Creates or updates a database (long running operation).",
      method: "PUT",
      path: DATABASE_BASE,
      operationId: "Databases_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          database: databaseResourceSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              database: databaseResourceSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Database> =>
            client.databasesCreateOrUpdate(
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.database as DatabaseBody,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "databases_add_principals",
      description: "Adds database principals permissions.",
      method: "POST",
      path: `${DATABASE_BASE}/addPrincipals`,
      operationId: "Databases_AddPrincipals",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          databasePrincipalListRequest: databasePrincipalListRequestSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              databasePrincipalListRequest: databasePrincipalListRequestSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed) => {
            const body: DatabasePrincipalListRequest = { value: parsed.databasePrincipalListRequest.value };
            return client.databasesAddPrincipals(
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              body,
              { apiVersion: parsed.apiVersion }
            );
          }
        ),
    },
    {
      name: "data_connections_check_name_availability",
      description: "Checks that the data connection name is valid and is not already in use.",
      method: "POST",
      path: `${DATABASE_BASE}/checkNameAvailability`,
      operationId: "DataConnections_CheckNameAvailability",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          dataConnectionCheckNameRequest: dataConnectionCheckNameRequestSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              dataConnectionCheckNameRequest: dataConnectionCheckNameRequestSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<CheckNameResult> => {
            const body: DataConnectionCheckNameRequest = {
              name: parsed.dataConnectionCheckNameRequest.name,
              type: parsed.dataConnectionCheckNameRequest.type,
            };
            return client.dataConnectionsCheckNameAvailability(
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              body,
              { apiVersion: parsed.apiVersion }
            );
          }
        ),
    },
    {
      name: "data_connections_validate",
      description: "Checks that the data connection parameters are valid.",
      method: "POST",
      path: `${DATABASE_BASE}/dataConnectionValidation`,
      operationId: "DataConnections_dataConnectionValidation",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          dataConnectionValidation: dataConnectionValidationSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              dataConnectionValidation: dataConnectionValidationSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed) => {
            const dc = parsed.dataConnectionValidation.properties;
            const body: DataConnectionValidation = {
              dataConnectionName: parsed.dataConnectionValidation.dataConnectionName,
              properties:
                dc === undefined
                  ? undefined
                  : ({ kind: dc.kind, location: dc.location, properties: dc.properties } as DataConnection),
            };
            return client.dataConnectionsValidate(
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              body,
              { apiVersion: parsed.apiVersion }
            );
          }
        ),
    },
    {
      name: "data_connections_list_by_database",
      description: "Returns the list of data connections of the given Kusto database.",
      method: "GET",
      path: `${DATABASE_BASE}/dataConnections`,
      operationId: "DataConnections_ListByDatabase",
      inputSchema: databaseParamsSchema,
      handler: (input) =>
        run(databaseParamsSchema, input, async (parsed) =>
          client.dataConnectionsListByDatabase(
            parsed.resourceGroupName,
            parsed.clusterName,
            parsed.databaseName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_connections_delete",
      description: "Deletes the data connection with the given name (long running operation).",
      method: "DELETE",
      path: DATA_CONNECTION_BASE,
      operationId: "DataConnections_Delete",
      inputSchema: dataConnectionParamsSchema,
      handler: (input) =>
        run(dataConnectionParamsSchema, input, async (parsed): Promise<null> => {
          await client.dataConnectionsDelete(
            parsed.resourceGroupName,
            parsed.clusterName,
            parsed.databaseName,
            parsed.dataConnectionName,
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "data_connections_get",
      description: "Returns a data connection.",
      method: "GET",
      path: DATA_CONNECTION_BASE,
      operationId: "DataConnections_Get",
      inputSchema: dataConnectionParamsSchema,
      handler: (input) =>
        run(dataConnectionParamsSchema, input, async (parsed): Promise<DataConnection> =>
          client.dataConnectionsGet(
            parsed.resourceGroupName,
            parsed.clusterName,
            parsed.databaseName,
            parsed.dataConnectionName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_connections_update",
      description: "Updates a data connection (long running operation).",
      method: "PATCH",
      path: DATA_CONNECTION_BASE,
      operationId: "DataConnections_Update",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          dataConnectionName: dataConnectionNameSchema,
          dataConnection: dataConnectionResourceSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              dataConnectionName: dataConnectionNameSchema,
              dataConnection: dataConnectionResourceSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<DataConnection> => {
            const dc = parsed.dataConnection;
            const body: DataConnection = { kind: dc.kind, location: dc.location, properties: dc.properties };
            return client.dataConnectionsUpdate(
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.dataConnectionName,
              body,
              { apiVersion: parsed.apiVersion }
            );
          }
        ),
    },
    {
      name: "data_connections_create_or_update",
      description: "Creates or updates a data connection (long running operation).",
      method: "PUT",
      path: DATA_CONNECTION_BASE,
      operationId: "DataConnections_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          dataConnectionName: dataConnectionNameSchema,
          dataConnection: dataConnectionResourceSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              dataConnectionName: dataConnectionNameSchema,
              dataConnection: dataConnectionResourceSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<DataConnection> => {
            const dc = parsed.dataConnection;
            const body: DataConnection = { kind: dc.kind, location: dc.location, properties: dc.properties };
            return client.dataConnectionsCreateOrUpdate(
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.dataConnectionName,
              body,
              { apiVersion: parsed.apiVersion }
            );
          }
        ),
    },
    {
      name: "databases_list_principals",
      description: "Returns a list of database principals of the given Kusto cluster and database.",
      method: "POST",
      path: `${DATABASE_BASE}/listPrincipals`,
      operationId: "Databases_ListPrincipals",
      inputSchema: databaseParamsSchema,
      handler: (input) =>
        run(databaseParamsSchema, input, async (parsed) =>
          client.databasesListPrincipals(
            parsed.resourceGroupName,
            parsed.clusterName,
            parsed.databaseName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "databases_remove_principals",
      description: "Removes database principals permissions.",
      method: "POST",
      path: `${DATABASE_BASE}/removePrincipals`,
      operationId: "Databases_RemovePrincipals",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          databasePrincipalListRequest: databasePrincipalListRequestSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              databasePrincipalListRequest: databasePrincipalListRequestSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed) => {
            const body: DatabasePrincipalListRequest = { value: parsed.databasePrincipalListRequest.value };
            return client.databasesRemovePrincipals(
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              body,
              { apiVersion: parsed.apiVersion }
            );
          }
        ),
    },
    {
      name: "clusters_detach_follower_databases",
      description: "Detaches all followers of a database owned by this cluster (long running operation).",
      method: "POST",
      path: `${CLUSTER_BASE}/detachFollowerDatabases`,
      operationId: "Clusters_DetachFollowerDatabases",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          followerDatabaseDefinition: followerDatabaseDefinitionSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              followerDatabaseDefinition: followerDatabaseDefinitionSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<null> => {
            const body: FollowerDatabaseDefinition = {
              clusterResourceId: parsed.followerDatabaseDefinition.clusterResourceId,
              attachedDatabaseConfigurationName: parsed.followerDatabaseDefinition.attachedDatabaseConfigurationName,
            };
            await client.clustersDetachFollowerDatabases(
              parsed.resourceGroupName,
              parsed.clusterName,
              body,
              { apiVersion: parsed.apiVersion }
            );
            return null;
          }
        ),
    },
    {
      name: "clusters_list_follower_databases",
      description: "Returns a list of databases owned by this cluster and followed by another cluster.",
      method: "POST",
      path: `${CLUSTER_BASE}/listFollowerDatabases`,
      operationId: "Clusters_ListFollowerDatabases",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed) =>
          client.clustersListFollowerDatabases(parsed.resourceGroupName, parsed.clusterName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "clusters_list_skus_by_resource",
      description: "Returns the SKUs available for the provided resource.",
      method: "GET",
      path: `${CLUSTER_BASE}/skus`,
      operationId: "Clusters_ListSkusByResource",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed) =>
          client.clustersListSkusByResource(parsed.resourceGroupName, parsed.clusterName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "clusters_start",
      description: "Starts a Kusto cluster (long running operation).",
      method: "POST",
      path: `${CLUSTER_BASE}/start`,
      operationId: "Clusters_Start",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<null> => {
          await client.clustersStart(parsed.resourceGroupName, parsed.clusterName, {
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "clusters_stop",
      description: "Stops a Kusto cluster (long running operation).",
      method: "POST",
      path: `${CLUSTER_BASE}/stop`,
      operationId: "Clusters_Stop",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<null> => {
          await client.clustersStop(parsed.resourceGroupName, parsed.clusterName, {
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: KustoClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KustoClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KustoClient());

export type { ClientOptions };
