import { z } from "zod";
import {
  ApiError,
  ManagedClustersClient,
  type ClientOptions,
  type CloudError,
  type CredentialResults,
  type ManagedCluster,
  type ManagedClusterAccessProfile,
  type ManagedClusterListResult,
  type ManagedClusterUpgradeProfile,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the managed clusters API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-managedclusters-2018-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}";
const OPERATIONS_PATH = "/providers/Microsoft.ContainerService/operations";
const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters";
const LIST_GROUP_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version, defaults to 2018-08-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const resourceNameSchema = z.string().min(1).describe("The name of the managed cluster resource");

const tagsSchema = z.record(z.string()).describe("Resource tags as a string map");

const manageClusterBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        kubernetesVersion: z.string().optional(),
        dnsPrefix: z.string().optional(),
        enableRBAC: z.boolean().optional(),
        agentPoolProfiles: z
          .array(
            z
              .object({
                name: z.string(),
                count: z.number().int().min(1).max(100),
                vmSize: z.string(),
                osDiskSizeGB: z.number().int().min(0).max(1023).optional(),
                vnetSubnetID: z.string().optional(),
                maxPods: z.number().int().optional(),
                osType: z.enum(["Linux", "Windows"]).optional(),
                maxCount: z.number().int().optional(),
                minCount: z.number().int().optional(),
                enableAutoScaling: z.boolean().optional(),
                type: z.enum(["VirtualMachineScaleSets", "AvailabilitySet"]).optional(),
              })
              .strict()
          )
          .optional(),
        linuxProfile: z
          .object({
            adminUsername: z.string(),
            ssh: z.object({
              publicKeys: z.array(z.object({ keyData: z.string() }).strict()),
            }),
          })
          .strict()
          .optional(),
        servicePrincipalProfile: z
          .object({ clientId: z.string(), secret: z.string().optional() })
          .strict()
          .optional(),
        aadProfile: z
          .object({
            clientAppID: z.string(),
            serverAppID: z.string(),
            serverAppSecret: z.string().optional(),
            tenantID: z.string().optional(),
          })
          .strict()
          .optional(),
        networkProfile: z
          .object({
            networkPlugin: z.enum(["azure", "kubenet"]).optional(),
            networkPolicy: z.enum(["calico"]).optional(),
            podCidr: z.string().optional(),
            serviceCidr: z.string().optional(),
            dnsServiceIP: z.string().optional(),
            dockerBridgeCidr: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const operationsSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const groupListSchema = z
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

const clusterWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
    body: manageClusterBodySchema.describe("Parameters supplied to the operation"),
  })
  .strict();

const tagsBodySchema = z.object({ tags: tagsSchema.optional() }).strict();

const clusterWithTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
    body: tagsBodySchema.describe("Parameters supplied to the Update Managed Cluster Tags operation"),
  })
  .strict();

const accessProfileSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    roleName: z.string().min(1).describe("The name of the role for managed cluster accessProfile resource"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const aadProfileSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({
        clientAppID: z.string(),
        serverAppID: z.string(),
        serverAppSecret: z.string().optional(),
        tenantID: z.string().optional(),
      })
      .strict()
      .describe("Parameters supplied to the Reset AAD Profile operation"),
  })
  .strict();

const servicePrincipalProfileSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({ clientId: z.string(), secret: z.string().optional() })
      .strict()
      .describe("Parameters supplied to the Reset Service Principal Profile operation"),
  })
  .strict();

type OperationsInput = z.infer<typeof operationsSchema>;
type SubscriptionInput = z.infer<typeof subscriptionSchema>;
type GroupListInput = z.infer<typeof groupListSchema>;
type ClusterInput = z.infer<typeof clusterSchema>;
type ClusterWithBodyInput = z.infer<typeof clusterWithBodySchema>;
type ClusterWithTagsInput = z.infer<typeof clusterWithTagsSchema>;
type AccessProfileInput = z.infer<typeof accessProfileSchema>;
type AadProfileInput = z.infer<typeof aadProfileSchema>;
type ServicePrincipalInput = z.infer<typeof servicePrincipalProfileSchema>;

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

