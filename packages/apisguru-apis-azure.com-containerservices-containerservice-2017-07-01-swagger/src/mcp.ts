import { z } from "zod";
import { ContainerServiceClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("Subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const containerServiceName = z
  .string()
  .min(1)
  .describe("The name of the container service in the specified subscription and resource group.");

const osTypeSchema = z.enum(["Linux", "Windows"]).describe("OsType to be used to specify os type.");
const storageProfileSchema = z
  .enum(["StorageAccount", "ManagedDisks"])
  .describe("Storage profile specifies what kind of storage used.");
const orchestratorTypeSchema = z
  .enum(["Kubernetes", "Swarm", "DCOS", "DockerCE", "Custom"])
  .describe("The orchestrator to use to manage container service cluster resources.");

const sshPublicKeySchema = z
  .object({ keyData: z.string().optional().describe("Certificate public key used to authenticate with VMs through SSH.") })
  .strict();

const sshConfigurationSchema = z
  .object({
    publicKeys: z
      .array(sshPublicKeySchema)
      .describe("The list of SSH public keys used to authenticate with Linux-based VMs."),
  })
  .strict();

const linuxProfileSchema = z
  .object({
    adminUsername: z.string().describe("The administrator username to use for Linux VMs."),
    ssh: sshConfigurationSchema.describe("SSH configuration for Linux-based VMs."),
  })
  .strict();

const windowsProfileSchema = z
  .object({
    adminPassword: z.string().describe("The administrator password to use for Windows VMs."),
    adminUsername: z.string().describe("The administrator username to use for Windows VMs."),
  })
  .strict();

const agentPoolProfileSchema = z
  .object({
    count: z.number().int().min(1).max(100).optional().describe("Number of agents (VMs) to host docker containers."),
    dnsPrefix: z.string().optional().describe("DNS prefix to be used to create the FQDN for the agent pool."),
    fqdn: z.string().optional().describe("FQDN for the agent pool."),
    name: z.string().describe("Unique name of the agent pool profile."),
    osDiskSizeGB: z.number().int().min(0).max(1023).optional().describe("OS Disk Size in GB."),
    osType: osTypeSchema.optional(),
    ports: z.array(z.number().int().min(1).max(65535)).optional().describe("Ports number array used to expose on this agent pool."),
    storageProfile: storageProfileSchema.optional(),
    vmSize: z.string().describe("Size of agent VMs."),
    vnetSubnetID: z.string().optional().describe("VNet SubnetID specifies the VNet's subnet identifier."),
  })
  .strict();

const masterProfileSchema = z
  .object({
    count: z
      .union([z.literal(1), z.literal(3), z.literal(5)])
      .optional()
      .describe("Number of masters (VMs) in the container service cluster."),
    dnsPrefix: z.string().describe("DNS prefix to be used to create the FQDN for the master pool."),
    firstConsecutiveStaticIP: z.string().optional().describe("First static IP of the masters."),
    fqdn: z.string().optional().describe("FQDN for the master pool."),
    osDiskSizeGB: z.number().int().min(0).max(1023).optional().describe("OS Disk Size in GB."),
    storageProfile: storageProfileSchema.optional(),
    vmSize: z.string().describe("Size of master VMs."),
    vnetSubnetID: z.string().optional().describe("VNet SubnetID specifies the VNet's subnet identifier."),
  })
  .strict();

const orchestratorProfileSchema = z
  .object({
    orchestratorType: orchestratorTypeSchema,
    orchestratorVersion: z.string().optional().describe("The version of the orchestrator to use."),
  })
  .strict();

const customProfileSchema = z
  .object({ orchestrator: z.string().describe("The name of the custom orchestrator to use.") })
  .strict();

const vmDiagnosticsSchema = z
  .object({
    enabled: z.boolean().describe("Whether the VM diagnostic agent is provisioned on the VM."),
    storageUri: z.string().optional().describe("The URI of the storage account where diagnostics are stored."),
  })
  .strict();

const diagnosticsProfileSchema = z
  .object({ vmDiagnostics: vmDiagnosticsSchema.describe("Profile for diagnostics on the container service VMs.") })
  .strict();

const keyVaultSecretRefSchema = z
  .object({
    secretName: z.string().describe("The secret name."),
    vaultID: z.string().describe("Key vault identifier."),
    version: z.string().optional().describe("The secret version."),
  })
  .strict();

const servicePrincipalProfileSchema = z
  .object({
    clientId: z.string().describe("The ID for the service principal."),
    keyVaultSecretRef: keyVaultSecretRefSchema.optional(),
    secret: z.string().optional().describe("The secret password associated with the service principal in plain text."),
  })
  .strict();

const containerServicePropertiesSchema = z
  .object({
    agentPoolProfiles: z.array(agentPoolProfileSchema).optional().describe("Properties of the agent pool."),
    customProfile: customProfileSchema.optional(),
    diagnosticsProfile: diagnosticsProfileSchema.optional(),
    linuxProfile: linuxProfileSchema.describe("Profile for Linux VMs in the container service cluster."),
    masterProfile: masterProfileSchema.describe("Profile for the container service master."),
    orchestratorProfile: orchestratorProfileSchema.describe("Profile for the container service orchestrator."),
    provisioningState: z.string().optional().describe("The current deployment or provisioning state."),
    servicePrincipalProfile: servicePrincipalProfileSchema.optional(),
    windowsProfile: windowsProfileSchema.optional(),
  })
  .strict();

const containerServiceSchema = z
  .object({
    id: z.string().optional().describe("Resource Id"),
    location: z.string().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional().describe("Resource type"),
    properties: containerServicePropertiesSchema.optional().describe("Properties of the container service."),
  })
  .strict();

export const ContainerServicesListInput = z.object({ subscriptionId }).strict();

export const ContainerServicesListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();

export const ContainerServicesGetInput = z
  .object({ subscriptionId, resourceGroupName, containerServiceName })
  .strict();

export const ContainerServicesDeleteInput = z
  .object({ subscriptionId, resourceGroupName, containerServiceName })
  .strict();

export const ContainerServicesCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    containerServiceName,
    body: containerServiceSchema.describe("Parameters supplied to the Create or Update a Container Service operation."),
  })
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

