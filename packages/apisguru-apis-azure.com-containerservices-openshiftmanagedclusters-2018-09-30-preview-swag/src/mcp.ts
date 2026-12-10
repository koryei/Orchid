import { z } from "zod";
import {
  ApiError,
  OpenShiftManagedClustersClient,
  type OpenShiftManagedCluster,
  type OpenShiftManagedClusterListResult,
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

/** Semantic MCP server exposing every operation of the OpenShift Managed Clusters API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerservices-openshiftmanagedclusters-2018-09-30-preview-swag";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const resourceNameSchema = z.string().min(1).describe("The name of the OpenShift managed cluster resource.");

const osTypeSchema = z.enum(["Linux", "Windows"]).describe("OsType of the cluster VM.");
const agentPoolRoleSchema = z.enum(["compute", "infra"]).describe("Role of the agent pool.");

const agentPoolProfileSchema = z
  .object({
    count: z.number().int().describe("Number of agents (VMs) to host docker containers."),
    name: z.string().min(1).describe("Unique name of the pool profile."),
    osType: osTypeSchema.optional(),
    role: agentPoolRoleSchema.optional(),
    subnetCidr: z.string().optional().describe("Subnet CIDR for the peering."),
    vmSize: z.string().min(1).describe("Size of the OpenShift VM."),
  })
  .strict();

const identityProviderSchema = z
  .object({
    kind: z.string().min(1).describe("The kind of the identity provider."),
    clientId: z.string().optional().describe("The clientId associated with the provider."),
    secret: z.string().optional().describe("The secret associated with the provider."),
    tenantId: z.string().optional().describe("The tenantId associated with the provider."),
  })
  .strict();

const authProfileSchema = z
  .object({
    identityProviders: z
      .array(
        z
          .object({
            name: z.string().optional().describe("Name of the provider."),
            provider: identityProviderSchema.optional(),
          })
          .strict()
      )
      .optional()
      .describe("Type of authentication profile to use."),
  })
  .strict();

const masterPoolProfileSchema = z
  .object({
    count: z.number().int().describe("Number of masters (VMs) to host docker containers."),
    name: z.string().optional().describe("Unique name of the master pool profile."),
    osType: osTypeSchema.optional(),
    subnetCidr: z.string().optional().describe("Subnet CIDR for the peering."),
    vmSize: z.string().min(1).describe("Size of the OpenShift VM."),
  })
  .strict();

const networkProfileSchema = z
  .object({
    peerVnetId: z.string().optional().describe("CIDR of the Vnet to peer."),
    vnetCidr: z.string().optional().describe("CIDR for the OpenShift Vnet."),
  })
  .strict();

const routerProfileSchema = z
  .object({
    fqdn: z.string().optional().describe("Auto-allocated FQDN for the OpenShift router."),
    name: z.string().optional().describe("Name of the router profile."),
    publicSubdomain: z.string().optional().describe("DNS subdomain for the OpenShift router."),
  })
  .strict();

const clusterPropertiesSchema = z
  .object({
    agentPoolProfiles: z.array(agentPoolProfileSchema).optional(),
    authProfile: authProfileSchema.optional(),
    fqdn: z.string().optional().describe("User-specified FQDN for the OpenShift API server."),
    masterPoolProfile: masterPoolProfileSchema.optional(),
    networkProfile: networkProfileSchema.optional(),
    openShiftVersion: z.string().min(1).describe("Version of OpenShift used when creating the cluster."),
    provisioningState: z.string().optional().describe("The current deployment or provisioning state."),
    publicHostname: z.string().optional().describe("Optional user-specified FQDN for the OpenShift API server."),
    routerProfiles: z.array(routerProfileSchema).optional(),
  })
  .strict();

const openShiftManagedClusterSchema: z.ZodType<OpenShiftManagedCluster> = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    plan: z
      .object({
        name: z.string().optional().describe("The plan ID."),
        product: z.string().optional().describe("The product of the image from the marketplace."),
        promotionCode: z.string().optional().describe("The promotion code."),
        publisher: z.string().optional().describe("The publisher ID."),
      })
      .strict()
      .optional(),
    properties: clusterPropertiesSchema.optional(),
  })
  .strict();

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const clusterKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: openShiftManagedClusterSchema.describe("Parameters supplied to the Create or Update operation."),
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: tagsObjectSchema.describe("Parameters supplied to the Update Tags operation."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OpenShiftManagedClustersClient): readonly McpTool[] {
  return [
    {
      name: "open_shift_managed_clusters_list",
      description: "Gets a list of OpenShift managed clusters in the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters",
      operationId: "OpenShiftManagedClusters_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<OpenShiftManagedClusterListResult> => client.list(parsed.subscriptionId)
        ),
    },
    {
      name: "open_shift_managed_clusters_list_by_resource_group",
      description: "Lists OpenShift managed clusters in the specified subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters",
      operationId: "OpenShiftManagedClusters_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<OpenShiftManagedClusterListResult> =>
            client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "open_shift_managed_clusters_get",
      description: "Gets the details of the managed OpenShift cluster with a specified resource group and name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
      operationId: "OpenShiftManagedClusters_Get",
      inputSchema: clusterKeySchema,
      handler: (input) =>
        run(
          clusterKeySchema,
          input,
          async (parsed): Promise<OpenShiftManagedCluster> =>
            client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "open_shift_managed_clusters_create_or_update",
      description:
        "Creates or updates an OpenShift managed cluster with the specified configuration for agents and OpenShift version.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
      operationId: "OpenShiftManagedClusters_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<OpenShiftManagedCluster> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceName,
              parsed.body
            )
        ),
    },
    {
      name: "open_shift_managed_clusters_update_tags",
      description: "Updates an OpenShift managed cluster with the specified tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
      operationId: "OpenShiftManagedClusters_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<OpenShiftManagedCluster> =>
            client.updateTags(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceName,
              parsed.body
            )
        ),
    },
    {
      name: "open_shift_managed_clusters_delete",
      description: "Deletes the OpenShift managed cluster with a specified resource group and name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
      operationId: "OpenShiftManagedClusters_Delete",
      inputSchema: clusterKeySchema,
      handler: (input) =>
        run(clusterKeySchema, input, async (parsed): Promise<null> => {
          await client.remove(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName);
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OpenShiftManagedClustersClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OpenShiftManagedClustersClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OpenShiftManagedClustersClient());
