import { z } from "zod";
import {
  ContainerServiceClient,
  type ClientOptions,
  type ManagedClusterAADProfile,
  type ManagedClusterServicePrincipalProfile,
} from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the managed cluster.");
const resourceName = z
  .string()
  .min(1)
  .max(63)
  .describe("The name of the managed cluster resource.");
const agentPoolName = z.string().min(1).describe("The name of the agent pool.");
const roleName = z.string().min(1).describe("The name of the role for the managed cluster access profile.");
const tags = z.record(z.string()).describe("Resource tags as a string-to-string map.");

const managedClusterScope = z.object({ subscriptionId, resourceGroupName, resourceName }).strict();
const agentPoolScope = z.object({ subscriptionId, resourceGroupName, resourceName, agentPoolName }).strict();

const managedClusterIdentitySchema = z
  .object({
    type: z
      .enum(["SystemAssigned", "None"])
      .optional()
      .describe("The type of identity used for the managed cluster."),
  })
  .strict();

const managedClusterBody = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: tags.optional(),
    identity: managedClusterIdentitySchema.optional().describe("Identity for the managed cluster."),
    properties: z
      .record(z.unknown())
      .optional()
      .describe("Properties of the managed cluster (dnsPrefix, agentPoolProfiles, kubernetesVersion, ...)."),
  })
  .strict();

const agentPoolBody = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: tags.optional(),
    properties: z
      .record(z.unknown())
      .optional()
      .describe("Agent pool properties (vmSize, count, orchestratorVersion, osType, ...)."),
  })
  .strict();

const tagsObjectBody = z.object({ tags: tags.optional() }).strict();

const aadProfileBody = z
  .object({
    clientAppID: z.string().min(1).describe("The client AAD application ID."),
    serverAppID: z.string().min(1).describe("The server AAD application ID."),
    serverAppSecret: z.string().optional().describe("The server AAD application secret."),
    tenantID: z.string().optional().describe("The AAD tenant ID to use for authentication."),
  })
  .strict();

const servicePrincipalProfileBody = z
  .object({
    clientId: z.string().min(1).describe("The ID for the service principal."),
    secret: z.string().optional().describe("The secret password associated with the service principal."),
  })
  .strict();

export const OperationsListInput = z.object({}).strict();
export const ManagedClustersListInput = z.object({ subscriptionId }).strict();
export const ManagedClustersListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const ManagedClustersGetInput = managedClusterScope;
export const ManagedClustersDeleteInput = managedClusterScope;
export const ManagedClustersCreateOrUpdateInput = managedClusterScope
  .extend({ body: managedClusterBody.describe("Parameters supplied to the Create or Update Managed Cluster operation.") })
  .strict();
export const ManagedClustersUpdateTagsInput = managedClusterScope
  .extend({ body: tagsObjectBody.describe("Parameters supplied to the Update Managed Cluster Tags operation.") })
  .strict();
export const ManagedClustersGetAccessProfileInput = managedClusterScope.extend({ roleName }).strict();
export const ManagedClustersListClusterAdminCredentialInput = managedClusterScope;
export const ManagedClustersListClusterUserCredentialInput = managedClusterScope;
export const ManagedClustersResetAadProfileInput = managedClusterScope
  .extend({ body: aadProfileBody.describe("Parameters supplied to the Reset AAD Profile operation.") })
  .strict();
export const ManagedClustersResetServicePrincipalProfileInput = managedClusterScope
  .extend({
    body: servicePrincipalProfileBody.describe("Parameters supplied to the Reset Service Principal Profile operation."),
  })
  .strict();
