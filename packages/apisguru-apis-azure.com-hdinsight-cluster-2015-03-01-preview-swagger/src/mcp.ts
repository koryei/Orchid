import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Cluster,
  type ClusterCreateParametersExtended,
  type ClusterDiskEncryptionParameters,
  type ClusterIdentity,
  type ClusterListResult,
  type ClusterPatchParameters,
  type ClusterResizeParameters,
  type GatewaySettings,
  type UpdateGatewaySettingsParameters,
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

/** Semantic MCP server exposing every operation of the HDInsight Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hdinsight-cluster-2015-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const CLUSTERS_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/clusters";
const CLUSTERS_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters";
const CLUSTER =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}";

/** Any JSON value accepted by the Azure request bodies. */
type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValueSchema), z.record(jsonValueSchema)])
);

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2015-03-01-preview)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const clusterNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The name of the cluster");

const tagsSchema = z.record(z.string()).describe("Resource tags as key/value string pairs");

const hardwareProfileSchema = z
  .object({ vmSize: z.string().min(1).optional().describe("The size of the VM") })
  .catchall(jsonValueSchema);

const sshPublicKeySchema = z
  .object({ certificateData: z.string().min(1).optional().describe("The certificate for SSH") })
  .catchall(jsonValueSchema);

const osProfileSchema = z
  .object({
    linuxOperatingSystemProfile: z
      .object({
        username: z.string().min(1).optional().describe("The ssh username"),
        password: z.string().min(1).optional().describe("The ssh password"),
        sshProfile: z.object({ publicKeys: z.array(sshPublicKeySchema).optional() }).catchall(jsonValueSchema).optional(),
      })
      .catchall(jsonValueSchema)
      .optional(),
  })
  .catchall(jsonValueSchema);

const roleSchema = z
  .object({
    name: z.string().min(1).optional().describe("The name of the role, e.g. headnode or workernode"),
    targetInstanceCount: z.number().int().nonnegative().optional().describe("The instance count of the cluster"),
    minInstanceCount: z.number().int().nonnegative().optional(),
    hardwareProfile: hardwareProfileSchema.optional(),
    osProfile: osProfileSchema.optional(),
    dataDisksGroups: z
      .array(
        z
          .object({
            disksPerNode: z.number().int().nonnegative().optional(),
            diskSizeGB: z.number().int().nonnegative().optional(),
            storageAccountType: z.string().min(1).optional(),
          })
          .catchall(jsonValueSchema)
      )
      .optional(),
    virtualNetworkProfile: z
      .object({ id: z.string().min(1).optional(), subnet: z.string().min(1).optional() })
      .catchall(jsonValueSchema)
      .optional(),
    scriptActions: z
      .array(
        z
          .object({
            name: z.string().min(1),
            uri: z.string().min(1),
            parameters: z.string(),
          })
          .catchall(jsonValueSchema)
      )
      .optional(),
  })
  .catchall(jsonValueSchema);

const clusterDefinitionSchema = z
  .object({
    blueprint: z.string().min(1).optional().describe("The link to the blueprint"),
    kind: z.string().min(1).optional().describe("The type of cluster, e.g. Hadoop, Spark or Kafka"),
    componentVersion: z.record(z.string()).optional(),
    configurations: z.record(jsonValueSchema).optional(),
  })
  .catchall(jsonValueSchema);

const securityProfileSchema = z
  .object({
    directoryType: z.enum(["ActiveDirectory"]).optional(),
    domain: z.string().min(1).optional(),
    domainUsername: z.string().min(1).optional(),
    domainUserPassword: z.string().min(1).optional(),
    organizationalUnitDN: z.string().min(1).optional(),
    ldapsUrls: z.array(z.string()).optional(),
    clusterUsersGroupDNs: z.array(z.string()).optional(),
    aaddsResourceId: z.string().min(1).optional(),
    msiResourceId: z.string().min(1).optional(),
  })
  .catchall(jsonValueSchema);

const diskEncryptionSchema = z
  .object({
    vaultUri: z.string().min(1).optional(),
    keyName: z.string().min(1).optional(),
    keyVersion: z.string().min(1).optional(),
    encryptionAlgorithm: z.enum(["RSA-OAEP", "RSA-OAEP-256", "RSA1_5"]).optional(),
    msiResourceId: z.string().min(1).optional(),
  })
  .catchall(jsonValueSchema);

