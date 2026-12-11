import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AgentPool,
  type AgentPoolAvailableVersions,
  type AgentPoolListResult,
  type AgentPoolUpgradeProfile,
  type ClientOptions,
  type CredentialResults,
  type ManagedCluster,
  type ManagedClusterAADProfile,
  type ManagedClusterAccessProfile,
  type ManagedClusterListResult,
  type ManagedClusterServicePrincipalProfile,
  type ManagedClusterUpgradeProfile,
  type OperationListResult,
} from "./client";
import { MAX_JSON_DEPTH, jsonDepth, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the managedClusters RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-managedclusters-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ContainerService/operations";
const SUBSCRIPTION_CLUSTERS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters";
const GROUP_CLUSTERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters";
const CLUSTER_PATH = `${GROUP_CLUSTERS_PATH}/{resourceName}`;
const ACCESS_PROFILE_CREDENTIAL_PATH = `${CLUSTER_PATH}/accessProfiles/{roleName}/listCredential`;
const AGENT_POOLS_PATH = `${CLUSTER_PATH}/agentPools`;
const AGENT_POOL_PATH = `${AGENT_POOLS_PATH}/{agentPoolName}`;
const AGENT_POOL_UPGRADE_PROFILE_PATH = `${AGENT_POOL_PATH}/upgradeProfiles/default`;
const AVAILABLE_AGENT_POOL_VERSIONS_PATH = `${CLUSTER_PATH}/availableAgentPoolVersions`;
const CLUSTER_ADMIN_CREDENTIAL_PATH = `${CLUSTER_PATH}/listClusterAdminCredential`;
const CLUSTER_USER_CREDENTIAL_PATH = `${CLUSTER_PATH}/listClusterUserCredential`;
const RESET_AAD_PROFILE_PATH = `${CLUSTER_PATH}/resetAADProfile`;
const RESET_SERVICE_PRINCIPAL_PATH = `${CLUSTER_PATH}/resetServicePrincipalProfile`;
const CLUSTER_UPGRADE_PROFILE_PATH = `${CLUSTER_PATH}/upgradeProfiles/default`;

const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const MAX_STRING = 512;
const MAX_TAG_ENTRIES = 64;
const MAX_ARRAY_ENTRIES = 256;

function findPollutionKey(value: unknown, depth: number): string | null {
  if (depth > MAX_JSON_DEPTH) {
    return null;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      const found = findPollutionKey(entry, depth + 1);
      if (found !== null) {
        return found;
      }
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) {
        return key;
      }
      const found = findPollutionKey(entry, depth + 1);
      if (found !== null) {
        return found;
      }
    }
  }
  return null;
}

/** Reject prototype-pollution keys and over-deep payloads on every tool input. */
function harden<Schema extends z.ZodTypeAny>(schema: Schema): Schema {
  return schema.superRefine((value: unknown, ctx) => {
    if (findPollutionKey(value, 0) !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Prototype pollution key rejected" });
    }
    if (jsonDepth(value) > MAX_JSON_DEPTH) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Input nesting too deep" });
    }
  }) as unknown as Schema;
}

/** Bounded, control-character-free string schema (ReDoS / injection guard). */
function boundedString(max: number, description: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Control characters are not allowed")
    .describe(description) as unknown as z.ZodString;
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, "api-version must look like 2019-06-01")
  .optional()
  .describe("Client API version query parameter, e.g. 2019-06-01");

const subscriptionIdSchema = boundedString(
  64,
  "Subscription credentials which uniquely identify Microsoft Azure subscription"
);

const resourceGroupNameSchema = boundedString(90, "The name of the resource group");

const resourceNameSchema = boundedString(63, "The name of the managed cluster resource");

const agentPoolNameSchema = boundedString(63, "The name of the agent pool");

const roleNameSchema = boundedString(64, "The name of the role for managed cluster accessProfile resource");

const tagsSchema = z
  .record(z.string().max(MAX_STRING))
  .refine((value) => Object.keys(value).length <= MAX_TAG_ENTRIES, "Too many tags")
  .describe("Resource tags");

