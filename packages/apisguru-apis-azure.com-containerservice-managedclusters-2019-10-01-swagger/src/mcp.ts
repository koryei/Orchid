import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AgentPool,
  type AgentPoolProperties,
  type ClientOptions,
  type ManagedCluster,
  type ManagedClusterAadProfile,
  type ManagedClusterProperties,
  type ManagedClusterServicePrincipalProfile,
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

/** Static identity of one MCP tool. */
export interface ToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-managedclusters-2019-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ContainerService/operations";
const CLUSTERS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters";
const GROUP_CLUSTERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters";
const CLUSTER_PATH = `${GROUP_CLUSTERS_PATH}/{resourceName}`;
const AGENT_POOLS_PATH = `${CLUSTER_PATH}/agentPools`;
const AGENT_POOL_PATH = `${AGENT_POOLS_PATH}/{agentPoolName}`;
const AGENT_POOL_UPGRADE_PATH = `${AGENT_POOL_PATH}/upgradeProfiles/default`;
const ACCESS_PROFILE_PATH = `${CLUSTER_PATH}/accessProfiles/{roleName}/listCredential`;
const AVAILABLE_VERSIONS_PATH = `${CLUSTER_PATH}/availableAgentPoolVersions`;
const ADMIN_CREDENTIAL_PATH = `${CLUSTER_PATH}/listClusterAdminCredential`;
const MONITORING_CREDENTIAL_PATH = `${CLUSTER_PATH}/listClusterMonitoringUserCredential`;
const USER_CREDENTIAL_PATH = `${CLUSTER_PATH}/listClusterUserCredential`;
const RESET_AAD_PATH = `${CLUSTER_PATH}/resetAADProfile`;
const RESET_SP_PATH = `${CLUSTER_PATH}/resetServicePrincipalProfile`;
const ROTATE_CERTIFICATES_PATH = `${CLUSTER_PATH}/rotateClusterCertificates`;
const CLUSTER_UPGRADE_PATH = `${CLUSTER_PATH}/upgradeProfiles/default`;

const subscriptionId = z.string().min(1).describe("Azure subscription id");
const resourceGroupName = z.string().min(1).describe("Resource group name");
const resourceName = z.string().min(1).max(63).describe("Managed cluster name");
const agentPoolName = z.string().min(1).describe("Agent pool name");
const roleName = z.string().min(1).describe("Access profile role name");

const emptySchema = z.object({}).strict();

const clusterRefSchema = z.object({ subscriptionId, resourceGroupName, resourceName }).strict();
const agentPoolRefSchema = z
  .object({ subscriptionId, resourceGroupName, resourceName, agentPoolName })
  .strict();

