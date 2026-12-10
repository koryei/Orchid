import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AgentPool,
  type AgentPoolAvailableVersions,
  type AgentPoolListResult,
  type AgentPoolUpgradeProfile,
  type ClientOptions,
  type CredentialResults,
  type ManagedCluster,
  type ManagedClusterAADProfile,
  type ManagedClusterAccessProfile,
  type ManagedClusterListResult,
  type ManagedClusterServicePrincipalProfile,
  type ManagedClusterUpgradeProfile,
  type OperationListResult,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the Managed Clusters RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-managedclusters-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-08-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const resourceNameSchema = z
  .string()
  .min(1)
  .max(63)
  .describe("The name of the managed cluster resource");

const agentPoolNameSchema = z.string().min(1).describe("The name of the agent pool");

const roleNameSchema = z
  .string()
  .min(1)
  .describe('The name of the role for the managed cluster accessProfile resource, e.g. "clusterUser"');

const subscriptionScopedSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const agentPoolScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    agentPoolName: agentPoolNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accessProfileSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    roleName: roleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const tagsSchema = z.record(z.string()).describe("Resource tags as a string map");

const sshPublicKeySchema = z.object({ keyData: z.string().optional() }).strict();

const linuxProfileSchema = z
  .object({
    adminUsername: z.string().optional(),
    ssh: z
      .object({ publicKeys: z.array(sshPublicKeySchema).optional() })
      .strict()
      .optional(),
  })
  .strict();