const CONTAINER_SERVICES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices";
const ITEM_PATH = `${GROUP_PATH}/{containerServiceName}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ContainerServiceClient(options);
  return [
    {
      name: "containerservice_container_services_list",
      description: "Gets a list of container services in the specified subscription.",
      method: "GET",
      path: CONTAINER_SERVICES_PATH,
      operationId: "ContainerServices_List",
      inputSchema: ContainerServicesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ContainerServicesListInput.parse(input);
        return client.list(parsed);
      },
    },
    {
      name: "containerservice_container_services_list_by_resource_group",
      description: "Gets a list of container services in the specified subscription and resource group.",
      method: "GET",
      path: GROUP_PATH,
      operationId: "ContainerServices_ListByResourceGroup",
      inputSchema: ContainerServicesListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ContainerServicesListByResourceGroupInput.parse(input);
        return client.listByResourceGroup(parsed);
      },
    },
    {
      name: "containerservice_container_services_get",
      description: "Gets the properties of the specified container service.",
      method: "GET",
      path: ITEM_PATH,
      operationId: "ContainerServices_Get",
      inputSchema: ContainerServicesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ContainerServicesGetInput.parse(input);
        return client.get(parsed);
      },
    },
    {
      name: "containerservice_container_services_create_or_update",
      description: "Creates or updates a container service with the specified configuration of orchestrator, masters, and agents.",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "ContainerServices_CreateOrUpdate",
      inputSchema: ContainerServicesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ContainerServicesCreateOrUpdateInput.parse(input);
        return client.createOrUpdate(parsed);
      },
    },
    {
      name: "containerservice_container_services_delete",
      description: "Deletes the specified container service in the specified subscription and resource group.",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "ContainerServices_Delete",
      inputSchema: ContainerServicesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ContainerServicesDeleteInput.parse(input);
        await client.delete(parsed);
        return { deleted: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
