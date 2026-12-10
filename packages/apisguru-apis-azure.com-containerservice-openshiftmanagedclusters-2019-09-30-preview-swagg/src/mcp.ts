import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DeleteResult,
  type OpenShiftManagedCluster,
  type OpenShiftManagedClusterInput,
  type OpenShiftManagedClusterListResult,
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

/** Semantic MCP server exposing every operation of the OpenShift Managed Clusters API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-openshiftmanagedclusters-2019-09-30-preview-swagg";
const SERVER_VERSION = "2019-09-30-preview";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters";
const COLLECTION_BY_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters";
const ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const resourceNameSchema = z.string().min(1).describe("The name of the OpenShift managed cluster resource.");

const tagsSchema = z.record(z.string()).describe("Resource tags as a flat string map.");

const agentPoolProfileSchema = z
  .object({
    name: z.string().min(1).describe("Unique name of the pool profile."),
    count: z.number().int().min(0).describe("Number of agents (VMs) to host docker containers."),
    vmSize: z.string().min(1).describe("Size of the VMs, e.g. Standard_D4s_v3."),
    osType: z.string().min(1).optional().describe("Operating system type: Linux or Windows."),
    role: z.string().min(1).optional().describe("Agent pool role: compute or infra."),
    subnetCidr: z.string().min(1).optional().describe("Subnet CIDR for the peering."),
  })
  .strict();

const identityProviderSchema = z
  .object({
    name: z.string().min(1).optional().describe("Name of the provider."),
    provider: z
      .object({
        kind: z.string().min(1).describe("The kind of the provider, e.g. AADIdentityProvider."),
        clientId: z.string().min(1).optional().describe("The clientId associated with the provider."),
        tenantId: z.string().min(1).optional().describe("The tenantId associated with the provider."),
        customerAdminGroupId: z
          .string()
          .min(1)
          .optional()
          .describe("The groupId to be granted cluster admin role."),
        secret: z.string().min(1).optional().describe("The secret associated with the provider."),
      })
      .strict()
      .optional(),
  })
  .strict();

const clusterPropertiesSchema = z
  .object({
    openShiftVersion: z.string().min(1).describe("Version of OpenShift used when creating the cluster."),
    agentPoolProfiles: z.array(agentPoolProfileSchema).optional().describe("Configuration of OpenShift cluster VMs."),
    authProfile: z
      .object({ identityProviders: z.array(identityProviderSchema).optional() })
      .strict()
      .optional()
      .describe("Authentication profile for the cluster."),
    masterPoolProfile: z
      .object({
        count: z.number().int().min(0).describe("Number of masters (VMs)."),
        vmSize: z.string().min(1).describe("Size of the master VMs."),
        name: z.string().min(1).optional().describe("Unique name of the master pool profile."),
        osType: z.string().min(1).optional().describe("Operating system type."),
        subnetCidr: z.string().min(1).optional().describe("Subnet CIDR for the peering."),
      })
      .strict()
      .optional()
      .describe("Configuration for OpenShift master VMs."),
    monitorProfile: z
      .object({
        enabled: z.boolean().optional().describe("Whether Log Analytics integration is enabled."),
        workspaceResourceID: z
          .string()
          .min(1)
          .optional()
          .describe("ARM resource ID of the Log Analytics workspace."),
      })
      .strict()
      .optional()
      .describe("Log Analytics integration configuration."),
    networkProfile: z
      .object({
        vnetCidr: z.string().min(1).optional().describe("CIDR for the OpenShift Vnet."),
        vnetId: z.string().min(1).optional().describe("ID of the Vnet created for the cluster."),
        peerVnetId: z.string().min(1).optional().describe("CIDR of the Vnet to peer."),
      })
      .strict()
      .optional()
      .describe("OpenShift networking configuration."),
    routerProfiles: z
      .array(
        z
          .object({
            name: z.string().min(1).optional().describe("Name of the router profile."),
            fqdn: z.string().min(1).optional().describe("Auto-allocated FQDN for the router."),
            publicSubdomain: z.string().min(1).optional().describe("DNS subdomain for the router."),
          })
          .strict()
      )
      .optional()
      .describe("Configuration for the OpenShift router(s)."),
  })
  .strict();

const clusterBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: tagsSchema.optional(),
    plan: z
      .object({
        name: z.string().min(1).optional(),
        product: z.string().min(1).optional(),
        promotionCode: z.string().min(1).optional(),
        publisher: z.string().min(1).optional(),
      })
      .strict()
      .optional()
      .describe("Purchase context for marketplace-backed resources."),
    properties: clusterPropertiesSchema,
  })
  .strict();

const listSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const itemSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: clusterBodySchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    tags: tagsSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
      name: "open_shift_managed_clusters_list",
      description: "Gets a list of OpenShift managed clusters in the specified subscription.",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "OpenShiftManagedClusters_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<OpenShiftManagedClusterListResult> =>
          client.listOpenShiftManagedClusters(parsed.subscriptionId)
        ),
    },
    {
      name: "open_shift_managed_clusters_list_by_resource_group",
      description: "Lists OpenShift managed clusters in the specified subscription and resource group.",
      method: "GET",
      path: COLLECTION_BY_GROUP_PATH,
      operationId: "OpenShiftManagedClusters_ListByResourceGroup",
      inputSchema: listByGroupSchema,
      handler: (input) =>
        run(listByGroupSchema, input, async (parsed): Promise<OpenShiftManagedClusterListResult> =>
          client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "open_shift_managed_clusters_get",
      description: "Gets the details of the managed OpenShift cluster with a specified resource group and name.",
      method: "GET",
      path: ITEM_PATH,
      operationId: "OpenShiftManagedClusters_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<OpenShiftManagedCluster> =>
          client.getOpenShiftManagedCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "open_shift_managed_clusters_create_or_update",
      description: "Creates or updates an OpenShift managed cluster with the specified configuration.",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "OpenShiftManagedClusters_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<OpenShiftManagedCluster> =>
          client.createOrUpdateOpenShiftManagedCluster(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.body as OpenShiftManagedClusterInput
          )
        ),
    },
    {
      name: "open_shift_managed_clusters_update_tags",
      description: "Updates an OpenShift managed cluster with the specified tags.",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "OpenShiftManagedClusters_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<OpenShiftManagedCluster> =>
          client.updateOpenShiftManagedClusterTags(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.tags
          )
        ),
    },
    {
      name: "open_shift_managed_clusters_delete",
      description: "Deletes the OpenShift managed cluster with a specified resource group and name.",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "OpenShiftManagedClusters_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<DeleteResult> =>
          client.deleteOpenShiftManagedCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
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
