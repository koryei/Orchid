import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AgentPool,
  type ClientOptions,
  type ManagedCluster,
  type ManagedClusterAADProfile,
  type ManagedClusterServicePrincipalProfile,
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

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-managedclusters-2019-02-01-swagger";
const SERVER_VERSION = "2019-02-01";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription when omitted");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const resourceName = z.string().min(1).describe("The name of the managed cluster resource");
const managedClusterName = z.string().min(1).describe("The name of the managed cluster resource");
const agentPoolName = z.string().min(1).describe("The name of the agent pool");
const roleName = z.string().min(1).describe("The name of the role for the access profile, e.g. clusterUser");

const tags = z.record(z.string()).describe("Resource tags");

const clusterBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: tags.optional(),
    properties: z.record(z.unknown()).optional().describe("Managed cluster properties payload"),
  })
  .passthrough();

const agentPoolBodySchema = z
  .object({
    properties: z.record(z.unknown()).optional().describe("Agent pool properties payload"),
  })
  .passthrough();

const tagsObjectSchema = z.object({ tags: tags.optional() }).strict();

const aadProfileSchema = z
  .object({
    clientAppID: z.string().min(1).describe("The client AAD application ID"),
    serverAppID: z.string().min(1).describe("The server AAD application ID"),
    serverAppSecret: z.string().optional().describe("The server AAD application secret"),
    tenantID: z.string().optional().describe("The AAD tenant ID to use for authentication"),
  })
  .strict();

const servicePrincipalSchema = z
  .object({
    clientId: z.string().min(1).describe("The ID for the service principal"),
    secret: z.string().optional().describe("The secret password associated with the service principal"),
  })
  .strict();

const subscriptionParamsSchema = z.object({ subscriptionId }).strict();

const resourceGroupParamsSchema = z.object({ subscriptionId, resourceGroupName }).strict();

const clusterParamsSchema = z.object({ subscriptionId, resourceGroupName, resourceName }).strict();

const agentPoolParamsSchema = z
  .object({ subscriptionId, resourceGroupName, managedClusterName, agentPoolName })
  .strict();