const networkProfileSchema = z
  .object({
    dnsServiceIP: z.string().optional(),
    dockerBridgeCidr: z.string().optional(),
    loadBalancerSku: z.enum(["standard", "basic"]).optional(),
    networkPlugin: z.enum(["azure", "kubenet"]).optional(),
    networkPolicy: z.enum(["calico", "azure"]).optional(),
    podCidr: z.string().optional(),
    serviceCidr: z.string().optional(),
    loadBalancerProfile: z
      .object({
        managedOutboundIPs: z.object({ count: z.number().int().optional() }).strict().optional(),
        effectiveOutboundIPs: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
        outboundIPs: z
          .object({ publicIPs: z.array(z.object({ id: z.string().optional() }).strict()).optional() })
          .strict()
          .optional(),
        outboundIPPrefixes: z
          .object({ publicIPPrefixes: z.array(z.object({ id: z.string().optional() }).strict()).optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const agentPoolProfilePropertiesSchema = z
  .object({
    availabilityZones: z.array(z.string()).optional(),
    count: z.number().int().optional(),
    enableAutoScaling: z.boolean().optional(),
    enableNodePublicIP: z.boolean().optional(),
    maxCount: z.number().int().optional(),
    maxPods: z.number().int().optional(),
    minCount: z.number().int().optional(),
    nodeTaints: z.array(z.string()).optional(),
    orchestratorVersion: z.string().optional(),
    osDiskSizeGB: z.number().int().optional(),
    osType: z.enum(["Linux", "Windows"]).optional(),
    provisioningState: z.string().optional(),
    scaleSetEvictionPolicy: z.enum(["Delete", "Deallocate"]).optional(),
    scaleSetPriority: z.enum(["Low", "Regular"]).optional(),
    type: z.enum(["VirtualMachineScaleSets", "AvailabilitySet"]).optional(),
    vmSize: z.string().optional(),
    vnetSubnetID: z.string().optional(),
  })
  .strict();

const agentPoolProfileSchema = agentPoolProfilePropertiesSchema
  .extend({ name: z.string().optional() })
  .strict();

const aadProfileSchema = z
  .object({
    clientAppID: z.string(),
    serverAppID: z.string(),
    serverAppSecret: z.string().optional(),
    tenantID: z.string().optional(),
  })
  .strict();

const servicePrincipalProfileSchema = z
  .object({ clientId: z.string(), secret: z.string().optional() })
  .strict();

const windowsProfileSchema = z
  .object({ adminPassword: z.string().optional(), adminUsername: z.string() })
  .strict();

const clusterPropertiesSchema = z
  .object({
    aadProfile: aadProfileSchema.optional(),
    addonProfiles: z.record(z.object({ config: z.record(z.string()).optional(), enabled: z.boolean() }).strict()).optional(),
    agentPoolProfiles: z.array(agentPoolProfileSchema).optional(),
    apiServerAccessProfile: z
      .object({
        authorizedIPRanges: z.array(z.string()).optional(),
        enablePrivateCluster: z.boolean().optional(),
      })
      .strict()
      .optional(),
    dnsPrefix: z.string().optional(),
    enablePodSecurityPolicy: z.boolean().optional(),
    enableRBAC: z.boolean().optional(),
    fqdn: z.string().optional(),
    kubernetesVersion: z.string().optional(),
    linuxProfile: linuxProfileSchema.optional(),
    maxAgentPools: z.number().int().optional(),
    networkProfile: networkProfileSchema.optional(),
    nodeResourceGroup: z.string().optional(),
    provisioningState: z.string().optional(),
    servicePrincipalProfile: servicePrincipalProfileSchema.optional(),
    windowsProfile: windowsProfileSchema.optional(),
  })
  .strict();

const managedClusterSchema = z
  .object({
    id: z.string().optional(),
    identity: z
      .object({
        principalId: z.string().optional(),
        tenantId: z.string().optional(),
        type: z.enum(["SystemAssigned", "None"]).optional(),
      })
      .strict()
      .optional(),
    location: z.string().describe("Resource location"),
    name: z.string().optional(),
    properties: clusterPropertiesSchema.optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
  })
  .strict();

const tagsObjectSchema = z.object({ tags: tagsSchema.optional() }).strict();

const agentPoolSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: agentPoolProfilePropertiesSchema.optional(),
    type: z.string().optional(),
  })
  .strict();

const createClusterSchema = clusterScopedSchema
  .extend({ body: managedClusterSchema })
  .strict();

const updateTagsSchema = clusterScopedSchema.extend({ body: tagsObjectSchema }).strict();

const createAgentPoolSchema = agentPoolScopedSchema.extend({ body: agentPoolSchema }).strict();

const resetAadProfileSchema = clusterScopedSchema.extend({ body: aadProfileSchema }).strict();

const resetServicePrincipalSchema = clusterScopedSchema
  .extend({ body: servicePrincipalProfileSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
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
      name: "operations_list",
      description:
        "Gets a list of Container Service operations from GET /providers/Microsoft.ContainerService/operations.",
      method: "GET",
      path: "/providers/Microsoft.ContainerService/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "managed_clusters_list",
      description:
        "Gets a list of managed clusters in the specified subscription from GET " +
        "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters",
      operationId: "ManagedClusters_List",
      inputSchema: subscriptionScopedSchema,
      handler: (input) =>
        run(subscriptionScopedSchema, input, async (parsed): Promise<ManagedClusterListResult> =>
          client.managedClustersList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_clusters_list_by_resource_group",
      description:
        "Lists managed clusters in the specified subscription and resource group from GET " +
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters",
      operationId: "ManagedClusters_ListByResourceGroup",
      inputSchema: resourceGroupScopedSchema,
      handler: (input) =>
        run(resourceGroupScopedSchema, input, async (parsed): Promise<ManagedClusterListResult> =>
          client.managedClustersListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_clusters_get",
      description: `Gets the details of a managed cluster from GET ${CLUSTER_PATH}.`,
      method: "GET",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_Get",
      inputSchema: clusterScopedSchema,
      handler: (input) =>
        run(clusterScopedSchema, input, async (parsed): Promise<ManagedCluster> =>
          client.managedClustersGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_clusters_create_or_update",
      description: `Creates or updates a managed cluster with PUT ${CLUSTER_PATH}.`,
      method: "PUT",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_CreateOrUpdate",
      inputSchema: createClusterSchema,
      handler: (input) =>
        run(createClusterSchema, input, async (parsed): Promise<ManagedCluster> =>
          client.managedClustersCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "managed_clusters_update_tags",
      description: `Updates a managed cluster with the specified tags using PATCH ${CLUSTER_PATH}.`,
      method: "PATCH",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<ManagedCluster> =>
          client.managedClustersUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as TagsObject,
          })
        ),
    },
    {
      name: "managed_clusters_delete",
      description: `Deletes a managed cluster with DELETE ${CLUSTER_PATH}.`,
      method: "DELETE",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_Delete",
      inputSchema: clusterScopedSchema,
      handler: (input) =>
        run(clusterScopedSchema, input, async (parsed): Promise<void> => {
          await client.managedClustersDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "managed_clusters_get_access_profile",
      description: `Gets the accessProfile for a role name from POST ${CLUSTER_PATH}/accessProfiles/{roleName}/listCredential.`,
      method: "POST",
      path: `${CLUSTER_PATH}/accessProfiles/{roleName}/listCredential`,
      operationId: "ManagedClusters_GetAccessProfile",
      inputSchema: accessProfileSchema,
      handler: (input) =>
        run(accessProfileSchema, input, async (parsed): Promise<ManagedClusterAccessProfile> =>
          client.managedClustersGetAccessProfile({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            roleName: parsed.roleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "agent_pools_list",
      description: `Gets a list of agent pools in a managed cluster from GET ${CLUSTER_PATH}/agentPools.`,
      method: "GET",
      path: `${CLUSTER_PATH}/agentPools`,
      operationId: "AgentPools_List",
      inputSchema: clusterScopedSchema,
      handler: (input) =>
        run(clusterScopedSchema, input, async (parsed): Promise<AgentPoolListResult> =>
          client.agentPoolsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "agent_pools_get",
      description: `Gets the details of an agent pool from GET ${CLUSTER_PATH}/agentPools/{agentPoolName}.`,
      method: "GET",
      path: `${CLUSTER_PATH}/agentPools/{agentPoolName}`,
      operationId: "AgentPools_Get",
      inputSchema: agentPoolScopedSchema,
      handler: (input) =>
        run(agentPoolScopedSchema, input, async (parsed): Promise<AgentPool> =>
          client.agentPoolsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            agentPoolName: parsed.agentPoolName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "agent_pools_create_or_update",
      description: `Creates or updates an agent pool with PUT ${CLUSTER_PATH}/agentPools/{agentPoolName}.`,
      method: "PUT",
      path: `${CLUSTER_PATH}/agentPools/{agentPoolName}`,
      operationId: "AgentPools_CreateOrUpdate",
      inputSchema: createAgentPoolSchema,
      handler: (input) =>
        run(createAgentPoolSchema, input, async (parsed): Promise<AgentPool> =>
          client.agentPoolsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            agentPoolName: parsed.agentPoolName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "agent_pools_delete",
      description: `Deletes an agent pool with DELETE ${CLUSTER_PATH}/agentPools/{agentPoolName}.`,
      method: "DELETE",
      path: `${CLUSTER_PATH}/agentPools/{agentPoolName}`,
      operationId: "AgentPools_Delete",
      inputSchema: agentPoolScopedSchema,
      handler: (input) =>
        run(agentPoolScopedSchema, input, async (parsed): Promise<void> => {
          await client.agentPoolsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            agentPoolName: parsed.agentPoolName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "agent_pools_get_upgrade_profile",
      description: `Gets the upgrade profile of an agent pool from GET ${CLUSTER_PATH}/agentPools/{agentPoolName}/upgradeProfiles/default.`,
      method: "GET",
      path: `${CLUSTER_PATH}/agentPools/{agentPoolName}/upgradeProfiles/default`,
      operationId: "AgentPools_GetUpgradeProfile",
      inputSchema: agentPoolScopedSchema,
      handler: (input) =>
        run(agentPoolScopedSchema, input, async (parsed): Promise<AgentPoolUpgradeProfile> =>
          client.agentPoolsGetUpgradeProfile({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            agentPoolName: parsed.agentPoolName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "agent_pools_get_available_agent_pool_versions",
      description: `Gets a list of supported versions for an agent pool from GET ${CLUSTER_PATH}/availableAgentPoolVersions.`,
      method: "GET",
      path: `${CLUSTER_PATH}/availableAgentPoolVersions`,
      operationId: "AgentPools_GetAvailableAgentPoolVersions",
      inputSchema: clusterScopedSchema,
      handler: (input) =>
        run(clusterScopedSchema, input, async (parsed): Promise<AgentPoolAvailableVersions> =>
          client.agentPoolsGetAvailableAgentPoolVersions({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_clusters_list_cluster_admin_credentials",
      description: `Gets the cluster admin credential from POST ${CLUSTER_PATH}/listClusterAdminCredential.`,
      method: "POST",
      path: `${CLUSTER_PATH}/listClusterAdminCredential`,
      operationId: "ManagedClusters_ListClusterAdminCredentials",
      inputSchema: clusterScopedSchema,
      handler: (input) =>
        run(clusterScopedSchema, input, async (parsed): Promise<CredentialResults> =>
          client.managedClustersListClusterAdminCredentials({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_clusters_list_cluster_user_credentials",
      description: `Gets the cluster user credential from POST ${CLUSTER_PATH}/listClusterUserCredential.`,
      method: "POST",
      path: `${CLUSTER_PATH}/listClusterUserCredential`,
      operationId: "ManagedClusters_ListClusterUserCredentials",
      inputSchema: clusterScopedSchema,
      handler: (input) =>
        run(clusterScopedSchema, input, async (parsed): Promise<CredentialResults> =>
          client.managedClustersListClusterUserCredentials({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_clusters_reset_aad_profile",
      description: `Updates the AAD profile of a managed cluster with POST ${CLUSTER_PATH}/resetAADProfile.`,
      method: "POST",
      path: `${CLUSTER_PATH}/resetAADProfile`,
      operationId: "ManagedClusters_ResetAADProfile",
      inputSchema: resetAadProfileSchema,
      handler: (input) =>
        run(resetAadProfileSchema, input, async (parsed): Promise<void> => {
          await client.managedClustersResetAADProfile({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as ManagedClusterAADProfile,
          });
        }),
    },
    {
      name: "managed_clusters_reset_service_principal_profile",
      description: `Updates the service principal profile of a managed cluster with POST ${CLUSTER_PATH}/resetServicePrincipalProfile.`,
      method: "POST",
      path: `${CLUSTER_PATH}/resetServicePrincipalProfile`,
      operationId: "ManagedClusters_ResetServicePrincipalProfile",
      inputSchema: resetServicePrincipalSchema,
      handler: (input) =>
        run(resetServicePrincipalSchema, input, async (parsed): Promise<void> => {
          await client.managedClustersResetServicePrincipalProfile({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as ManagedClusterServicePrincipalProfile,
          });
        }),
    },
    {
      name: "managed_clusters_rotate_cluster_certificates",
      description: `Rotates the certificates of a managed cluster with POST ${CLUSTER_PATH}/rotateClusterCertificates.`,
      method: "POST",
      path: `${CLUSTER_PATH}/rotateClusterCertificates`,
      operationId: "ManagedClusters_RotateClusterCertificates",
      inputSchema: clusterScopedSchema,
      handler: (input) =>
        run(clusterScopedSchema, input, async (parsed): Promise<void> => {
          await client.managedClustersRotateClusterCertificates({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "managed_clusters_get_upgrade_profile",
      description: `Gets the upgrade profile of a managed cluster from GET ${CLUSTER_PATH}/upgradeProfiles/default.`,
      method: "GET",
      path: `${CLUSTER_PATH}/upgradeProfiles/default`,
      operationId: "ManagedClusters_GetUpgradeProfile",
      inputSchema: clusterScopedSchema,
      handler: (input) =>
        run(clusterScopedSchema, input, async (parsed): Promise<ManagedClusterUpgradeProfile> =>
          client.managedClustersGetUpgradeProfile({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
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