export const ManagedClustersGetUpgradeProfileInput = managedClusterScope;
export const AgentPoolsListInput = managedClusterScope;
export const AgentPoolsGetInput = agentPoolScope;
export const AgentPoolsDeleteInput = agentPoolScope;
export const AgentPoolsCreateOrUpdateInput = agentPoolScope
  .extend({ body: agentPoolBody.describe("Parameters supplied to the Create or Update Agent Pool operation.") })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const MANAGED_CLUSTERS_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client: ContainerServiceClient = new ContainerServiceClient(options);
  return [
    {
      name: "containerservice_operations_list",
      description: "Gets a list of Container Service operations.",
      method: "GET",
      path: "/providers/Microsoft.ContainerService/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "containerservice_managed_clusters_list",
      description: "Gets a list of managed clusters in the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters",
      operationId: "ManagedClusters_List",
      inputSchema: ManagedClustersListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersListInput.parse(input);
        return client.listManagedClusters(parsed);
      },
    },
    {
      name: "containerservice_managed_clusters_list_by_resource_group",
      description: "Lists managed clusters in the specified subscription and resource group.",
      method: "GET",
      path: MANAGED_CLUSTERS_PREFIX,
      operationId: "ManagedClusters_ListByResourceGroup",
      inputSchema: ManagedClustersListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersListByResourceGroupInput.parse(input);
        return client.listManagedClustersByResourceGroup(parsed);
      },
    },
    {
      name: "containerservice_managed_clusters_get",
      description: "Gets the details of the managed cluster with a specified resource group and name.",
      method: "GET",
      path: `${MANAGED_CLUSTERS_PREFIX}/{resourceName}`,
      operationId: "ManagedClusters_Get",
      inputSchema: ManagedClustersGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersGetInput.parse(input);
        return client.getManagedCluster(parsed);
      },
    },
    {
      name: "containerservice_managed_clusters_create_or_update",
      description:
        "Creates or updates a managed cluster with the specified configuration for agents and Kubernetes version.",
      method: "PUT",
      path: `${MANAGED_CLUSTERS_PREFIX}/{resourceName}`,
      operationId: "ManagedClusters_CreateOrUpdate",
      inputSchema: ManagedClustersCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersCreateOrUpdateInput.parse(input);
        return client.createOrUpdateManagedCluster(parsed as Parameters<ContainerServiceClient["createOrUpdateManagedCluster"]>[0]);
      },
    },
    {
      name: "containerservice_managed_clusters_update_tags",
      description: "Updates tags on a managed cluster.",
      method: "PATCH",
      path: `${MANAGED_CLUSTERS_PREFIX}/{resourceName}`,
      operationId: "ManagedClusters_UpdateTags",
      inputSchema: ManagedClustersUpdateTagsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersUpdateTagsInput.parse(input);
        return client.updateManagedClusterTags(
          parsed as Parameters<ContainerServiceClient["updateManagedClusterTags"]>[0]
        );
      },
    },
    {
      name: "containerservice_managed_clusters_delete",
      description: "Deletes the managed cluster with a specified resource group and name.",
      method: "DELETE",
      path: `${MANAGED_CLUSTERS_PREFIX}/{resourceName}`,
      operationId: "ManagedClusters_Delete",
      inputSchema: ManagedClustersDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersDeleteInput.parse(input);
        await client.deleteManagedCluster(parsed);
        return { deleted: true };
      },
    },
    {
      name: "containerservice_managed_clusters_get_access_profile",
      description: "Gets the access profile for the specified role name of the managed cluster.",
      method: "POST",
      path: `${MANAGED_CLUSTERS_PREFIX}/{resourceName}/accessProfiles/{roleName}/listCredential`,
      operationId: "ManagedClusters_GetAccessProfile",
      inputSchema: ManagedClustersGetAccessProfileInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersGetAccessProfileInput.parse(input);
        return client.getAccessProfile(parsed);
      },
    },
    {
      name: "containerservice_agent_pools_list",
      description: "Gets a list of agent pools in the specified managed cluster.",
      method: "GET",
      path: `${MANAGED_CLUSTERS_PREFIX}/{resourceName}/agentPools`,
      operationId: "AgentPools_List",
      inputSchema: AgentPoolsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AgentPoolsListInput.parse(input);
        return client.listAgentPools(parsed);
      },
    },
    {
      name: "containerservice_agent_pools_get",
      description: "Gets the details of the agent pool by managed cluster and resource group.",
      method: "GET",
      path: `${MANAGED_CLUSTERS_PREFIX}/{resourceName}/agentPools/{agentPoolName}`,
      operationId: "AgentPools_Get",
      inputSchema: AgentPoolsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AgentPoolsGetInput.parse(input);
        return client.getAgentPool(parsed);
      },
    },
    {
      name: "containerservice_agent_pools_create_or_update",
      description: "Creates or updates an agent pool in the specified managed cluster.",
      method: "PUT",
      path: `${MANAGED_CLUSTERS_PREFIX}/{resourceName}/agentPools/{agentPoolName}`,
      operationId: "AgentPools_CreateOrUpdate",
      inputSchema: AgentPoolsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AgentPoolsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateAgentPool(
          parsed as Parameters<ContainerServiceClient["createOrUpdateAgentPool"]>[0]
        );
      },
    },
    {
      name: "containerservice_agent_pools_delete",
      description: "Deletes the agent pool in the specified managed cluster.",
      method: "DELETE",
      path: `${MANAGED_CLUSTERS_PREFIX}/{resourceName}/agentPools/{agentPoolName}`,
      operationId: "AgentPools_Delete",
      inputSchema: AgentPoolsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AgentPoolsDeleteInput.parse(input);
        await client.deleteAgentPool(parsed);
        return { deleted: true };
      },
    },
    {
      name: "containerservice_managed_clusters_list_cluster_admin_credential",
      description: "Gets cluster admin credential of the managed cluster.",
      method: "POST",
      path: `${MANAGED_CLUSTERS_PREFIX}/{resourceName}/listClusterAdminCredential`,
      operationId: "ManagedClusters_ListClusterAdminCredentials",
      inputSchema: ManagedClustersListClusterAdminCredentialInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersListClusterAdminCredentialInput.parse(input);
        return client.listClusterAdminCredentials(parsed);
      },
    },
    {
      name: "containerservice_managed_clusters_list_cluster_user_credential",
      description: "Gets cluster user credential of the managed cluster.",
      method: "POST",
      path: `${MANAGED_CLUSTERS_PREFIX}/{resourceName}/listClusterUserCredential`,
      operationId: "ManagedClusters_ListClusterUserCredentials",
      inputSchema: ManagedClustersListClusterUserCredentialInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersListClusterUserCredentialInput.parse(input);
        return client.listClusterUserCredentials(parsed);
      },
    },
    {
      name: "containerservice_managed_clusters_reset_aad_profile",
      description: "Updates the AAD profile for a managed cluster.",
      method: "POST",
      path: `${MANAGED_CLUSTERS_PREFIX}/{resourceName}/resetAADProfile`,
      operationId: "ManagedClusters_ResetAADProfile",
      inputSchema: ManagedClustersResetAadProfileInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersResetAadProfileInput.parse(input);
        await client.resetAadProfile({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          resourceName: parsed.resourceName,
          body: parsed.body as ManagedClusterAADProfile,
        });
        return { accepted: true };
      },
    },
    {
      name: "containerservice_managed_clusters_reset_service_principal_profile",
      description: "Updates the service principal profile for a managed cluster.",
      method: "POST",
      path: `${MANAGED_CLUSTERS_PREFIX}/{resourceName}/resetServicePrincipalProfile`,
      operationId: "ManagedClusters_ResetServicePrincipalProfile",
      inputSchema: ManagedClustersResetServicePrincipalProfileInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersResetServicePrincipalProfileInput.parse(input);
        await client.resetServicePrincipalProfile({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          resourceName: parsed.resourceName,
          body: parsed.body as ManagedClusterServicePrincipalProfile,
        });
        return { accepted: true };
      },
    },
    {
      name: "containerservice_managed_clusters_get_upgrade_profile",
      description: "Gets the details of the upgrade profile for a managed cluster.",
      method: "GET",
      path: `${MANAGED_CLUSTERS_PREFIX}/{resourceName}/upgradeProfiles/default`,
      operationId: "ManagedClusters_GetUpgradeProfile",
      inputSchema: ManagedClustersGetUpgradeProfileInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersGetUpgradeProfileInput.parse(input);
        return client.getUpgradeProfile(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