const osTypeSchema = z.enum(["Linux", "Windows"]).describe("OsType to be used to specify os type");

const agentPoolTypeSchema = z
  .enum(["VirtualMachineScaleSets", "AvailabilitySet"])
  .describe("AgentPoolType represents types of an agent pool");

const scaleSetPrioritySchema = z
  .enum(["Low", "Regular"])
  .describe("ScaleSetPriority to be used to specify virtual machine scale set priority");

const scaleSetEvictionPolicySchema = z
  .enum(["Delete", "Deallocate"])
  .describe("Eviction policy for low priority virtual machine scale set");

const sshPublicKeySchema = z
  .object({ keyData: z.string().max(MAX_STRING).optional().describe("Certificate public key data") })
  .passthrough();

const linuxProfileSchema = z
  .object({
    adminUsername: boundedString(64, "The administrator username to use for Linux VMs"),
    ssh: z
      .object({ publicKeys: z.array(sshPublicKeySchema).min(1).max(MAX_ARRAY_ENTRIES) })
      .passthrough()
      .describe("SSH configuration for Linux-based VMs"),
  })
  .passthrough();

const windowsProfileSchema = z
  .object({
    adminUsername: boundedString(64, "The administrator username to use for Windows VMs"),
    adminPassword: z.string().max(MAX_STRING).optional().describe("The administrator password to use for Windows VMs"),
  })
  .passthrough();

const networkProfileSchema = z
  .object({
    dnsServiceIP: z.string().max(MAX_STRING).optional(),
    dockerBridgeCidr: z.string().max(MAX_STRING).optional(),
    loadBalancerSku: z.enum(["standard", "basic"]).optional(),
    networkPlugin: z.enum(["azure", "kubenet"]).optional(),
    networkPolicy: z.enum(["calico", "azure"]).optional(),
    podCidr: z.string().max(MAX_STRING).optional(),
    serviceCidr: z.string().max(MAX_STRING).optional(),
  })
  .passthrough();

const aadProfileSchema = z
  .object({
    clientAppID: boundedString(MAX_STRING, "The client AAD application ID"),
    serverAppID: boundedString(MAX_STRING, "The server AAD application ID"),
    serverAppSecret: z.string().max(MAX_STRING).optional().describe("The server AAD application secret"),
    tenantID: z.string().max(MAX_STRING).optional().describe("The AAD tenant ID to use for authentication"),
  })
  .strict()
  .describe("AADProfile specifies attributes for Azure Active Directory integration");

const servicePrincipalProfileSchema = z
  .object({
    clientId: boundedString(MAX_STRING, "The ID for the service principal"),
    secret: z.string().max(MAX_STRING).optional().describe("The secret password associated with the service principal"),
  })
  .strict()
  .describe("Information about a service principal identity for the cluster");

const agentPoolProfilePropertiesSchema = z
  .object({
    availabilityZones: z.array(z.string().max(MAX_STRING)).max(MAX_ARRAY_ENTRIES).optional(),
    count: z.number().int().min(0).max(1000).optional(),
    enableAutoScaling: z.boolean().optional(),
    enableNodePublicIP: z.boolean().optional(),
    maxCount: z.number().int().min(0).max(1000).optional(),
    maxPods: z.number().int().min(0).max(250).optional(),
    minCount: z.number().int().min(0).max(1000).optional(),
    nodeTaints: z.array(z.string().max(MAX_STRING)).max(MAX_ARRAY_ENTRIES).optional(),
    orchestratorVersion: z.string().max(64).optional(),
    osDiskSizeGB: z.number().int().min(0).max(1023).optional(),
    osType: osTypeSchema.optional(),
    scaleSetEvictionPolicy: scaleSetEvictionPolicySchema.optional(),
    scaleSetPriority: scaleSetPrioritySchema.optional(),
    type: agentPoolTypeSchema.optional(),
    vmSize: z.string().max(MAX_STRING).optional(),
    vnetSubnetID: z.string().max(MAX_STRING).optional(),
  })
  .passthrough();

