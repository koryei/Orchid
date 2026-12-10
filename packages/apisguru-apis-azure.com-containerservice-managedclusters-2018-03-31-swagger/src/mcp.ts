import { z } from "zod";
import { ApiError, OrchidClient } from "./client";
import type {
  CredentialResults,
  ManagedCluster,
  ManagedClusterAccessProfile,
  ManagedClusterListResult,
  ManagedClusterUpgradeProfile,
  OperationListResult,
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

/** Semantic MCP server exposing every operation of the managed clusters RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-managedclusters-2018-03-31-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ContainerService/operations";
const SUBSCRIPTION_CLUSTERS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters";
const GROUP_CLUSTERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters";
const CLUSTER_PATH = `${GROUP_CLUSTERS_PATH}/{resourceName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-03-31");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const resourceNameSchema = z.string().min(1).describe("The name of the managed cluster resource");

const roleNameSchema = z
  .string()
  .min(1)
  .describe("The name of the role for the managed cluster accessProfile resource");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const servicePrincipalProfileSchema = z
  .object({
    clientId: z.string().min(1).describe("The ID for the service principal"),
    secret: z.string().optional().describe("The secret password associated with the service principal"),
  })
  .strict();

const aadProfileSchema = z
  .object({
    clientAppID: z.string().min(1).describe("The client AAD application ID"),
    serverAppID: z.string().min(1).describe("The server AAD application ID"),
    serverAppSecret: z.string().optional().describe("The server AAD application secret"),
    tenantID: z.string().optional().describe("The AAD tenant ID to use for authentication"),
  })
  .strict();

const agentPoolProfileSchema = z
  .object({
    count: z.number().int().min(1).max(100).optional().describe("Number of agents (VMs) hosting containers"),
    maxPods: z.number().int().optional().describe("Maximum number of pods that can run on a node"),
    name: z.string().min(1).describe("Unique name of the agent pool profile"),
    osDiskSizeGB: z.number().int().min(0).max(1023).optional().describe("OS disk size in GB"),
    osType: z.enum(["Linux", "Windows"]).optional().describe("OS type of the pool machines"),
    storageProfile: z
      .enum(["StorageAccount", "ManagedDisks"])
      .optional()
      .describe("Storage profile of the pool machines"),
    vmSize: z.string().min(1).describe("Size of agent VMs"),
    vnetSubnetID: z.string().optional().describe("VNet subnet identifier"),
  })
  .strict();

const linuxProfileSchema = z
  .object({
    adminUsername: z.string().min(1).describe("The administrator username to use for Linux VMs"),
    ssh: z
      .object({
        publicKeys: z
          .array(
            z
              .object({ keyData: z.string().min(1).describe("Certificate public key in PEM format") })
              .strict()
          )
          .min(1)
          .describe("SSH public keys"),
      })
      .strict(),
  })
  .strict();

const networkProfileSchema = z
  .object({
    dnsServiceIP: z.string().optional().describe("IP address assigned to the Kubernetes DNS service"),
    dockerBridgeCidr: z.string().optional().describe("CIDR notation IP range assigned to the Docker bridge"),
    networkPlugin: z.enum(["azure", "kubenet"]).optional().describe("Network plugin"),
    networkPolicy: z.enum(["calico"]).optional().describe("Network policy"),
    podCidr: z.string().optional().describe("CIDR notation IP range from which to assign pod IPs"),
    serviceCidr: z.string().optional().describe("CIDR notation IP range from which to assign service IPs"),
  })
  .strict();

const clusterPropertiesSchema = z
  .object({
    aadProfile: aadProfileSchema.optional(),
    addonProfiles: z
      .record(
        z
          .object({
            config: z.record(z.string()).optional().describe("Key-value pairs for configuring an add-on"),
            enabled: z.boolean().describe("Whether the add-on is enabled or not"),
          })
          .strict()
      )
      .optional()
      .describe("Profile of managed cluster add-on"),
    agentPoolProfiles: z.array(agentPoolProfileSchema).optional().describe("Properties of the agent pool"),
    dnsPrefix: z.string().optional().describe("DNS prefix specified when creating the managed cluster"),
    enableRBAC: z.boolean().optional().describe("Whether to enable Kubernetes Role-Based Access Control"),
    kubernetesVersion: z.string().optional().describe("Version of Kubernetes"),
    linuxProfile: linuxProfileSchema.optional(),
    networkProfile: networkProfileSchema.optional(),
    servicePrincipalProfile: servicePrincipalProfileSchema.optional(),
  })
  .strict();

const managedClusterSchema = z
  .object({
    id: z.string().optional().describe("Resource Id"),
    location: z.string().min(1).describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type"),
    properties: clusterPropertiesSchema.optional(),
  })
  .strict();

const tagsObjectSchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
    body: managedClusterSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
    body: tagsObjectSchema,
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

const resetAadProfileSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
    body: aadProfileSchema,
  })
  .strict();

const resetServicePrincipalSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
    body: servicePrincipalProfileSchema,
  })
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: `Gets a list of compute operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(
          operationsListSchema,
          input,
          async (parsed): Promise<OperationListResult> =>
            client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "managed_clusters_list",
      description:
        "Gets a list of managed clusters in the specified subscription. The operation returns properties of " +
        `each managed cluster from GET ${SUBSCRIPTION_CLUSTERS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_CLUSTERS_PATH,
      operationId: "ManagedClusters_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ManagedClusterListResult> =>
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
        `${GROUP_CLUSTERS_PATH}.`,
      method: "GET",
      path: GROUP_CLUSTERS_PATH,
      operationId: "ManagedClusters_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<ManagedClusterListResult> =>
            client.managedClustersListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "managed_clusters_get",
      description:
        "Gets the details of the managed cluster with a specified resource group and name from GET " +
        `${CLUSTER_PATH}.`,
      method: "GET",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_Get",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(
          clusterSchema,
          input,
          async (parsed): Promise<ManagedCluster> =>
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
      description:
        "Creates or updates a managed cluster with the specified configuration for agents and Kubernetes " +
        `version from PUT ${CLUSTER_PATH}.`,
      method: "PUT",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ManagedCluster> =>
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
      description: `Updates a managed cluster with the specified tags from PATCH ${CLUSTER_PATH}.`,
      method: "PATCH",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<ManagedCluster> =>
            client.managedClustersUpdateTags({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "managed_clusters_delete",
      description:
        "Deletes the managed cluster with a specified resource group and name from DELETE " +
        `${CLUSTER_PATH}.`,
      method: "DELETE",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_Delete",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(
          clusterSchema,
          input,
          async (parsed): Promise<void> =>
            client.managedClustersDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "managed_clusters_get_access_profile",
      description:
        "Gets the accessProfile for the specified role name of the managed cluster from POST " +
        `${CLUSTER_PATH}/accessProfiles/{roleName}/listCredential.`,
      method: "POST",
      path: `${CLUSTER_PATH}/accessProfiles/{roleName}/listCredential`,
      operationId: "ManagedClusters_GetAccessProfile",
      inputSchema: accessProfileSchema,
      handler: (input) =>
        run(
          accessProfileSchema,
          input,
          async (parsed): Promise<ManagedClusterAccessProfile> =>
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
      name: "managed_clusters_list_cluster_admin_credentials",
      description:
        "Gets cluster admin credential of the managed cluster from POST " +
        `${CLUSTER_PATH}/listClusterAdminCredential.`,
      method: "POST",
      path: `${CLUSTER_PATH}/listClusterAdminCredential`,
      operationId: "ManagedClusters_ListClusterAdminCredentials",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(
          clusterSchema,
          input,
          async (parsed): Promise<CredentialResults> =>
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
      description:
        "Gets cluster user credential of the managed cluster from POST " +
        `${CLUSTER_PATH}/listClusterUserCredential.`,
      method: "POST",
      path: `${CLUSTER_PATH}/listClusterUserCredential`,
      operationId: "ManagedClusters_ListClusterUserCredentials",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(
          clusterSchema,
          input,
          async (parsed): Promise<CredentialResults> =>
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
      description: `Updates the AAD Profile for a managed cluster from POST ${CLUSTER_PATH}/resetAADProfile.`,
      method: "POST",
      path: `${CLUSTER_PATH}/resetAADProfile`,
      operationId: "ManagedClusters_ResetAADProfile",
      inputSchema: resetAadProfileSchema,
      handler: (input) =>
        run(
          resetAadProfileSchema,
          input,
          async (parsed): Promise<void> =>
            client.managedClustersResetAADProfile({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "managed_clusters_reset_service_principal_profile",
      description:
        "Updates the service principal Profile for a managed cluster from POST " +
        `${CLUSTER_PATH}/resetServicePrincipalProfile.`,
      method: "POST",
      path: `${CLUSTER_PATH}/resetServicePrincipalProfile`,
      operationId: "ManagedClusters_ResetServicePrincipalProfile",
      inputSchema: resetServicePrincipalSchema,
      handler: (input) =>
        run(
          resetServicePrincipalSchema,
          input,
          async (parsed): Promise<void> =>
            client.managedClustersResetServicePrincipalProfile({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "managed_clusters_get_upgrade_profile",
      description:
        "Gets the details of the upgrade profile for a managed cluster from GET " +
        `${CLUSTER_PATH}/upgradeProfiles/default.`,
      method: "GET",
      path: `${CLUSTER_PATH}/upgradeProfiles/default`,
      operationId: "ManagedClusters_GetUpgradeProfile",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(
          clusterSchema,
          input,
          async (parsed): Promise<ManagedClusterUpgradeProfile> =>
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
