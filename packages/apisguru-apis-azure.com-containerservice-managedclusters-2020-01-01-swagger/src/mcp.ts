import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AgentPool,
  type AgentPoolAvailableVersions,
  type AgentPoolListResult,
  type AgentPoolUpgradeProfile,
  type ClusterRef,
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

/** Semantic MCP server exposing every operation of the managed clusters API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-managedclusters-2020-01-01-swagger";
const SERVER_VERSION = "2020-01-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("The Azure resource group name");
const resourceName = z.string().min(1).describe("The managed cluster resource name");
const agentPoolName = z.string().min(1).describe("The agent pool name");
const roleName = z.string().min(1).describe("The role name for the access profile, e.g. clusterUser");
const clusterRefShape = { subscriptionId, resourceGroupName, resourceName } as const;
const poolRefShape = { ...clusterRefShape, agentPoolName } as const;

const tagsObject = z
  .object({ tags: z.record(z.string()).optional() })
  .strict()
  .describe("Resource tags to merge into the managed cluster");

const managedClusterBody = z
  .object({
    location: z.string().min(1),
    tags: z.record(z.string()).optional(),
    identity: z.object({ type: z.enum(["SystemAssigned", "None"]).optional() }).strict().optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const agentPoolBody = z
  .object({
    properties: z
      .object({
        count: z.number().int().min(1).max(100).optional(),
        vmSize: z.string().min(1).optional(),
        orchestratorVersion: z.string().optional(),
        osType: z.enum(["Linux", "Windows"]).optional(),
        maxPods: z.number().int().optional(),
        nodeTaints: z.array(z.string()).optional(),
        nodeLabels: z.record(z.string()).optional(),
        tags: z.record(z.string()).optional(),
        enableAutoScaling: z.boolean().optional(),
        minCount: z.number().int().optional(),
        maxCount: z.number().int().optional(),
        scaleSetPriority: z.enum(["Low", "Regular"]).optional(),
        scaleSetEvictionPolicy: z.enum(["Delete", "Deallocate"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const aadProfileBody = z
  .object({
    clientAppID: z.string().min(1),
    serverAppID: z.string().min(1),
    serverAppSecret: z.string().optional(),
    tenantID: z.string().optional(),
  })
  .strict();

const servicePrincipalBody = z
  .object({ clientId: z.string().min(1), secret: z.string().optional() })
  .strict();

const emptySchema = z.object({}).strict();
const subscriptionSchema = z.object({ subscriptionId }).strict();
const clusterRefSchema = z.object(clusterRefShape).strict();
const clusterTagsSchema = z.object({ ...clusterRefShape, body: tagsObject }).strict();
const clusterBodySchema = z.object({ ...clusterRefShape, body: managedClusterBody }).strict();
const accessProfileSchema = z.object({ ...clusterRefShape, roleName }).strict();
const poolRefSchema = z.object(poolRefShape).strict();
const poolBodySchema = z.object({ ...poolRefShape, body: agentPoolBody }).strict();
const aadProfileResetSchema = z.object({ ...clusterRefShape, body: aadProfileBody }).strict();
const servicePrincipalResetSchema = z.object({ ...clusterRefShape, body: servicePrincipalBody }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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

function toClusterRef(parsed: z.infer<typeof clusterRefSchema>): ClusterRef {
  const ref: ClusterRef = { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName };
  if (parsed.subscriptionId !== undefined) {
    ref.subscriptionId = parsed.subscriptionId;
  }
  return ref;
}

function toPoolRef(parsed: z.infer<typeof poolRefSchema>): { ref: ClusterRef; agentPoolName: string } {
  return { ref: toClusterRef(parsed), agentPoolName: parsed.agentPoolName };
}

const CLUSTERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters";
const CLUSTER = `${CLUSTERS}/{resourceName}`;
const POOL = `${CLUSTER}/agentPools/{agentPoolName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "List the operations available on the Microsoft.ContainerService resource provider.",
      method: "GET",
      path: "/providers/Microsoft.ContainerService/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OperationListResult> => client.operationsList()),
    },
    {
      name: "managed_clusters_list",
      description: "List every managed cluster of a subscription with its properties.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters",
      operationId: "ManagedClusters_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ManagedClusterListResult> => client.managedClustersList(parsed.subscriptionId)
        ),
    },
    {
      name: "managed_clusters_list_by_resource_group",
      description: "List the managed clusters of a subscription scoped to one resource group.",
      method: "GET",
      path: CLUSTERS,
      operationId: "ManagedClusters_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName }).strict(),
          input,
          async (parsed): Promise<ManagedClusterListResult> =>
            client.managedClustersListByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "managed_clusters_delete",
      description: "Delete a managed cluster together with all of its agent pools.",
      method: "DELETE",
      path: CLUSTER,
      operationId: "ManagedClusters_Delete",
      inputSchema: clusterRefSchema,
      handler: (input) =>
        run(clusterRefSchema, input, async (parsed): Promise<void> => {
          await client.managedClustersDelete(toClusterRef(parsed));
        }),
    },
    {
      name: "managed_clusters_get",
      description: "Get the details of one managed cluster by resource group and name.",
      method: "GET",
      path: CLUSTER,
      operationId: "ManagedClusters_Get",
      inputSchema: clusterRefSchema,
      handler: (input) =>
        run(clusterRefSchema, input, async (parsed): Promise<ManagedCluster> =>
          client.managedClustersGet(toClusterRef(parsed))
        ),
    },
    {
      name: "managed_clusters_update_tags",
      description: "Merge the supplied tags into an existing managed cluster.",
      method: "PATCH",
      path: CLUSTER,
      operationId: "ManagedClusters_UpdateTags",
      inputSchema: clusterTagsSchema,
      handler: (input) =>
        run(clusterTagsSchema, input, async (parsed): Promise<ManagedCluster> =>
          client.managedClustersUpdateTags(toClusterRef(parsed), parsed.body as TagsObject)
        ),
    },
    {
      name: "managed_clusters_create_or_update",
      description: "Create a managed cluster or replace the configuration of an existing one.",
      method: "PUT",
      path: CLUSTER,
      operationId: "ManagedClusters_CreateOrUpdate",
      inputSchema: clusterBodySchema,
      handler: (input) =>
        run(clusterBodySchema, input, async (parsed): Promise<ManagedCluster> =>
          client.managedClustersCreateOrUpdate(toClusterRef(parsed), parsed.body as ManagedCluster)
        ),
    },
    {
      name: "managed_clusters_get_access_profile",
      description: "Fetch the access profile for a role of a managed cluster.",
      method: "POST",
      path: `${CLUSTER}/accessProfiles/{roleName}/listCredential`,
      operationId: "ManagedClusters_GetAccessProfile",
      inputSchema: accessProfileSchema,
      handler: (input) =>
        run(accessProfileSchema, input, async (parsed): Promise<ManagedClusterAccessProfile> =>
          client.managedClustersGetAccessProfile(toClusterRef(parsed), parsed.roleName)
        ),
    },
    {
      name: "agent_pools_list",
      description: "List the agent pools of a managed cluster.",
      method: "GET",
      path: `${CLUSTER}/agentPools`,
      operationId: "AgentPools_List",
      inputSchema: clusterRefSchema,
      handler: (input) =>
        run(clusterRefSchema, input, async (parsed): Promise<AgentPoolListResult> =>
          client.agentPoolsList(toClusterRef(parsed))
        ),
    },
    {
      name: "agent_pools_delete",
      description: "Delete one agent pool of a managed cluster.",
      method: "DELETE",
      path: POOL,
      operationId: "AgentPools_Delete",
      inputSchema: poolRefSchema,
      handler: (input) =>
        run(poolRefSchema, input, async (parsed): Promise<void> => {
          const { ref, agentPoolName: poolName } = toPoolRef(parsed);
          await client.agentPoolsDelete({ ...ref, agentPoolName: poolName });
        }),
    },
    {
      name: "agent_pools_get",
      description: "Get the details of one agent pool of a managed cluster.",
      method: "GET",
      path: POOL,
      operationId: "AgentPools_Get",
      inputSchema: poolRefSchema,
      handler: (input) =>
        run(poolRefSchema, input, async (parsed): Promise<AgentPool> => {
          const { ref, agentPoolName: poolName } = toPoolRef(parsed);
          return client.agentPoolsGet({ ...ref, agentPoolName: poolName });
        }),
    },
    {
      name: "agent_pools_create_or_update",
      description: "Create an agent pool or replace the configuration of an existing one.",
      method: "PUT",
      path: POOL,
      operationId: "AgentPools_CreateOrUpdate",
      inputSchema: poolBodySchema,
      handler: (input) =>
        run(poolBodySchema, input, async (parsed): Promise<AgentPool> => {
          const { ref, agentPoolName: poolName } = toPoolRef(parsed);
          return client.agentPoolsCreateOrUpdate({ ...ref, agentPoolName: poolName }, parsed.body as AgentPool);
        }),
    },
    {
      name: "agent_pools_get_upgrade_profile",
      description: "Get the upgrade profile of one agent pool.",
      method: "GET",
      path: `${POOL}/upgradeProfiles/default`,
      operationId: "AgentPools_GetUpgradeProfile",
      inputSchema: poolRefSchema,
      handler: (input) =>
        run(poolRefSchema, input, async (parsed): Promise<AgentPoolUpgradeProfile> => {
          const { ref, agentPoolName: poolName } = toPoolRef(parsed);
          return client.agentPoolsGetUpgradeProfile({ ...ref, agentPoolName: poolName });
        }),
    },
    {
      name: "agent_pools_get_available_agent_pool_versions",
      description: "List the Kubernetes versions an agent pool can be upgraded to.",
      method: "GET",
      path: `${CLUSTER}/availableAgentPoolVersions`,
      operationId: "AgentPools_GetAvailableAgentPoolVersions",
      inputSchema: clusterRefSchema,
      handler: (input) =>
        run(clusterRefSchema, input, async (parsed): Promise<AgentPoolAvailableVersions> =>
          client.agentPoolsGetAvailableAgentPoolVersions(toClusterRef(parsed))
        ),
    },
    {
      name: "managed_clusters_list_cluster_admin_credentials",
      description: "Fetch the cluster admin credentials of a managed cluster.",
      method: "POST",
      path: `${CLUSTER}/listClusterAdminCredential`,
      operationId: "ManagedClusters_ListClusterAdminCredentials",
      inputSchema: clusterRefSchema,
      handler: (input) =>
        run(clusterRefSchema, input, async (parsed): Promise<CredentialResults> =>
          client.managedClustersListClusterAdminCredentials(toClusterRef(parsed))
        ),
    },
    {
      name: "managed_clusters_list_cluster_monitoring_user_credentials",
      description: "Fetch the cluster monitoring user credentials of a managed cluster.",
      method: "POST",
      path: `${CLUSTER}/listClusterMonitoringUserCredential`,
      operationId: "ManagedClusters_ListClusterMonitoringUserCredentials",
      inputSchema: clusterRefSchema,
      handler: (input) =>
        run(clusterRefSchema, input, async (parsed): Promise<CredentialResults> =>
          client.managedClustersListClusterMonitoringUserCredentials(toClusterRef(parsed))
        ),
    },
    {
      name: "managed_clusters_list_cluster_user_credentials",
      description: "Fetch the cluster user credentials of a managed cluster.",
      method: "POST",
      path: `${CLUSTER}/listClusterUserCredential`,
      operationId: "ManagedClusters_ListClusterUserCredentials",
      inputSchema: clusterRefSchema,
      handler: (input) =>
        run(clusterRefSchema, input, async (parsed): Promise<CredentialResults> =>
          client.managedClustersListClusterUserCredentials(toClusterRef(parsed))
        ),
    },
    {
      name: "managed_clusters_reset_aad_profile",
      description: "Reset the Azure Active Directory profile of a managed cluster.",
      method: "POST",
      path: `${CLUSTER}/resetAADProfile`,
      operationId: "ManagedClusters_ResetAADProfile",
      inputSchema: aadProfileResetSchema,
      handler: (input) =>
        run(aadProfileResetSchema, input, async (parsed): Promise<void> => {
          await client.managedClustersResetAADProfile(toClusterRef(parsed), parsed.body as ManagedClusterAADProfile);
        }),
    },
    {
      name: "managed_clusters_reset_service_principal_profile",
      description: "Reset the service principal profile of a managed cluster.",
      method: "POST",
      path: `${CLUSTER}/resetServicePrincipalProfile`,
      operationId: "ManagedClusters_ResetServicePrincipalProfile",
      inputSchema: servicePrincipalResetSchema,
      handler: (input) =>
        run(servicePrincipalResetSchema, input, async (parsed): Promise<void> => {
          await client.managedClustersResetServicePrincipalProfile(
            toClusterRef(parsed),
            parsed.body as ManagedClusterServicePrincipalProfile
          );
        }),
    },
    {
      name: "managed_clusters_rotate_cluster_certificates",
      description: "Rotate the certificates of a managed cluster.",
      method: "POST",
      path: `${CLUSTER}/rotateClusterCertificates`,
      operationId: "ManagedClusters_RotateClusterCertificates",
      inputSchema: clusterRefSchema,
      handler: (input) =>
        run(clusterRefSchema, input, async (parsed): Promise<void> => {
          await client.managedClustersRotateClusterCertificates(toClusterRef(parsed));
        }),
    },
    {
      name: "managed_clusters_get_upgrade_profile",
      description: "Get the control plane and agent pool upgrade profile of a managed cluster.",
      method: "GET",
      path: `${CLUSTER}/upgradeProfiles/default`,
      operationId: "ManagedClusters_GetUpgradeProfile",
      inputSchema: clusterRefSchema,
      handler: (input) =>
        run(clusterRefSchema, input, async (parsed): Promise<ManagedClusterUpgradeProfile> =>
          client.managedClustersGetUpgradeProfile(toClusterRef(parsed))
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
