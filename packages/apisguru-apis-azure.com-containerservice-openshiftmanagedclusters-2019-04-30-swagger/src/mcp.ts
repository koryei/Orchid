import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CloudError,
  type ClientOptions,
  type ClusterParams,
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

/** Semantic MCP server exposing every operation of the OpenShift managed clusters API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-openshiftmanagedclusters-2019-04-30-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters";
const GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters";
const CLUSTER_BASE = `${GROUP_BASE}/{resourceName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Microsoft Azure subscription ID");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const resourceNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The name of the OpenShift managed cluster resource");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-04-30)");

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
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

const osTypeSchema = z.enum(["Linux", "Windows"]).describe("Operating system type of the nodes");

const agentPoolSchema = z
  .object({
    count: z.number().int().min(1).describe("Number of agents (VMs) to host docker containers"),
    name: z.string().min(1).describe("Unique name of the pool profile"),
    osType: osTypeSchema.optional(),
    role: z.enum(["compute", "infra"]).optional().describe("Role of the agent pool"),
    subnetCidr: z.string().min(1).optional().describe("Subnet CIDR for the peering"),
    vmSize: z.string().min(1).describe("Size of the OpenShift VMs"),
  })
  .strict();

const masterPoolSchema = z
  .object({
    count: z.number().int().min(1).describe("Number of masters (VMs) to host docker containers"),
    name: z.string().min(1).optional(),
    osType: osTypeSchema.optional(),
    subnetCidr: z.string().min(1).optional(),
    vmSize: z.string().min(1).describe("Size of the OpenShift VMs"),
  })
  .strict();

const identityProviderSchema = z
  .object({
    kind: z.string().min(1).describe("The kind of the identity provider"),
    name: z.string().min(1).optional().describe("Name of the provider"),
    clientId: z.string().min(1).optional(),
    customerAdminGroupId: z.string().min(1).optional(),
    secret: z.string().min(1).optional(),
    tenantId: z.string().min(1).optional(),
  })
  .strict();

const authProfileSchema = z
  .object({
    identityProviders: z.array(identityProviderSchema).optional(),
  })
  .strict();

const networkProfileSchema = z
  .object({
    peerVnetId: z.string().min(1).optional().describe("CIDR of the Vnet to peer"),
    vnetCidr: z.string().min(1).optional().describe("CIDR for the OpenShift Vnet"),
    vnetId: z.string().min(1).optional().describe("ID of the Vnet created for the cluster"),
  })
  .strict();

const routerProfileSchema = z
  .object({
    fqdn: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    publicSubdomain: z.string().min(1).optional(),
  })
  .strict();

const clusterPropertiesSchema = z
  .object({
    agentPoolProfiles: z.array(agentPoolSchema).optional(),
    authProfile: authProfileSchema.optional(),
    clusterVersion: z.string().min(1).optional(),
    fqdn: z.string().min(1).optional(),
    masterPoolProfile: masterPoolSchema.optional(),
    networkProfile: networkProfileSchema.optional(),
    openShiftVersion: z.string().min(1).describe("Version of OpenShift used when creating the cluster"),
    provisioningState: z.string().min(1).optional(),
    publicHostname: z.string().min(1).optional(),
    routerProfiles: z.array(routerProfileSchema).optional(),
  })
  .strict();

const purchasePlanSchema = z
  .object({
    name: z.string().min(1).optional(),
    product: z.string().min(1).optional(),
    promotionCode: z.string().min(1).optional(),
    publisher: z.string().min(1).optional(),
  })
  .strict();

const clusterBodySchema = z
  .object({
    id: z.string().min(1).optional(),
    location: z.string().min(1).describe("Resource location"),
    name: z.string().min(1).optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().min(1).optional(),
    plan: purchasePlanSchema.optional(),
    properties: clusterPropertiesSchema.optional(),
  })
  .strict();

const tagsBodySchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    parameters: clusterBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    parameters: tagsBodySchema,
    apiVersion: apiVersionSchema,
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

function clusterParams(parsed: { resourceGroupName: string; resourceName: string }): ClusterParams {
  return { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "open_shift_managed_clusters_list",
      description:
        "Gets a list of OpenShift managed clusters in the specified subscription. The operation returns properties of each OpenShift managed cluster.",
      method: "GET",
      path: PROVIDER_BASE,
      operationId: "OpenShiftManagedClusters_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<OpenShiftManagedClusterListResult> =>
          client.listClusters({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "open_shift_managed_clusters_list_by_resource_group",
      description:
        "Lists OpenShift managed clusters in the specified subscription and resource group. The operation returns properties of each OpenShift managed cluster.",
      method: "GET",
      path: GROUP_BASE,
      operationId: "OpenShiftManagedClusters_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<OpenShiftManagedClusterListResult> =>
          client.listClustersByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "open_shift_managed_clusters_delete",
      description: "Deletes the OpenShift managed cluster with a specified resource group and name.",
      method: "DELETE",
      path: CLUSTER_BASE,
      operationId: "OpenShiftManagedClusters_Delete",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<null> => {
          await client.deleteCluster(clusterParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "open_shift_managed_clusters_get",
      description:
        "Gets the details of the managed OpenShift cluster with a specified resource group and name.",
      method: "GET",
      path: CLUSTER_BASE,
      operationId: "OpenShiftManagedClusters_Get",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<OpenShiftManagedCluster> =>
          client.getCluster(clusterParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "open_shift_managed_clusters_update_tags",
      description: "Updates an OpenShift managed cluster with the specified tags.",
      method: "PATCH",
      path: CLUSTER_BASE,
      operationId: "OpenShiftManagedClusters_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<OpenShiftManagedCluster> => {
          const body: TagsObject = parsed.parameters;
          return client.updateClusterTags(clusterParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "open_shift_managed_clusters_create_or_update",
      description:
        "Creates or updates an OpenShift managed cluster with the specified configuration for agents and OpenShift version.",
      method: "PUT",
      path: CLUSTER_BASE,
      operationId: "OpenShiftManagedClusters_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<OpenShiftManagedCluster> => {
          const body: OpenShiftManagedCluster = parsed.parameters;
          return client.createOrUpdateCluster(clusterParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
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

export type { ClientOptions, CloudError };
