import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CloudError,
  type OpenShiftManagedCluster,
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

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-openshiftmanagedclusters-2018-09-30-preview-swagg";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters";
const RESOURCE_PATH = `${RESOURCE_GROUP_PATH}/{resourceName}`;

const VM_SIZES = [
  "Standard_D2s_v3",
  "Standard_D4s_v3",
  "Standard_D8s_v3",
  "Standard_D16s_v3",
  "Standard_D32s_v3",
  "Standard_D64s_v3",
  "Standard_DS4_v2",
  "Standard_DS5_v2",
  "Standard_F8s_v2",
  "Standard_F16s_v2",
  "Standard_F32s_v2",
  "Standard_F64s_v2",
  "Standard_F72s_v2",
  "Standard_F8s",
  "Standard_F16s",
  "Standard_E4s_v3",
  "Standard_E8s_v3",
  "Standard_E16s_v3",
  "Standard_E20s_v3",
  "Standard_E32s_v3",
  "Standard_E64s_v3",
  "Standard_GS2",
  "Standard_GS3",
  "Standard_GS4",
  "Standard_GS5",
  "Standard_DS12_v2",
  "Standard_DS13_v2",
  "Standard_DS14_v2",
  "Standard_DS15_v2",
  "Standard_L4s",
  "Standard_L8s",
  "Standard_L16s",
  "Standard_L32s",
] as const;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version (query parameter api-version), defaults to 2018-09-30-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const resourceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the OpenShift managed cluster resource");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags as a string to string map");

const osTypeSchema = z
  .enum(["Linux", "Windows"])
  .optional()
  .describe("OsType to be used to specify os type, defaults to Linux");

const vmSizeSchema = z
  .enum(VM_SIZES)
  .describe("Size of the OpenShift virtual machine");

const agentPoolProfileSchema = z
  .object({
    count: z.number().int().describe("Number of agents (VMs) to host docker containers"),
    name: z.string().describe("Unique name of the pool profile"),
    osType: osTypeSchema,
    role: z.enum(["compute", "infra"]).optional().describe("Role of the agent pool profile"),
    subnetCidr: z.string().optional().describe("Subnet CIDR for the peering"),
    vmSize: vmSizeSchema,
  })
  .strict();

const masterPoolProfileSchema = z
  .object({
    count: z.number().int().describe("Number of masters (VMs) to host docker containers"),
    name: z.string().optional().describe("Unique name of the master pool profile"),
    osType: osTypeSchema,
    subnetCidr: z.string().optional().describe("Subnet CIDR for the peering"),
    vmSize: vmSizeSchema,
  })
  .strict();

const identityProviderSchema = z
  .object({
    kind: z.string().describe("The kind of the provider"),
    clientId: z.string().optional().describe("The clientId associated with the provider"),
    customerAdminGroupId: z.string().optional().describe("The groupId granted cluster admin role"),
    secret: z.string().optional().describe("The secret associated with the provider"),
    tenantId: z.string().optional().describe("The tenantId associated with the provider"),
  })
  .strict();

const authProfileSchema = z
  .object({
    identityProviders: z
      .array(
        z
          .object({
            name: z.string().optional().describe("Name of the provider"),
            provider: identityProviderSchema.optional(),
          })
          .strict()
      )
      .optional()
      .describe("Type of authentication profile to use"),
  })
  .strict();

const networkProfileSchema = z
  .object({
    peerVnetId: z.string().optional().describe("CIDR of the Vnet to peer"),
    vnetCidr: z.string().optional().describe("CIDR for the OpenShift Vnet"),
  })
  .strict();

const routerProfileSchema = z
  .object({
    fqdn: z.string().optional().describe("Auto-allocated FQDN for the OpenShift router"),
    name: z.string().optional().describe("Name of the router profile"),
    publicSubdomain: z.string().optional().describe("DNS subdomain for OpenShift router"),
  })
  .strict();

const purchasePlanSchema = z
  .object({
    name: z.string().optional().describe("The plan ID"),
    product: z.string().optional().describe("The product of the marketplace image"),
    promotionCode: z.string().optional().describe("The promotion code"),
    publisher: z.string().optional().describe("The publisher ID"),
  })
  .strict();

const clusterBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: tagsSchema.optional(),
    plan: purchasePlanSchema.optional(),
    properties: z
      .object({
        agentPoolProfiles: z.array(agentPoolProfileSchema).optional(),
        authProfile: authProfileSchema.optional(),
        fqdn: z.string().optional(),
        masterPoolProfile: masterPoolProfileSchema.optional(),
        networkProfile: networkProfileSchema.optional(),
        openShiftVersion: z.string().min(1).describe("Version of OpenShift"),
        publicHostname: z.string().optional(),
        routerProfiles: z.array(routerProfileSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const tagsObjectSchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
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
    body: clusterBodySchema,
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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const body = error instanceof ApiError ? (error.body as CloudError | undefined) : undefined;
  const hint = body?.error?.message;
  const text = hint === undefined ? message : `${message} (${hint})`;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${text}` : text }],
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
      description: `Gets a list of OpenShift managed clusters in the specified subscription with GET ${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "OpenShiftManagedClusters_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<OpenShiftManagedClusterListResult> =>
            client.list({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "open_shift_managed_clusters_list_by_resource_group",
      description: `Lists OpenShift managed clusters in the specified subscription and resource group with GET ${RESOURCE_GROUP_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_PATH,
      operationId: "OpenShiftManagedClusters_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<OpenShiftManagedClusterListResult> =>
            client.listByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "open_shift_managed_clusters_get",
      description: `Gets the details of the managed OpenShift cluster with GET ${RESOURCE_PATH}.`,
      method: "GET",
      path: RESOURCE_PATH,
      operationId: "OpenShiftManagedClusters_Get",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(
          clusterSchema,
          input,
          async (parsed): Promise<OpenShiftManagedCluster> =>
            client.get({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "open_shift_managed_clusters_create_or_update",
      description: `Creates or updates an OpenShift managed cluster with PUT ${RESOURCE_PATH}.`,
      method: "PUT",
      path: RESOURCE_PATH,
      operationId: "OpenShiftManagedClusters_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<OpenShiftManagedCluster> =>
            client.createOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "open_shift_managed_clusters_update_tags",
      description: `Updates an OpenShift managed cluster with the specified tags using PATCH ${RESOURCE_PATH}.`,
      method: "PATCH",
      path: RESOURCE_PATH,
      operationId: "OpenShiftManagedClusters_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<OpenShiftManagedCluster> =>
            client.updateTags({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "open_shift_managed_clusters_delete",
      description: `Deletes the OpenShift managed cluster with DELETE ${RESOURCE_PATH}.`,
      method: "DELETE",
      path: RESOURCE_PATH,
      operationId: "OpenShiftManagedClusters_Delete",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<void> => {
          await client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          });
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
