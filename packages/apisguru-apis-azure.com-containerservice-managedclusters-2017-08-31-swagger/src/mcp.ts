import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessProfileParams,
  type ClientOptions,
  type CreateOrUpdateParams,
  type ManagedCluster,
  type ManagedClusterAccessProfile,
  type ManagedClusterListResult,
  type ManagedClusterParams,
  type ManagedClusterUpgradeProfile,
  type SubscriptionParams,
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

/** Semantic MCP server exposing every managed cluster operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-managedclusters-2017-08-31-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters";
const CLUSTER_PATH = `${RESOURCE_GROUP_PATH}/{resourceName}`;
const ACCESS_PROFILE_PATH = `${CLUSTER_PATH}/accessProfiles/{roleName}`;
const ACCESS_PROFILE_CREDENTIAL_PATH = `${ACCESS_PROFILE_PATH}/listCredential`;
const UPGRADE_PROFILE_PATH = `${CLUSTER_PATH}/upgradeProfiles/default`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2017-08-31");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Microsoft Azure subscription identifier");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const resourceNameSchema = z.string().min(1).describe("The name of the managed cluster resource");

const roleNameSchema = z
  .string()
  .min(1)
  .describe("The name of the role for the managed cluster access profile");

const subscriptionShape = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const clusterShape = {
  ...subscriptionShape,
  resourceGroupName: resourceGroupNameSchema,
  resourceName: resourceNameSchema,
};

const accessProfileShape = {
  ...clusterShape,
  roleName: roleNameSchema,
};

const tagsSchema = z.record(z.string()).describe("Resource tags");

const sshPublicKeySchema = z
  .object({
    keyData: z.string().describe("Certificate public key in PEM format"),
  })
  .strict();

const linuxProfileSchema = z
  .object({
    adminUsername: z.string().describe("The administrator username to use for Linux VMs"),
    ssh: z
      .object({
        publicKeys: z.array(sshPublicKeySchema).describe("SSH public keys"),
      })
      .strict(),
  })
  .strict();

const keyVaultSecretRefSchema = z
  .object({
    secretName: z.string(),
    vaultID: z.string(),
    version: z.string().optional(),
  })
  .strict();

const servicePrincipalProfileSchema = z
  .object({
    clientId: z.string().describe("The ID for the service principal"),
    keyVaultSecretRef: keyVaultSecretRefSchema.optional(),
    secret: z.string().optional().describe("The secret password associated with the service principal"),
  })
  .strict();

const agentPoolProfileSchema = z
  .object({
    count: z.number().int().min(1).max(100).optional(),
    dnsPrefix: z.string().optional(),
    fqdn: z.string().optional(),
    name: z.string(),
    osDiskSizeGB: z.number().int().min(0).max(1023).optional(),
    osType: z.enum(["Linux", "Windows"]).optional(),
    ports: z.array(z.number().int().min(1).max(65535)).optional(),
    storageProfile: z.enum(["StorageAccount", "ManagedDisks"]).optional(),
    vmSize: z.string(),
    vnetSubnetID: z.string().optional(),
  })
  .strict();

const clusterPropertiesSchema = z
  .object({
    agentPoolProfiles: z.array(agentPoolProfileSchema).optional(),
    dnsPrefix: z.string().optional(),
    fqdn: z.string().optional(),
    kubernetesVersion: z.string().optional(),
    linuxProfile: linuxProfileSchema.optional(),
    provisioningState: z.string().optional(),
    servicePrincipalProfile: servicePrincipalProfileSchema.optional(),
  })
  .strict();

const managedClusterSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().describe("Resource location"),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    properties: clusterPropertiesSchema.optional(),
  })
  .strict();

const listSchema = z.object(subscriptionShape).strict();

const listByResourceGroupSchema = z
  .object({ ...subscriptionShape, resourceGroupName: resourceGroupNameSchema })
  .strict();

const clusterSchema = z.object(clusterShape).strict();

const createOrUpdateSchema = z
  .object({
    ...clusterShape,
    body: managedClusterSchema.describe("Parameters supplied to create or update a managed cluster"),
  })
  .strict();

const accessProfileSchema = z.object(accessProfileShape).strict();

type ListInput = z.infer<typeof listSchema>;
type ListByResourceGroupInput = z.infer<typeof listByResourceGroupSchema>;
type ClusterInput = z.infer<typeof clusterSchema>;
type CreateOrUpdateInput = z.infer<typeof createOrUpdateSchema>;
type AccessProfileInput = z.infer<typeof accessProfileSchema>;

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
      name: "managed_clusters_list",
      description: `Gets a list of managed clusters in the specified subscription via GET ${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "ManagedClusters_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed: ListInput): Promise<ManagedClusterListResult> =>
          client.listManagedClusters({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_list_by_resource_group",
      description: `Lists managed clusters in the specified subscription and resource group via GET ${RESOURCE_GROUP_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_PATH,
      operationId: "ManagedClusters_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed: ListByResourceGroupInput): Promise<ManagedClusterListResult> =>
            client.listManagedClustersByResourceGroup({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_get",
      description: `Gets the details of a managed cluster via GET ${CLUSTER_PATH}.`,
      method: "GET",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_Get",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed: ClusterInput): Promise<ManagedCluster> =>
          client.getManagedCluster({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_create_or_update",
      description: `Creates or updates a managed cluster via PUT ${CLUSTER_PATH}.`,
      method: "PUT",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed: CreateOrUpdateInput): Promise<ManagedCluster> =>
            client.createOrUpdateManagedCluster({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_delete",
      description: `Deletes a managed cluster via DELETE ${CLUSTER_PATH}.`,
      method: "DELETE",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_Delete",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed: ClusterInput): Promise<void> =>
          client.deleteManagedCluster({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_get_access_profiles",
      description: `Gets the deprecated access profile of a managed cluster via GET ${ACCESS_PROFILE_PATH}.`,
      method: "GET",
      path: ACCESS_PROFILE_PATH,
      operationId: "ManagedClusters_GetAccessProfiles",
      inputSchema: accessProfileSchema,
      handler: (input) =>
        run(
          accessProfileSchema,
          input,
          async (parsed: AccessProfileInput): Promise<ManagedClusterAccessProfile> =>
            client.getAccessProfiles({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_get_access_profile",
      description: `Gets the access profile for a role of a managed cluster via POST ${ACCESS_PROFILE_CREDENTIAL_PATH}.`,
      method: "POST",
      path: ACCESS_PROFILE_CREDENTIAL_PATH,
      operationId: "ManagedClusters_GetAccessProfile",
      inputSchema: accessProfileSchema,
      handler: (input) =>
        run(
          accessProfileSchema,
          input,
          async (parsed: AccessProfileInput): Promise<ManagedClusterAccessProfile> =>
            client.getAccessProfile({ ...parsed })
        ),
    },
    {
      name: "managed_clusters_get_upgrade_profile",
      description: `Gets the upgrade profile of a managed cluster via GET ${UPGRADE_PROFILE_PATH}.`,
      method: "GET",
      path: UPGRADE_PROFILE_PATH,
      operationId: "ManagedClusters_GetUpgradeProfile",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(
          clusterSchema,
          input,
          async (parsed: ClusterInput): Promise<ManagedClusterUpgradeProfile> =>
            client.getUpgradeProfile({ ...parsed })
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

export type { ClientOptions, ManagedClusterParams, SubscriptionParams, AccessProfileParams, CreateOrUpdateParams };