function cloudErrorText(body: unknown): string {
  const error = body as CloudError | undefined;
  const message = error?.error?.message;
  return typeof message === "string" ? message : "";
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  if (error instanceof ApiError) {
    const detail = cloudErrorText(error.body);
    const text = detail.length > 0 ? `${error.status}: ${error.message} (${detail})` : `${error.status}: ${error.message}`;
    return { content: [{ type: "text", text }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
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
export function createMcpTools(client: ManagedClustersClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: `Gets a list of compute operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed: OperationsInput): Promise<OperationListResult> =>
          client.listOperations({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_list",
      description: `Gets a list of managed clusters in the specified subscription from GET ${LIST_PATH}.`,
      method: "GET",
      path: LIST_PATH,
      operationId: "ManagedClusters_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed: SubscriptionInput): Promise<ManagedClusterListResult> =>
          client.listManagedClusters({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_list_by_resource_group",
      description: `Lists managed clusters in the specified subscription and resource group from GET ${LIST_GROUP_PATH}.`,
      method: "GET",
      path: LIST_GROUP_PATH,
      operationId: "ManagedClusters_ListByResourceGroup",
      inputSchema: groupListSchema,
      handler: (input) =>
        run(groupListSchema, input, async (parsed: GroupListInput): Promise<ManagedClusterListResult> =>
          client.listManagedClustersByResourceGroup({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_get",
      description: `Gets the details of the managed cluster with a specified resource group and name from GET ${BASE}.`,
      method: "GET",
      path: BASE,
      operationId: "ManagedClusters_Get",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed: ClusterInput): Promise<ManagedCluster> =>
          client.getManagedCluster({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_create_or_update",
      description: `Creates or updates a managed cluster with the specified configuration from PUT ${BASE}.`,
      method: "PUT",
      path: BASE,
      operationId: "ManagedClusters_CreateOrUpdate",
      inputSchema: clusterWithBodySchema,
      handler: (input) =>
        run(clusterWithBodySchema, input, async (parsed: ClusterWithBodyInput): Promise<ManagedCluster> =>
          client.createOrUpdateManagedCluster({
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
      description: `Updates a managed cluster with the specified tags from PATCH ${BASE}.`,
      method: "PATCH",
      path: BASE,
      operationId: "ManagedClusters_UpdateTags",
      inputSchema: clusterWithTagsSchema,
      handler: (input) =>
        run(clusterWithTagsSchema, input, async (parsed: ClusterWithTagsInput): Promise<ManagedCluster> =>
          client.updateManagedClusterTags({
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
      description: `Deletes the managed cluster with a specified resource group and name from DELETE ${BASE}.`,
      method: "DELETE",
      path: BASE,
      operationId: "ManagedClusters_Delete",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed: ClusterInput): Promise<ManagedCluster | undefined> =>
          client.deleteManagedCluster({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_get_access_profile",
      description: `Gets the accessProfile for the specified role name from POST ${BASE}/accessProfiles/{roleName}/listCredential.`,
      method: "POST",
      path: `${BASE}/accessProfiles/{roleName}/listCredential`,
      operationId: "ManagedClusters_GetAccessProfile",
      inputSchema: accessProfileSchema,
      handler: (input) =>
        run(accessProfileSchema, input, async (parsed: AccessProfileInput): Promise<ManagedClusterAccessProfile> =>
          client.getAccessProfile({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_list_cluster_admin_credentials",
      description: `Gets cluster admin credential of the managed cluster from POST ${BASE}/listClusterAdminCredential.`,
      method: "POST",
      path: `${BASE}/listClusterAdminCredential`,
      operationId: "ManagedClusters_ListClusterAdminCredentials",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed: ClusterInput): Promise<CredentialResults> =>
          client.listClusterAdminCredentials({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_list_cluster_user_credentials",
      description: `Gets cluster user credential of the managed cluster from POST ${BASE}/listClusterUserCredential.`,
      method: "POST",
      path: `${BASE}/listClusterUserCredential`,
      operationId: "ManagedClusters_ListClusterUserCredentials",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed: ClusterInput): Promise<CredentialResults> =>
          client.listClusterUserCredentials({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_reset_aad_profile",
      description: `Updates the AAD Profile for a managed cluster from POST ${BASE}/resetAADProfile.`,
      method: "POST",
      path: `${BASE}/resetAADProfile`,
      operationId: "ManagedClusters_ResetAADProfile",
      inputSchema: aadProfileSchema,
      handler: (input) =>
        run(aadProfileSchema, input, async (parsed: AadProfileInput): Promise<ManagedCluster | undefined> =>
          client.resetAadProfile({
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
      description: `Updates the service principal profile for a managed cluster from POST ${BASE}/resetServicePrincipalProfile.`,
      method: "POST",
      path: `${BASE}/resetServicePrincipalProfile`,
      operationId: "ManagedClusters_ResetServicePrincipalProfile",
      inputSchema: servicePrincipalProfileSchema,
      handler: (input) =>
        run(
          servicePrincipalProfileSchema,
          input,
          async (parsed: ServicePrincipalInput): Promise<ManagedCluster | undefined> =>
            client.resetServicePrincipalProfile({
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
      description: `Gets the details of the upgrade profile for a managed cluster from GET ${BASE}/upgradeProfiles/default.`,
      method: "GET",
      path: `${BASE}/upgradeProfiles/default`,
      operationId: "ManagedClusters_GetUpgradeProfile",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed: ClusterInput): Promise<ManagedClusterUpgradeProfile> =>
          client.getUpgradeProfile({ ...parsed })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ManagedClustersClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ManagedClustersClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ManagedClustersClient());

export type { ClientOptions };