const clusterPropertiesSchema = z
  .object({
    aadProfile: aadProfileSchema.optional(),
    addonProfiles: z
      .record(
        z
          .object({
            enabled: z.boolean(),
            config: z.record(z.string().max(MAX_STRING)).optional(),
          })
          .passthrough()
      )
      .optional(),
    agentPoolProfiles: z
      .array(
        agentPoolProfilePropertiesSchema
          .extend({ name: boundedString(12, "Unique name of the agent pool profile") })
          .passthrough()
      )
      .max(MAX_ARRAY_ENTRIES)
      .optional(),
    apiServerAuthorizedIPRanges: z.array(z.string().max(MAX_STRING)).max(MAX_ARRAY_ENTRIES).optional(),
    dnsPrefix: z.string().max(MAX_STRING).optional(),
    enablePodSecurityPolicy: z.boolean().optional(),
    enableRBAC: z.boolean().optional(),
    kubernetesVersion: z.string().max(64).optional(),
    linuxProfile: linuxProfileSchema.optional(),
    networkProfile: networkProfileSchema.optional(),
    nodeResourceGroup: z.string().max(MAX_STRING).optional(),
    servicePrincipalProfile: servicePrincipalProfileSchema.optional(),
    windowsProfile: windowsProfileSchema.optional(),
  })
  .passthrough();

const clusterSchema = z
  .object({
    location: boundedString(MAX_STRING, "Resource location"),
    tags: tagsSchema.optional(),
    identity: z
      .object({ type: z.enum(["SystemAssigned", "None"]).optional() })
      .passthrough()
      .optional(),
    properties: clusterPropertiesSchema.optional(),
  })
  .passthrough()
  .describe("Managed cluster definition");

const agentPoolSchema = z
  .object({
    properties: agentPoolProfilePropertiesSchema.optional(),
  })
  .passthrough()
  .describe("Agent Pool definition");

const tagsObjectSchema = z
  .object({ tags: tagsSchema.optional() })
  .strict()
  .describe("Tags object for patch operations");

const operationsListSchema = harden(z.object({ apiVersion: apiVersionSchema }).strict());

const subscriptionSchema = harden(
  z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict()
);

const resourceGroupSchema = harden(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      apiVersion: apiVersionSchema,
    })
    .strict()
);

const clusterParamsSchema = harden(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      resourceName: resourceNameSchema,
      apiVersion: apiVersionSchema,
    })
    .strict()
);

const clusterBodySchema = harden(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      resourceName: resourceNameSchema,
      apiVersion: apiVersionSchema,
      body: clusterSchema,
    })
    .strict()
);

const clusterTagsBodySchema = harden(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      resourceName: resourceNameSchema,
      apiVersion: apiVersionSchema,
      body: tagsObjectSchema,
    })
    .strict()
);

const accessProfileSchema = harden(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      resourceName: resourceNameSchema,
      roleName: roleNameSchema,
      apiVersion: apiVersionSchema,
    })
    .strict()
);

const resetAadProfileSchema = harden(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      resourceName: resourceNameSchema,
      apiVersion: apiVersionSchema,
      body: aadProfileSchema,
    })
    .strict()
);

const resetServicePrincipalSchema = harden(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      resourceName: resourceNameSchema,
      apiVersion: apiVersionSchema,
      body: servicePrincipalProfileSchema,
    })
    .strict()
);

const agentPoolParamsSchema = harden(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      resourceName: resourceNameSchema,
      agentPoolName: agentPoolNameSchema,
      apiVersion: apiVersionSchema,
    })
    .strict()
);