const storageAccountSchema = z
  .object({
    name: z.string().min(1).optional(),
    isDefault: z.boolean().optional(),
    container: z.string().min(1).optional(),
    fileSystem: z.string().min(1).optional(),
    key: z.string().min(1).optional(),
    resourceId: z.string().min(1).optional(),
    msiResourceId: z.string().min(1).optional(),
  })
  .catchall(jsonValueSchema);

const clusterCreatePropertiesSchema = z
  .object({
    clusterVersion: z.string().min(1).optional(),
    osType: z.enum(["Windows", "Linux"]).optional(),
    tier: z.enum(["Standard", "Premium"]).optional(),
    clusterDefinition: clusterDefinitionSchema.optional(),
    computeProfile: z.object({ roles: z.array(roleSchema).optional() }).catchall(jsonValueSchema).optional(),
    storageProfile: z
      .object({ storageaccounts: z.array(storageAccountSchema).optional() })
      .catchall(jsonValueSchema)
      .optional(),
    securityProfile: securityProfileSchema.optional(),
    diskEncryptionProperties: diskEncryptionSchema.optional(),
    kafkaRestProperties: z
      .object({
        clientGroupInfo: z
          .object({ groupId: z.string().min(1).optional(), groupName: z.string().min(1).optional() })
          .catchall(jsonValueSchema)
          .optional(),
      })
      .catchall(jsonValueSchema)
      .optional(),
  })
  .catchall(jsonValueSchema);

const identitySchema = z
  .object({
    type: z.enum(["SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned", "None"]).optional(),
    userAssignedIdentities: z
      .record(z.object({ clientId: z.string().optional(), principalId: z.string().optional() }).catchall(jsonValueSchema))
      .optional(),
  })
  .catchall(jsonValueSchema);

const clusterCreateSchema = z
  .object({
    location: z.string().min(1).optional().describe("The location of the cluster"),
    tags: tagsSchema.optional(),
    properties: clusterCreatePropertiesSchema.optional(),
    identity: identitySchema.optional(),
    etag: z.string().optional(),
  })
  .catchall(jsonValueSchema);

const clusterPatchSchema = z.object({ tags: tagsSchema.nullable().optional() }).catchall(jsonValueSchema);

const resizeSchema = z
  .object({ targetInstanceCount: z.number().int().nonnegative().optional() })
  .catchall(jsonValueSchema);

