import { z } from "zod";
import { ManagedClustersClient, type ClientOptions } from "./client.js";

const agentPoolProfileSchema = z
  .object({
    count: z.number().int().min(1).max(100).optional().describe("Number of agents (VMs) hosting containers."),
    dnsPrefix: z.string().optional().describe("DNS prefix used to create the FQDN for the agent pool."),
    name: z.string().min(1).describe("Unique name of the agent pool profile."),
    osDiskSizeGB: z.number().int().min(0).max(1023).optional().describe("OS disk size in GB."),
    osType: z.enum(["Linux", "Windows"]).optional().describe("OS type of the agent pool."),
    ports: z.array(z.number().int().min(1).max(65535)).optional().describe("Ports exposed on this agent pool."),
    storageProfile: z.enum(["StorageAccount", "ManagedDisks"]).optional().describe("Storage profile of the pool."),
    vmSize: z.string().min(1).describe("Size of agent VMs."),
    vnetSubnetID: z.string().optional().describe("VNet subnet identifier."),
  })
  .strict();

const sshPublicKeySchema = z.object({ keyData: z.string().min(1) }).strict();

const linuxProfileSchema = z
  .object({
    adminUsername: z.string().min(1).describe("Administrator username for Linux VMs."),
    ssh: z
      .object({ publicKeys: z.array(sshPublicKeySchema).min(1) })
      .strict()
      .describe("SSH configuration for Linux-based VMs."),
  })
  .strict();

const keyVaultSecretRefSchema = z
  .object({
    secretName: z.string().min(1),
    vaultID: z.string().min(1),
    version: z.string().optional(),
  })
  .strict();

const servicePrincipalProfileSchema = z
  .object({
    clientId: z.string().min(1).describe("The ID for the service principal."),
    keyVaultSecretRef: keyVaultSecretRefSchema.optional(),
    secret: z.string().optional().describe("The secret password associated with the service principal."),
  })
  .strict();

const managedClusterPropertiesSchema = z
  .object({
    agentPoolProfiles: z.array(agentPoolProfileSchema).optional(),
    dnsPrefix: z.string().optional(),
    kubernetesVersion: z.string().optional(),
    linuxProfile: linuxProfileSchema.optional(),
    servicePrincipalProfile: servicePrincipalProfileSchema.optional(),
  })
  .strict();

const managedClusterSchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: z.record(z.string()).optional(),
    properties: managedClusterPropertiesSchema.optional(),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const resourceName = z.string().min(1).describe("The name of the managed cluster resource.");
const roleName = z.string().min(1).describe("The name of the role for the managed cluster access profile.");

export const ManagedClustersListInput = z.object({ subscriptionId }).strict();
export const ManagedClustersListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const ManagedClustersDeleteInput = z.object({ subscriptionId, resourceGroupName, resourceName }).strict();
export const ManagedClustersGetInput = z.object({ subscriptionId, resourceGroupName, resourceName }).strict();
export const ManagedClustersCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    resourceName,
    body: managedClusterSchema.describe("Parameters supplied to the Create or Update operation."),
  })
  .strict();
export const ManagedClustersGetAccessProfilesInput = z
  .object({ subscriptionId, resourceGroupName, resourceName, roleName })
  .strict();
export const ManagedClustersGetAccessProfileInput = z
  .object({ subscriptionId, resourceGroupName, resourceName, roleName })
  .strict();
export const ManagedClustersGetUpgradeProfileInput = z
  .object({ subscriptionId, resourceGroupName, resourceName })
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

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ManagedClustersClient(options);
  return [
    {
      name: "managed_clusters_list",
      description: "Gets a list of managed clusters in the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters",
      operationId: "ManagedClusters_List",
      inputSchema: ManagedClustersListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersListInput.parse(input);
        return client.list(parsed);
      },
    },
    {
      name: "managed_clusters_list_by_resource_group",
      description: "Lists managed clusters in the specified subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters",
      operationId: "ManagedClusters_ListByResourceGroup",
      inputSchema: ManagedClustersListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersListByResourceGroupInput.parse(input);
        return client.listByResourceGroup(parsed);
      },
    },
    {
      name: "managed_clusters_delete",
      description: "Deletes the managed cluster with a specified resource group and name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
      operationId: "ManagedClusters_Delete",
      inputSchema: ManagedClustersDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersDeleteInput.parse(input);
        await client.delete(parsed);
        return { deleted: true };
      },
    },
    {
      name: "managed_clusters_get",
      description: "Gets the details of the managed cluster with a specified resource group and name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
      operationId: "ManagedClusters_Get",
      inputSchema: ManagedClustersGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersGetInput.parse(input);
        return client.get(parsed);
      },
    },
    {
      name: "managed_clusters_create_or_update",
      description: "Creates or updates a managed cluster with the specified configuration.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
      operationId: "ManagedClusters_CreateOrUpdate",
      inputSchema: ManagedClustersCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersCreateOrUpdateInput.parse(input);
        return client.createOrUpdate(parsed);
      },
    },
    {
      name: "managed_clusters_get_access_profiles",
      description: "Gets the deprecated access profile of a managed cluster for a role name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}",
      operationId: "ManagedClusters_GetAccessProfiles",
      inputSchema: ManagedClustersGetAccessProfilesInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersGetAccessProfilesInput.parse(input);
        return client.getAccessProfiles(parsed);
      },
    },
    {
      name: "managed_clusters_get_access_profile",
      description: "Gets the accessProfile for the specified role name of the managed cluster.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential",
      operationId: "ManagedClusters_GetAccessProfile",
      inputSchema: ManagedClustersGetAccessProfileInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagedClustersGetAccessProfileInput.parse(input);
        return client.getAccessProfile(parsed);
      },
    },
    {
      name: "managed_clusters_get_upgrade_profile",
      description: "Gets the details of the upgrade profile for a managed cluster.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/upgradeProfiles/default",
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