const agentPoolBodySchema = harden(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      resourceName: resourceNameSchema,
      agentPoolName: agentPoolNameSchema,
      apiVersion: apiVersionSchema,
      body: agentPoolSchema,
    })
    .strict()
);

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
      content: [{ type: "text", text: redactSecrets(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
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
      description: `Gets a list of compute operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "managed_clusters_list",
      description: `Gets a list of managed clusters in the specified subscription from GET ${SUBSCRIPTION_CLUSTERS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_CLUSTERS_PATH,
      operationId: "ManagedClusters_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ManagedClusterListResult> =>
          client.managedClustersList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_clusters_list_by_resource_group",
      description: `Lists managed clusters in the specified subscription and resource group from GET ${GROUP_CLUSTERS_PATH}.`,
      method: "GET",
      path: GROUP_CLUSTERS_PATH,
      operationId: "ManagedClusters_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ManagedClusterListResult> =>
          client.managedClustersListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_clusters_get",
      description: `Gets the details of a managed cluster from GET ${CLUSTER_PATH}.`,
      method: "GET",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_Get",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<ManagedCluster> =>
          client.managedClustersGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_clusters_create_or_update",
      description: `Creates or updates a managed cluster from PUT ${CLUSTER_PATH}.`,
      method: "PUT",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_CreateOrUpdate",
      inputSchema: clusterBodySchema,
      handler: (input) =>
        run(clusterBodySchema, input, async (parsed): Promise<ManagedCluster> =>
          client.managedClustersCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ManagedCluster
          )
        ),
    },
    {
      name: "managed_clusters_update_tags",
      description: `Updates tags on a managed cluster from PATCH ${CLUSTER_PATH}.`,
      method: "PATCH",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_UpdateTags",
      inputSchema: clusterTagsBodySchema,
      handler: (input) =>
        run(clusterTagsBodySchema, input, async (parsed): Promise<ManagedCluster> =>
          client.managedClustersUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            },
            { tags: parsed.body.tags }
          )
        ),
    },
    {
      name: "managed_clusters_delete",
      description: `Deletes a managed cluster from DELETE ${CLUSTER_PATH}.`,
      method: "DELETE",
      path: CLUSTER_PATH,
      operationId: "ManagedClusters_Delete",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<undefined> => {
          await client.managedClustersDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "managed_clusters_get_access_profile",
      description: `Gets an access profile of a managed cluster from POST ${ACCESS_PROFILE_CREDENTIAL_PATH}.`,
      method: "POST",
      path: ACCESS_PROFILE_CREDENTIAL_PATH,
      operationId: "ManagedClusters_GetAccessProfile",
      inputSchema: accessProfileSchema,
      handler: (input) =>
        run(accessProfileSchema, input, async (parsed): Promise<ManagedClusterAccessProfile> =>
          client.managedClustersGetAccessProfile({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            roleName: parsed.roleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_clusters_list_cluster_admin_credentials",
      description: `Gets cluster admin credential of a managed cluster from POST ${CLUSTER_ADMIN_CREDENTIAL_PATH}.`,
      method: "POST",
      path: CLUSTER_ADMIN_CREDENTIAL_PATH,
      operationId: "ManagedClusters_ListClusterAdminCredentials",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<CredentialResults> =>
          client.managedClustersListClusterAdminCredentials({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_clusters_list_cluster_user_credentials",
      description: `Gets cluster user credential of a managed cluster from POST ${CLUSTER_USER_CREDENTIAL_PATH}.`,
      method: "POST",
      path: CLUSTER_USER_CREDENTIAL_PATH,
      operationId: "ManagedClusters_ListClusterUserCredentials",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<CredentialResults> =>
          client.managedClustersListClusterUserCredentials({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_clusters_reset_aad_profile",
      description: `Update the AAD Profile for a managed cluster from POST ${RESET_AAD_PROFILE_PATH}.`,
      method: "POST",
      path: RESET_AAD_PROFILE_PATH,
      operationId: "ManagedClusters_ResetAADProfile",
      inputSchema: resetAadProfileSchema,
      handler: (input) =>
        run(resetAadProfileSchema, input, async (parsed): Promise<undefined> => {
          await client.managedClustersResetAADProfile(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ManagedClusterAADProfile
          );
          return undefined;
        }),
    },
    {
      name: "managed_clusters_reset_service_principal_profile",
      description: `Update the service principal Profile for a managed cluster from POST ${RESET_SERVICE_PRINCIPAL_PATH}.`,
      method: "POST",
      path: RESET_SERVICE_PRINCIPAL_PATH,
      operationId: "ManagedClusters_ResetServicePrincipalProfile",
      inputSchema: resetServicePrincipalSchema,
      handler: (input) =>
        run(resetServicePrincipalSchema, input, async (parsed): Promise<undefined> => {
          await client.managedClustersResetServicePrincipalProfile(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ManagedClusterServicePrincipalProfile
          );
          return undefined;
        }),
    },
    {
      name: "managed_clusters_get_upgrade_profile",
      description: `Gets the upgrade profile of a managed cluster from GET ${CLUSTER_UPGRADE_PROFILE_PATH}.`,
      method: "GET",
      path: CLUSTER_UPGRADE_PROFILE_PATH,
      operationId: "ManagedClusters_GetUpgradeProfile",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<ManagedClusterUpgradeProfile> =>
          client.managedClustersGetUpgradeProfile({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "agent_pools_list",
      description: `Gets a list of agent pools in the specified managed cluster from GET ${AGENT_POOLS_PATH}.`,
      method: "GET",
      path: AGENT_POOLS_PATH,
      operationId: "AgentPools_List",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<AgentPoolListResult> =>
          client.agentPoolsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "agent_pools_get",
      description: `Gets the details of an agent pool from GET ${AGENT_POOL_PATH}.`,
      method: "GET",
      path: AGENT_POOL_PATH,
      operationId: "AgentPools_Get",
      inputSchema: agentPoolParamsSchema,
      handler: (input) =>
        run(agentPoolParamsSchema, input, async (parsed): Promise<AgentPool> =>
          client.agentPoolsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            agentPoolName: parsed.agentPoolName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "agent_pools_create_or_update",
      description: `Creates or updates an agent pool from PUT ${AGENT_POOL_PATH}.`,
      method: "PUT",
      path: AGENT_POOL_PATH,
      operationId: "AgentPools_CreateOrUpdate",
      inputSchema: agentPoolBodySchema,
      handler: (input) =>
        run(agentPoolBodySchema, input, async (parsed): Promise<AgentPool> =>
          client.agentPoolsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              agentPoolName: parsed.agentPoolName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as AgentPool
          )
        ),
    },
    {
      name: "agent_pools_delete",
      description: `Deletes an agent pool from DELETE ${AGENT_POOL_PATH}.`,
      method: "DELETE",
      path: AGENT_POOL_PATH,
      operationId: "AgentPools_Delete",
      inputSchema: agentPoolParamsSchema,
      handler: (input) =>
        run(agentPoolParamsSchema, input, async (parsed): Promise<undefined> => {
          await client.agentPoolsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            agentPoolName: parsed.agentPoolName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "agent_pools_get_upgrade_profile",
      description: `Gets the upgrade profile of an agent pool from GET ${AGENT_POOL_UPGRADE_PROFILE_PATH}.`,
      method: "GET",
      path: AGENT_POOL_UPGRADE_PROFILE_PATH,
      operationId: "AgentPools_GetUpgradeProfile",
      inputSchema: agentPoolParamsSchema,
      handler: (input) =>
        run(agentPoolParamsSchema, input, async (parsed): Promise<AgentPoolUpgradeProfile> =>
          client.agentPoolsGetUpgradeProfile({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            agentPoolName: parsed.agentPoolName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "agent_pools_get_available_agent_pool_versions",
      description: `Gets a list of supported versions for the specified agent pool from GET ${AVAILABLE_AGENT_POOL_VERSIONS_PATH}.`,
      method: "GET",
      path: AVAILABLE_AGENT_POOL_VERSIONS_PATH,
      operationId: "AgentPools_GetAvailableAgentPoolVersions",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<AgentPoolAvailableVersions> =>
          client.agentPoolsGetAvailableAgentPoolVersions({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