const updateGatewaySchema = z
  .object({
    "restAuthCredential.isEnabled": z.boolean().optional(),
    "restAuthCredential.password": z.string().min(1).optional(),
    "restAuthCredential.username": z.string().min(1).optional(),
  })
  .catchall(jsonValueSchema);

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createClusterInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    cluster: clusterCreateSchema.describe("The cluster create request"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateClusterInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    parameters: clusterPatchSchema.describe("The cluster patch request"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const resizeClusterInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    roleName: z.enum(["workernode"]).describe("The constant value for the roleName"),
    parameters: resizeSchema.describe("The parameters for the resize operation"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const rotateDiskEncryptionKeyInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    parameters: diskEncryptionSchema.describe("The parameters for the disk encryption operation"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateGatewaySettingsInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    parameters: updateGatewaySchema.describe("The cluster gateway configurations"),
    apiVersion: apiVersionSchema,
  })
  .strict();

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

function identityToBody(input: z.infer<typeof identitySchema>): ClusterIdentity {
  const identity: ClusterIdentity = {
    type: input.type,
    userAssignedIdentities:
      input.userAssignedIdentities === undefined
        ? undefined
        : Object.fromEntries(
            Object.entries(input.userAssignedIdentities).map(([key, value]) => [
              key,
              { clientId: value.clientId, principalId: value.principalId },
            ])
          ),
  };
  return identity;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "clusters_list",
      description: "Lists all the HDInsight clusters under the subscription.",
      method: "GET",
      path: CLUSTERS_SUBSCRIPTION,
      operationId: "Clusters_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ClusterListResult> =>
          client.listClusters({ apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "clusters_list_by_resource_group",
      description: "Lists the HDInsight clusters in a resource group.",
      method: "GET",
      path: CLUSTERS_RESOURCE_GROUP,
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ClusterListResult> =>
          client.listClustersByResourceGroup(parsed.resourceGroupName, {
            apiVersion: parsed.apiVersion,
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "clusters_get",
      description: "Gets the specified HDInsight cluster.",
      method: "GET",
      path: CLUSTER,
      operationId: "Clusters_Get",
      inputSchema: clusterSchemaInput,
      handler: (input) =>
        run(clusterSchemaInput, input, async (parsed): Promise<Cluster> =>
          client.getCluster(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "clusters_create",
      description: "Creates a new HDInsight cluster with the specified parameters (long running operation).",
      method: "PUT",
      path: CLUSTER,
      operationId: "Clusters_Create",
      inputSchema: createClusterInput,
      handler: (input) =>
        run(createClusterInput, input, async (parsed): Promise<Cluster> => {
          const body: ClusterCreateParametersExtended = {
            location: parsed.cluster.location,
            tags: parsed.cluster.tags,
            properties: parsed.cluster.properties,
            identity:
              parsed.cluster.identity === undefined ? undefined : identityToBody(parsed.cluster.identity),
          };
          return client.createCluster(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            body,
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          );
        }),
    },
    {
      name: "clusters_update",
      description: "Patches an HDInsight cluster with the specified parameters.",
      method: "PATCH",
      path: CLUSTER,
      operationId: "Clusters_Update",
      inputSchema: updateClusterInput,
      handler: (input) =>
        run(updateClusterInput, input, async (parsed): Promise<Cluster> => {
          const body: ClusterPatchParameters = { tags: parsed.parameters.tags };
          return client.updateCluster(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            body,
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          );
        }),
    },
    {
      name: "clusters_delete",
      description: "Deletes the specified HDInsight cluster (long running operation).",
      method: "DELETE",
      path: CLUSTER,
      operationId: "Clusters_Delete",
      inputSchema: clusterSchemaInput,
      handler: (input) =>
        run(clusterSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteCluster(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          );
          return null;
        }),
    },
    {
      name: "clusters_get_gateway_settings",
      description: "Gets the gateway settings for the specified cluster.",
      method: "POST",
      path: `${CLUSTER}/getGatewaySettings`,
      operationId: "Clusters_GetGatewaySettings",
      inputSchema: clusterSchemaInput,
      handler: (input) =>
        run(clusterSchemaInput, input, async (parsed): Promise<GatewaySettings> =>
          client.getGatewaySettings(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "clusters_resize",
      description: "Resizes the specified HDInsight cluster to the specified size (long running operation).",
      method: "POST",
      path: `${CLUSTER}/roles/{roleName}/resize`,
      operationId: "Clusters_Resize",
      inputSchema: resizeClusterInput,
      handler: (input) =>
        run(resizeClusterInput, input, async (parsed): Promise<null> => {
          const body: ClusterResizeParameters = { targetInstanceCount: parsed.parameters.targetInstanceCount };
          await client.resizeCluster(
            {
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              roleName: parsed.roleName,
            },
            body,
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          );
          return null;
        }),
    },
    {
      name: "clusters_rotate_disk_encryption_key",
      description: "Rotates the disk encryption key of the specified HDInsight cluster (long running operation).",
      method: "POST",
      path: `${CLUSTER}/rotatediskencryptionkey`,
      operationId: "Clusters_RotateDiskEncryptionKey",
      inputSchema: rotateDiskEncryptionKeyInput,
      handler: (input) =>
        run(rotateDiskEncryptionKeyInput, input, async (parsed): Promise<null> => {
          const body: ClusterDiskEncryptionParameters = {
            keyName: parsed.parameters.keyName,
            keyVersion: parsed.parameters.keyVersion,
            vaultUri: parsed.parameters.vaultUri,
          };
          await client.rotateDiskEncryptionKey(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            body,
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          );
          return null;
        }),
    },
    {
      name: "clusters_update_gateway_settings",
      description: "Configures the gateway settings on the specified cluster (long running operation).",
      method: "POST",
      path: `${CLUSTER}/updateGatewaySettings`,
      operationId: "Clusters_UpdateGatewaySettings",
      inputSchema: updateGatewaySettingsInput,
      handler: (input) =>
        run(updateGatewaySettingsInput, input, async (parsed): Promise<null> => {
          const body: UpdateGatewaySettingsParameters = {
            "restAuthCredential.isEnabled": parsed.parameters["restAuthCredential.isEnabled"],
            "restAuthCredential.password": parsed.parameters["restAuthCredential.password"],
            "restAuthCredential.username": parsed.parameters["restAuthCredential.username"],
          };
          await client.updateGatewaySettings(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            body,
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          );
          return null;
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
