import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-managedclusters-2019-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const CLUSTERS = `${RESOURCE_GROUP}/providers/Microsoft.ContainerService/managedClusters`;
const CLUSTER = `${CLUSTERS}/{resourceName}`;
const AGENT_POOL = `${CLUSTER}/agentPools/{agentPoolName}`;

const id = z.string().min(1);
const subscriptionId = id.describe("The Azure subscription id that scopes the request.");
const resourceGroupName = id.describe("The name of the Azure resource group.");
const resourceName = id.describe("The name of the managed cluster resource.");
const agentPoolName = id.describe("The name of the agent pool inside the managed cluster.");

const subscriptionScope = z.object({ subscriptionId }).strict();
const clusterScope = z.object({ subscriptionId, resourceGroupName, resourceName }).strict();
const agentPoolScope = z
  .object({ subscriptionId, resourceGroupName, resourceName, agentPoolName })
  .strict();

const tagsObject = z.object({ tags: z.record(z.string()).optional() }).strict();
const managedClusterBody = z
  .object({
    location: z.string().min(1).describe("Azure region of the managed cluster."),
    tags: z.record(z.string()).optional(),
    identity: z.object({ type: z.enum(["SystemAssigned", "None"]).optional() }).strict().optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();
const agentPoolBody = z
  .object({
    properties: z.record(z.unknown()).optional(),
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

const createClusterSchema = clusterScope.extend({ body: managedClusterBody }).strict();
const updateTagsSchema = clusterScope.extend({ body: tagsObject }).strict();
const accessProfileSchema = clusterScope.extend({ roleName: id }).strict();
const createAgentPoolSchema = agentPoolScope.extend({ body: agentPoolBody }).strict();
const resetAadSchema = clusterScope.extend({ body: aadProfileBody }).strict();
const resetServicePrincipalSchema = clusterScope.extend({ body: servicePrincipalBody }).strict();

function toJsonObject(input: Record<string, unknown>): JsonObject {
  const out: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Gets a list of compute operations from GET /providers/Microsoft.ContainerService/operations.",
      method: "GET",
      path: "/providers/Microsoft.ContainerService/operations",
      operationId: "Operations_List",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, async () => client.listOperations()),
    },
    {
      name: "managed_clusters_list",
      description: "Gets a list of managed clusters in the specified subscription.",
      method: "GET",
      path: `${SUBSCRIPTION}/providers/Microsoft.ContainerService/managedClusters`,
      operationId: "ManagedClusters_List",
      inputSchema: subscriptionScope,
      handler: (input) =>
        run(subscriptionScope, input, async (p) => client.listManagedClusters(p.subscriptionId)),
    },
    {
      name: "managed_clusters_list_by_resource_group",
      description: "Lists managed clusters in the specified subscription and resource group.",
      method: "GET",
      path: CLUSTERS,
      operationId: "ManagedClusters_ListByResourceGroup",
      inputSchema: clusterScope.omit({ resourceName: true }).strict(),
      handler: (input) =>
        run(clusterScope.omit({ resourceName: true }).strict(), input, async (p) =>
          client.listManagedClustersByResourceGroup(p.subscriptionId, p.resourceGroupName)
        ),
    },
    {
      name: "managed_clusters_get",
      description: "Gets the details of the managed cluster with a specified resource group and name.",
      method: "GET",
      path: CLUSTER,
      operationId: "ManagedClusters_Get",
      inputSchema: clusterScope,
      handler: (input) =>
        run(clusterScope, input, async (p) =>
          client.getManagedCluster(p.subscriptionId, p.resourceGroupName, p.resourceName)
        ),
    },
    {
      name: "managed_clusters_create_or_update",
      description: "Creates or updates a managed cluster with the specified configuration.",
      method: "PUT",
      path: CLUSTER,
      operationId: "ManagedClusters_CreateOrUpdate",
      inputSchema: createClusterSchema,
      handler: (input) =>
        run(createClusterSchema, input, async (p) =>
          client.createOrUpdateManagedCluster(
            p.subscriptionId,
            p.resourceGroupName,
            p.resourceName,
            toJsonObject(p.body)
          )
        ),
    },
    {
      name: "managed_clusters_update_tags",
      description: "Updates a managed cluster with the specified tags.",
      method: "PATCH",
      path: CLUSTER,
      operationId: "ManagedClusters_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (p) =>
          client.updateManagedClusterTags(
            p.subscriptionId,
            p.resourceGroupName,
            p.resourceName,
            toJsonObject(p.body)
          )
        ),
    },
    {
      name: "managed_clusters_delete",
      description: "Deletes the managed cluster with a specified resource group and name.",
      method: "DELETE",
      path: CLUSTER,
      operationId: "ManagedClusters_Delete",
      inputSchema: clusterScope,
      handler: (input) =>
        run(clusterScope, input, async (p) =>
          client.deleteManagedCluster(p.subscriptionId, p.resourceGroupName, p.resourceName)
        ),
    },
    {
      name: "managed_clusters_get_access_profile",
      description: "Gets the accessProfile for the specified role name of the managed cluster.",
      method: "POST",
      path: `${CLUSTER}/accessProfiles/{roleName}/listCredential`,
      operationId: "ManagedClusters_GetAccessProfile",
      inputSchema: accessProfileSchema,
      handler: (input) =>
        run(accessProfileSchema, input, async (p) =>
          client.getAccessProfile(
            p.subscriptionId,
            p.resourceGroupName,
            p.resourceName,
            p.roleName
          )
        ),
    },
    {
      name: "agent_pools_list",
      description: "Gets a list of agent pools in the specified managed cluster.",
      method: "GET",
      path: `${CLUSTER}/agentPools`,
      operationId: "AgentPools_List",
      inputSchema: clusterScope,
      handler: (input) =>
        run(clusterScope, input, async (p) =>
          client.listAgentPools(p.subscriptionId, p.resourceGroupName, p.resourceName)
        ),
    },
    {
      name: "agent_pools_get",
      description: "Gets the details of the agent pool by managed cluster and resource group.",
      method: "GET",
      path: AGENT_POOL,
      operationId: "AgentPools_Get",
      inputSchema: agentPoolScope,
      handler: (input) =>
        run(agentPoolScope, input, async (p) =>
          client.getAgentPool(
            p.subscriptionId,
            p.resourceGroupName,
            p.resourceName,
            p.agentPoolName
          )
        ),
    },
    {
      name: "agent_pools_create_or_update",
      description: "Creates or updates an agent pool in the specified managed cluster.",
      method: "PUT",
      path: AGENT_POOL,
      operationId: "AgentPools_CreateOrUpdate",
      inputSchema: createAgentPoolSchema,
      handler: (input) =>
        run(createAgentPoolSchema, input, async (p) =>
          client.createOrUpdateAgentPool(
            p.subscriptionId,
            p.resourceGroupName,
            p.resourceName,
            p.agentPoolName,
            toJsonObject(p.body)
          )
        ),
    },
    {
      name: "agent_pools_delete",
      description: "Deletes the agent pool in the specified managed cluster.",
      method: "DELETE",
      path: AGENT_POOL,
      operationId: "AgentPools_Delete",
      inputSchema: agentPoolScope,
      handler: (input) =>
        run(agentPoolScope, input, async (p) =>
          client.deleteAgentPool(
            p.subscriptionId,
            p.resourceGroupName,
            p.resourceName,
            p.agentPoolName
          )
        ),
    },
    {
      name: "agent_pools_get_upgrade_profile",
      description: "Gets the details of the upgrade profile for an agent pool.",
      method: "GET",
      path: `${AGENT_POOL}/upgradeProfiles/default`,
      operationId: "AgentPools_GetUpgradeProfile",
      inputSchema: agentPoolScope,
      handler: (input) =>
        run(agentPoolScope, input, async (p) =>
          client.getAgentPoolUpgradeProfile(
            p.subscriptionId,
            p.resourceGroupName,
            p.resourceName,
            p.agentPoolName
          )
        ),
    },
    {
      name: "agent_pools_get_available_agent_pool_versions",
      description: "Gets a list of supported versions for the specified agent pool.",
      method: "GET",
      path: `${CLUSTER}/availableAgentPoolVersions`,
      operationId: "AgentPools_GetAvailableAgentPoolVersions",
      inputSchema: clusterScope,
      handler: (input) =>
        run(clusterScope, input, async (p) =>
          client.getAvailableAgentPoolVersions(
            p.subscriptionId,
            p.resourceGroupName,
            p.resourceName
          )
        ),
    },
    {
      name: "managed_clusters_list_cluster_admin_credentials",
      description: "Gets cluster admin credential of the managed cluster.",
      method: "POST",
      path: `${CLUSTER}/listClusterAdminCredential`,
      operationId: "ManagedClusters_ListClusterAdminCredentials",
      inputSchema: clusterScope,
      handler: (input) =>
        run(clusterScope, input, async (p) =>
          client.listClusterAdminCredentials(
            p.subscriptionId,
            p.resourceGroupName,
            p.resourceName
          )
        ),
    },
    {
      name: "managed_clusters_list_cluster_monitoring_user_credentials",
      description: "Gets cluster monitoring user credential of the managed cluster.",
      method: "POST",
      path: `${CLUSTER}/listClusterMonitoringUserCredential`,
      operationId: "ManagedClusters_ListClusterMonitoringUserCredentials",
      inputSchema: clusterScope,
      handler: (input) =>
        run(clusterScope, input, async (p) =>
          client.listClusterMonitoringUserCredentials(
            p.subscriptionId,
            p.resourceGroupName,
            p.resourceName
          )
        ),
    },
    {
      name: "managed_clusters_list_cluster_user_credentials",
      description: "Gets cluster user credential of the managed cluster.",
      method: "POST",
      path: `${CLUSTER}/listClusterUserCredential`,
      operationId: "ManagedClusters_ListClusterUserCredentials",
      inputSchema: clusterScope,
      handler: (input) =>
        run(clusterScope, input, async (p) =>
          client.listClusterUserCredentials(p.subscriptionId, p.resourceGroupName, p.resourceName)
        ),
    },
    {
      name: "managed_clusters_reset_aad_profile",
      description: "Updates the AAD profile for a managed cluster.",
      method: "POST",
      path: `${CLUSTER}/resetAADProfile`,
      operationId: "ManagedClusters_ResetAADProfile",
      inputSchema: resetAadSchema,
      handler: (input) =>
        run(resetAadSchema, input, async (p) =>
          client.resetAadProfile(
            p.subscriptionId,
            p.resourceGroupName,
            p.resourceName,
            toJsonObject(p.body)
          )
        ),
    },
    {
      name: "managed_clusters_reset_service_principal_profile",
      description: "Updates the service principal profile for a managed cluster.",
      method: "POST",
      path: `${CLUSTER}/resetServicePrincipalProfile`,
      operationId: "ManagedClusters_ResetServicePrincipalProfile",
      inputSchema: resetServicePrincipalSchema,
      handler: (input) =>
        run(resetServicePrincipalSchema, input, async (p) =>
          client.resetServicePrincipalProfile(
            p.subscriptionId,
            p.resourceGroupName,
            p.resourceName,
            toJsonObject(p.body)
          )
        ),
    },
    {
      name: "managed_clusters_rotate_cluster_certificates",
      description: "Rotates certificates of a managed cluster.",
      method: "POST",
      path: `${CLUSTER}/rotateClusterCertificates`,
      operationId: "ManagedClusters_RotateClusterCertificates",
      inputSchema: clusterScope,
      handler: (input) =>
        run(clusterScope, input, async (p) =>
          client.rotateClusterCertificates(p.subscriptionId, p.resourceGroupName, p.resourceName)
        ),
    },
    {
      name: "managed_clusters_get_upgrade_profile",
      description: "Gets the details of the upgrade profile for a managed cluster.",
      method: "GET",
      path: `${CLUSTER}/upgradeProfiles/default`,
      operationId: "ManagedClusters_GetUpgradeProfile",
      inputSchema: clusterScope,
      handler: (input) =>
        run(clusterScope, input, async (p) =>
          client.getManagedClusterUpgradeProfile(
            p.subscriptionId,
            p.resourceGroupName,
            p.resourceName
          )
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