const managedClusterBodySchema = z
  .object({
    location: z.string().min(1).describe("Azure region of the managed cluster"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z.record(z.unknown()).optional().describe("Managed cluster properties payload"),
    identity: z.record(z.unknown()).optional().describe("Managed cluster identity payload"),
  })
  .strict();

const agentPoolBodySchema = z
  .object({
    properties: z.record(z.unknown()).optional().describe("Agent pool properties payload"),
  })
  .strict();

const tagsBodySchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags to apply") })
  .strict();

const aadProfileBodySchema = z
  .object({
    clientAppID: z.string().min(1).describe("The client AAD application ID"),
    serverAppID: z.string().min(1).describe("The server AAD application ID"),
    serverAppSecret: z.string().optional().describe("The server AAD application secret"),
    tenantID: z.string().optional().describe("The AAD tenant ID"),
  })
  .strict();

const servicePrincipalBodySchema = z
  .object({
    clientId: z.string().min(1).describe("The service principal client id"),
    secret: z.string().optional().describe("The service principal secret"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "accepted" : JSON.stringify(data);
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
  function make<Schema extends z.ZodTypeAny>(
    meta: ToolMeta,
    schema: Schema,
    execute: (parsed: z.infer<Schema>) => Promise<unknown>
  ): McpTool<Schema> {
    return { ...meta, inputSchema: schema, handler: (input) => run(schema, input, execute) };
  }

  return [
    make(
      {
        name: "operations_list",
        description: "List the operations available from the Azure Container Service provider.",
        method: "GET",
        path: OPERATIONS_PATH,
        operationId: "Operations_List",
      },
      emptySchema,
      () => client.listOperations()
    ),
    make(
      {
        name: "managed_clusters_list",
        description: "List every managed cluster in an Azure subscription.",
        method: "GET",
        path: CLUSTERS_PATH,
        operationId: "ManagedClusters_List",
      },
      z.object({ subscriptionId }).strict(),
      (parsed) => client.listManagedClusters(parsed.subscriptionId)
    ),
    make(
      {
        name: "managed_clusters_list_by_resource_group",
        description: "List managed clusters inside one subscription and resource group.",
        method: "GET",
        path: GROUP_CLUSTERS_PATH,
        operationId: "ManagedClusters_ListByResourceGroup",
      },
      z.object({ subscriptionId, resourceGroupName }).strict(),
      (parsed) => client.listManagedClustersByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
    ),
    make(
      {
        name: "managed_clusters_get",
        description: "Get the details of a managed cluster by resource group and name.",
        method: "GET",
        path: CLUSTER_PATH,
        operationId: "ManagedClusters_Get",
      },
      clusterRefSchema,
      (parsed) =>
        client.getManagedCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
    ),
    make(
      {
        name: "managed_clusters_create_or_update",
        description: "Create or update a managed cluster with an agent and Kubernetes configuration.",
        method: "PUT",
        path: CLUSTER_PATH,
        operationId: "ManagedClusters_CreateOrUpdate",
      },
      z.object({ subscriptionId, resourceGroupName, resourceName, body: managedClusterBodySchema }).strict(),
      (parsed) => {
        const body: ManagedCluster = { location: parsed.body.location };
        if (parsed.body.tags !== undefined) body.tags = parsed.body.tags;
        if (parsed.body.identity !== undefined) body.identity = parsed.body.identity;
        if (parsed.body.properties !== undefined) {
          body.properties = parsed.body.properties as ManagedClusterProperties;
        }
        return client.createOrUpdateManagedCluster(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.resourceName,
          body
        );
      }
    ),
    make(
      {
        name: "managed_clusters_update_tags",
        description: "Update the tags attached to an existing managed cluster.",
        method: "PATCH",
        path: CLUSTER_PATH,
        operationId: "ManagedClusters_UpdateTags",
      },
      z.object({ subscriptionId, resourceGroupName, resourceName, body: tagsBodySchema }).strict(),
      (parsed) =>
        client.updateManagedClusterTags(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.resourceName,
          { tags: parsed.body.tags }
        )
    ),
    make(
      {
        name: "managed_clusters_delete",
        description: "Delete a managed cluster with the given resource group and name.",
        method: "DELETE",
        path: CLUSTER_PATH,
        operationId: "ManagedClusters_Delete",
      },
      clusterRefSchema,
      (parsed) =>
        client.deleteManagedCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
    ),
    make(
      {
        name: "managed_clusters_get_access_profile",
        description: "Get the access profile for a role of a managed cluster (kubeconfig payload).",
        method: "POST",
        path: ACCESS_PROFILE_PATH,
        operationId: "ManagedClusters_GetAccessProfile",
      },
      z.object({ subscriptionId, resourceGroupName, resourceName, roleName }).strict(),
      (parsed) =>
        client.getAccessProfile(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.resourceName,
          parsed.roleName
        )
    ),
    make(
      {
        name: "agent_pools_list",
        description: "List the agent pools of a managed cluster.",
        method: "GET",
        path: AGENT_POOLS_PATH,
        operationId: "AgentPools_List",
      },
      clusterRefSchema,
      (parsed) => client.listAgentPools(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
    ),
    make(
      {
        name: "agent_pools_get",
        description: "Get one agent pool of a managed cluster by name.",
        method: "GET",
        path: AGENT_POOL_PATH,
        operationId: "AgentPools_Get",
      },
      agentPoolRefSchema,
      (parsed) =>
        client.getAgentPool(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.resourceName,
          parsed.agentPoolName
        )
    ),
    make(
      {
        name: "agent_pools_create_or_update",
        description: "Create or update an agent pool inside a managed cluster.",
        method: "PUT",
        path: AGENT_POOL_PATH,
        operationId: "AgentPools_CreateOrUpdate",
      },
      z
        .object({ subscriptionId, resourceGroupName, resourceName, agentPoolName, body: agentPoolBodySchema })
        .strict(),
      (parsed) => {
        const body: AgentPool = {};
        if (parsed.body.properties !== undefined) {
          body.properties = parsed.body.properties as AgentPoolProperties;
        }
        return client.createOrUpdateAgentPool(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.resourceName,
          parsed.agentPoolName,
          body
        );
      }
    ),
    make(
      {
        name: "agent_pools_delete",
        description: "Delete an agent pool from a managed cluster.",
        method: "DELETE",
        path: AGENT_POOL_PATH,
        operationId: "AgentPools_Delete",
      },
      agentPoolRefSchema,
      (parsed) =>
        client.deleteAgentPool(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.resourceName,
          parsed.agentPoolName
        )
    ),
    make(
      {
        name: "agent_pools_get_upgrade_profile",
        description: "Get the available upgrade versions for one agent pool.",
        method: "GET",
        path: AGENT_POOL_UPGRADE_PATH,
        operationId: "AgentPools_GetUpgradeProfile",
      },
      agentPoolRefSchema,
      (parsed) =>
        client.getAgentPoolUpgradeProfile(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.resourceName,
          parsed.agentPoolName
        )
    ),
    make(
      {
        name: "agent_pools_get_available_agent_pool_versions",
        description: "List the Kubernetes versions supported for agent pools of a managed cluster.",
        method: "GET",
        path: AVAILABLE_VERSIONS_PATH,
        operationId: "AgentPools_GetAvailableAgentPoolVersions",
      },
      clusterRefSchema,
      (parsed) =>
        client.getAvailableAgentPoolVersions(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
    ),
    make(
      {
        name: "managed_clusters_list_cluster_admin_credentials",
        description: "Get the cluster admin credentials of a managed cluster.",
        method: "POST",
        path: ADMIN_CREDENTIAL_PATH,
        operationId: "ManagedClusters_ListClusterAdminCredentials",
      },
      clusterRefSchema,
      (parsed) =>
        client.listClusterAdminCredentials(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.resourceName
        )
    ),
    make(
      {
        name: "managed_clusters_list_cluster_monitoring_user_credentials",
        description: "Get the cluster monitoring user credentials of a managed cluster.",
        method: "POST",
        path: MONITORING_CREDENTIAL_PATH,
        operationId: "ManagedClusters_ListClusterMonitoringUserCredentials",
      },
      clusterRefSchema,
      (parsed) =>
        client.listClusterMonitoringUserCredentials(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.resourceName
        )
    ),
    make(
      {
        name: "managed_clusters_list_cluster_user_credentials",
        description: "Get the cluster user credentials of a managed cluster.",
        method: "POST",
        path: USER_CREDENTIAL_PATH,
        operationId: "ManagedClusters_ListClusterUserCredentials",
      },
      clusterRefSchema,
      (parsed) =>
        client.listClusterUserCredentials(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
    ),
    make(
      {
        name: "managed_clusters_reset_aad_profile",
        description: "Reset the Azure Active Directory profile of a managed cluster.",
        method: "POST",
        path: RESET_AAD_PATH,
        operationId: "ManagedClusters_ResetAADProfile",
      },
      z.object({ subscriptionId, resourceGroupName, resourceName, body: aadProfileBodySchema }).strict(),
      (parsed) => {
        const body: ManagedClusterAadProfile = {
          clientAppID: parsed.body.clientAppID,
          serverAppID: parsed.body.serverAppID,
        };
        if (parsed.body.serverAppSecret !== undefined) body.serverAppSecret = parsed.body.serverAppSecret;
        if (parsed.body.tenantID !== undefined) body.tenantID = parsed.body.tenantID;
        return client.resetAadProfile(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.resourceName,
          body
        );
      }
    ),
    make(
      {
        name: "managed_clusters_reset_service_principal_profile",
        description: "Reset the service principal profile of a managed cluster.",
        method: "POST",
        path: RESET_SP_PATH,
        operationId: "ManagedClusters_ResetServicePrincipalProfile",
      },
      z.object({ subscriptionId, resourceGroupName, resourceName, body: servicePrincipalBodySchema }).strict(),
      (parsed) => {
        const body: ManagedClusterServicePrincipalProfile = { clientId: parsed.body.clientId };
        if (parsed.body.secret !== undefined) body.secret = parsed.body.secret;
        return client.resetServicePrincipalProfile(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.resourceName,
          body
        );
      }
    ),
    make(
      {
        name: "managed_clusters_rotate_cluster_certificates",
        description: "Rotate the certificates of a managed cluster.",
        method: "POST",
        path: ROTATE_CERTIFICATES_PATH,
        operationId: "ManagedClusters_RotateClusterCertificates",
      },
      clusterRefSchema,
      (parsed) =>
        client.rotateClusterCertificates(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
    ),
    make(
      {
        name: "managed_clusters_get_upgrade_profile",
        description: "Get the upgrade profile of a managed cluster, including control plane and pools.",
        method: "GET",
        path: CLUSTER_UPGRADE_PATH,
        operationId: "ManagedClusters_GetUpgradeProfile",
      },
      clusterRefSchema,
      (parsed) =>
        client.getManagedClusterUpgradeProfile(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.resourceName
        )
    ),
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