const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "" : JSON.stringify(data);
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
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.operationsList()),
    },
    {
      name: "managed_clusters_list",
      description:
        "Gets a list of managed clusters in the specified subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters",
      operationId: "ManagedClusters_List",
      inputSchema: subscriptionParamsSchema,
      handler: (input) =>
        run(subscriptionParamsSchema, input, async (parsed) =>
          client.listManagedClusters({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "managed_clusters_list_by_resource_group",
      description:
        "Lists managed clusters in the specified subscription and resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters",
      operationId: "ManagedClusters_ListByResourceGroup",
      inputSchema: resourceGroupParamsSchema,
      handler: (input) =>
        run(resourceGroupParamsSchema, input, async (parsed) =>
          client.listManagedClustersByResourceGroup(parsed)
        ),
    },
    {
      name: "agent_pools_list",
      description:
        "Gets a list of agent pools in the specified managed cluster from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{managedClusterName}/agentPools.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{managedClusterName}/agentPools",
      operationId: "AgentPools_List",
      inputSchema: z.object({ subscriptionId, resourceGroupName, managedClusterName }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, managedClusterName }).strict(),
          input,
          async (parsed) => client.listAgentPools(parsed)
        ),
    },
    {
      name: "agent_pools_get",
      description:
        "Gets the details of the agent pool by managed cluster and resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{managedClusterName}/agentPools/{agentPoolName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{managedClusterName}/agentPools/{agentPoolName}",
      operationId: "AgentPools_Get",
      inputSchema: agentPoolParamsSchema,
      handler: (input) => run(agentPoolParamsSchema, input, async (parsed) => client.getAgentPool(parsed)),
    },
    {
      name: "agent_pools_create_or_update",
      description:
        "Creates or updates an agent pool in the specified managed cluster via PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{managedClusterName}/agentPools/{agentPoolName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{managedClusterName}/agentPools/{agentPoolName}",
      operationId: "AgentPools_CreateOrUpdate",
      inputSchema: agentPoolParamsSchema.extend({ body: agentPoolBodySchema }).strict(),
      handler: (input) =>
        run(
          agentPoolParamsSchema.extend({ body: agentPoolBodySchema }).strict(),
          input,
          async (parsed) => client.createOrUpdateAgentPool(parsed, parsed.body as AgentPool)
        ),
    },
    {
      name: "agent_pools_delete",
      description:
        "Deletes the agent pool in the specified managed cluster via DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{managedClusterName}/agentPools/{agentPoolName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{managedClusterName}/agentPools/{agentPoolName}",
      operationId: "AgentPools_Delete",
      inputSchema: agentPoolParamsSchema,
      handler: (input) => run(agentPoolParamsSchema, input, async (parsed) => client.deleteAgentPool(parsed)),
    },
    {
      name: "managed_clusters_get",
      description:
        "Gets the details of the managed cluster with a specified resource group and name from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
      operationId: "ManagedClusters_Get",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed) => client.getManagedCluster(parsed)),
    },
    {
      name: "managed_clusters_create_or_update",
      description:
        "Creates or updates a managed cluster with the specified configuration for agents and Kubernetes version via PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
      operationId: "ManagedClusters_CreateOrUpdate",
      inputSchema: clusterParamsSchema.extend({ body: clusterBodySchema }).strict(),
      handler: (input) =>
        run(
          clusterParamsSchema.extend({ body: clusterBodySchema }).strict(),
          input,
          async (parsed) => client.createOrUpdateManagedCluster(parsed, parsed.body as ManagedCluster)
        ),
    },
    {
      name: "managed_clusters_update_tags",
      description:
        "Updates a managed cluster with the specified tags via PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
      operationId: "ManagedClusters_UpdateTags",
      inputSchema: clusterParamsSchema.extend({ body: tagsObjectSchema }).strict(),
      handler: (input) =>
        run(
          clusterParamsSchema.extend({ body: tagsObjectSchema }).strict(),
          input,
          async (parsed) => client.updateManagedClusterTags(parsed, parsed.body as TagsObject)
        ),
    },
    {
      name: "managed_clusters_delete",
      description:
        "Deletes the managed cluster with a specified resource group and name via DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
      operationId: "ManagedClusters_Delete",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed) => client.deleteManagedCluster(parsed)),
    },
    {
      name: "managed_clusters_get_access_profile",
      description:
        "Gets the accessProfile for the specified role name of the managed cluster via POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential",
      operationId: "ManagedClusters_GetAccessProfile",
      inputSchema: clusterParamsSchema.extend({ roleName }).strict(),
      handler: (input) =>
        run(
          clusterParamsSchema.extend({ roleName }).strict(),
          input,
          async (parsed) => client.getAccessProfile(parsed)
        ),
    },
    {
      name: "managed_clusters_list_cluster_admin_credentials",
      description:
        "Gets cluster admin credential of the managed cluster via POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/listClusterAdminCredential.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/listClusterAdminCredential",
      operationId: "ManagedClusters_ListClusterAdminCredentials",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed) =>
          client.listClusterAdminCredentials(parsed)
        ),
    },
    {
      name: "managed_clusters_list_cluster_user_credentials",
      description:
        "Gets cluster user credential of the managed cluster via POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/listClusterUserCredential.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/listClusterUserCredential",
      operationId: "ManagedClusters_ListClusterUserCredentials",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed) =>
          client.listClusterUserCredentials(parsed)
        ),
    },
    {
      name: "managed_clusters_reset_aad_profile",
      description:
        "Updates the AAD profile for a managed cluster via POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/resetAADProfile.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/resetAADProfile",
      operationId: "ManagedClusters_ResetAADProfile",
      inputSchema: clusterParamsSchema.extend({ body: aadProfileSchema }).strict(),
      handler: (input) =>
        run(
          clusterParamsSchema.extend({ body: aadProfileSchema }).strict(),
          input,
          async (parsed) =>
            client.resetAADProfile(parsed, parsed.body as ManagedClusterAADProfile)
        ),
    },
    {
      name: "managed_clusters_reset_service_principal_profile",
      description:
        "Updates the service principal profile for a managed cluster via POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/resetServicePrincipalProfile.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/resetServicePrincipalProfile",
      operationId: "ManagedClusters_ResetServicePrincipalProfile",
      inputSchema: clusterParamsSchema.extend({ body: servicePrincipalSchema }).strict(),
      handler: (input) =>
        run(
          clusterParamsSchema.extend({ body: servicePrincipalSchema }).strict(),
          input,
          async (parsed) =>
            client.resetServicePrincipalProfile(parsed, parsed.body as ManagedClusterServicePrincipalProfile)
        ),
    },
    {
      name: "managed_clusters_get_upgrade_profile",
      description:
        "Gets the details of the upgrade profile for a managed cluster via GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/upgradeProfiles/default.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/upgradeProfiles/default",
      operationId: "ManagedClusters_GetUpgradeProfile",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed) => client.getUpgradeProfile(parsed)),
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
