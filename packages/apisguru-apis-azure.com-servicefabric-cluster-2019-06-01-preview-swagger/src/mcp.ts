import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Cluster,
  type ClusterCodeVersionsListResult,
  type ClusterEnvironment,
  type ClusterListResult,
  type ClusterUpdateParameters,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Service Fabric RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-cluster-2019-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ServiceFabric/operations";
const CLUSTERS_SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters";
const LOCATION_VERSIONS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions";
const LOCATION_VERSION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}";
const ENVIRONMENT_VERSIONS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions";
const ENVIRONMENT_VERSION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}";
const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";
const CLUSTERS_RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters";

/** Build a closed (`additionalProperties: false`) Zod object schema. */
function strictObject<Shape extends z.ZodRawShape>(shape: Shape): z.ZodObject<Shape, "strict"> {
  return z.object(shape).strict();
}

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The version of the Service Fabric resource provider API, defaults to 2019-06-01-preview");

const subscriptionIdSchema = z.string().min(1).describe("The customer subscription identifier");

const locationSchema = z
  .string()
  .min(1)
  .describe("The location for the cluster code versions, which differs from the cluster location");

const clusterVersionSchema = z
  .string()
  .min(1)
  .describe("The Service Fabric runtime code version, e.g. 6.1.480.9494");

const environmentSchema = z
  .enum(["Windows", "Linux"])
  .describe("The operating system of the cluster; the default means all");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const clusterNameSchema = z.string().min(1).describe("The name of the cluster resource");

const tagsSchema = z.record(z.string()).describe("Azure resource tags as a flat string map");

const portRangeSchema = strictObject({
  startPort: z.number().int().describe("Starting port of a range of ports"),
  endPort: z.number().int().describe("End port of a range of ports"),
});

const settingsParameterSchema = strictObject({
  name: z.string().describe("The parameter name of the fabric setting"),
  value: z.string().describe("The parameter value of the fabric setting"),
});

const settingsSectionSchema = strictObject({
  name: z.string().describe("The section name of the fabric settings"),
  parameters: z.array(settingsParameterSchema).describe("The collection of parameters in the section"),
});

const nodeTypeSchema = strictObject({
  applicationPorts: portRangeSchema.optional().describe("The range of ports for application endpoints"),
  capacities: z.record(z.string()).optional().describe("Capacity tags applied to nodes of the node type"),
  clientConnectionEndpointPort: z.number().int().describe("The TCP cluster management endpoint port"),
  durabilityLevel: z.enum(["Bronze", "Silver", "Gold"]).optional().describe("The durability level"),
  ephemeralPorts: portRangeSchema.optional().describe("The ephemeral port range"),
  httpGatewayEndpointPort: z.number().int().describe("The HTTP cluster management endpoint port"),
  isPrimary: z.boolean().describe("Whether system services run on this node type"),
  name: z.string().describe("The name of the node type"),
  placementProperties: z.record(z.string()).optional().describe("Placement tags applied to the node type"),
  reverseProxyEndpointPort: z.number().int().optional().describe("The endpoint used by reverse proxy"),
  vmInstanceCount: z.number().int().min(1).describe("The number of nodes in the node type"),
});

const storeNameSchema = z
  .enum([
    "AddressBook",
    "AuthRoot",
    "CertificateAuthority",
    "Disallowed",
    "My",
    "Root",
    "TrustedPeople",
    "TrustedPublisher",
  ])
  .describe("The local certificate store location");

const certificateSchema = strictObject({
  thumbprint: z.string().describe("Thumbprint of the primary certificate"),
  thumbprintSecondary: z.string().optional().describe("Thumbprint of the secondary certificate"),
  x509StoreName: storeNameSchema.optional(),
});

const serverCertificateCommonNameSchema = strictObject({
  certificateCommonName: z.string().describe("The common name of the server certificate"),
  certificateIssuerThumbprint: z.string().describe("The issuer thumbprint of the server certificate"),
});

const serverCertificateCommonNamesSchema = strictObject({
  commonNames: z.array(serverCertificateCommonNameSchema).optional().describe("The server certificates"),
  x509StoreName: storeNameSchema.optional(),
});

const clientCertificateCommonNameSchema = strictObject({
  certificateCommonName: z.string().describe("The common name of the client certificate"),
  certificateIssuerThumbprint: z.string().describe("The issuer thumbprint of the client certificate"),
  isAdmin: z.boolean().describe("Whether the client certificate has admin access"),
});

const clientCertificateThumbprintSchema = strictObject({
  certificateThumbprint: z.string().describe("The thumbprint of the client certificate"),
  isAdmin: z.boolean().describe("Whether the client certificate has admin access"),
});

const serviceTypeHealthPolicySchema = strictObject({
  maxPercentUnhealthyServices: z.number().int().min(0).max(100).optional(),
});

const applicationHealthPolicySchema = strictObject({
  defaultServiceTypeHealthPolicy: serviceTypeHealthPolicySchema.optional(),
  serviceTypeHealthPolicies: z.record(serviceTypeHealthPolicySchema).optional(),
});

const clusterHealthPolicySchema = strictObject({
  applicationHealthPolicies: z.record(applicationHealthPolicySchema).optional(),
  maxPercentUnhealthyApplications: z.number().int().min(0).max(100).optional(),
  maxPercentUnhealthyNodes: z.number().int().min(0).max(100).optional(),
});

const serviceTypeDeltaHealthPolicySchema = strictObject({
  maxPercentDeltaUnhealthyServices: z.number().int().min(0).max(100).optional(),
});

const applicationDeltaHealthPolicySchema = strictObject({
  defaultServiceTypeDeltaHealthPolicy: serviceTypeDeltaHealthPolicySchema.optional(),
  serviceTypeDeltaHealthPolicies: z.record(serviceTypeDeltaHealthPolicySchema).optional(),
});

const clusterUpgradeDeltaHealthPolicySchema = strictObject({
  applicationDeltaHealthPolicies: z.record(applicationDeltaHealthPolicySchema).optional(),
  maxPercentDeltaUnhealthyApplications: z.number().int().min(0).max(100),
  maxPercentDeltaUnhealthyNodes: z.number().int().min(0).max(100),
  maxPercentUpgradeDomainDeltaUnhealthyNodes: z.number().int().min(0).max(100),
});

const clusterUpgradePolicySchema = strictObject({
  deltaHealthPolicy: clusterUpgradeDeltaHealthPolicySchema.optional(),
  forceRestart: z.boolean().optional(),
  healthCheckRetryTimeout: z.string(),
  healthCheckStableDuration: z.string(),
  healthCheckWaitDuration: z.string(),
  healthPolicy: clusterHealthPolicySchema,
  upgradeDomainTimeout: z.string(),
  upgradeReplicaSetCheckTimeout: z.string(),
  upgradeTimeout: z.string(),
});

const diagnosticsStorageAccountConfigSchema = strictObject({
  blobEndpoint: z.string(),
  protectedAccountKeyName: z.string(),
  protectedAccountKeyName2: z.string().optional(),
  queueEndpoint: z.string(),
  storageAccountName: z.string(),
  tableEndpoint: z.string(),
});

const azureActiveDirectorySchema = strictObject({
  clientApplication: z.string().optional(),
  clusterApplication: z.string().optional(),
  tenantId: z.string().optional(),
});

const addOnFeaturesSchema = z.enum([
  "RepairManager",
  "DnsService",
  "BackupRestoreService",
  "ResourceMonitorService",
]);

const reliabilityLevelSchema = z.enum(["None", "Bronze", "Silver", "Gold", "Platinum"]);

const upgradeModeSchema = z.enum(["Automatic", "Manual"]);

const clusterPropertiesSchema = strictObject({
  addOnFeatures: z.array(addOnFeaturesSchema).optional(),
  azureActiveDirectory: azureActiveDirectorySchema.optional(),
  certificate: certificateSchema.optional(),
  certificateCommonNames: serverCertificateCommonNamesSchema.optional(),
  clientCertificateCommonNames: z.array(clientCertificateCommonNameSchema).optional(),
  clientCertificateThumbprints: z.array(clientCertificateThumbprintSchema).optional(),
  clusterCodeVersion: z.string().optional().describe("The Service Fabric runtime version of the cluster"),
  diagnosticsStorageAccountConfig: diagnosticsStorageAccountConfigSchema.optional(),
  eventStoreServiceEnabled: z.boolean().optional(),
  fabricSettings: z.array(settingsSectionSchema).optional(),
  managementEndpoint: z.string().describe("The http management endpoint of the cluster"),
  nodeTypes: z.array(nodeTypeSchema).describe("The list of node types in the cluster"),
  reliabilityLevel: reliabilityLevelSchema.optional(),
  reverseProxyCertificate: certificateSchema.optional(),
  reverseProxyCertificateCommonNames: serverCertificateCommonNamesSchema.optional(),
  upgradeDescription: clusterUpgradePolicySchema.optional(),
  upgradeMode: upgradeModeSchema.optional(),
  vmImage: z.string().optional(),
});

const clusterPropertiesUpdateSchema = strictObject({
  addOnFeatures: z.array(addOnFeaturesSchema).optional(),
  certificate: certificateSchema.optional(),
  certificateCommonNames: serverCertificateCommonNamesSchema.optional(),
  clientCertificateCommonNames: z.array(clientCertificateCommonNameSchema).optional(),
  clientCertificateThumbprints: z.array(clientCertificateThumbprintSchema).optional(),
  clusterCodeVersion: z.string().optional(),
  eventStoreServiceEnabled: z.boolean().optional(),
  fabricSettings: z.array(settingsSectionSchema).optional(),
  nodeTypes: z.array(nodeTypeSchema).optional(),
  reliabilityLevel: reliabilityLevelSchema.optional(),
  reverseProxyCertificate: certificateSchema.optional(),
  upgradeDescription: clusterUpgradePolicySchema.optional(),
  upgradeMode: upgradeModeSchema.optional(),
});

const clusterSchema = strictObject({
  location: z.string().describe("Azure resource location"),
  tags: tagsSchema.optional(),
  etag: z.string().optional().describe("Azure resource etag (read only)"),
  id: z.string().optional().describe("Azure resource identifier (read only)"),
  name: z.string().optional().describe("Azure resource name (read only)"),
  type: z.string().optional().describe("Azure resource type (read only)"),
  properties: clusterPropertiesSchema.optional(),
});

const clusterUpdateSchema = strictObject({
  tags: tagsSchema.optional(),
  properties: clusterPropertiesUpdateSchema.optional(),
});

const operationsListSchema = strictObject({
  apiVersion: apiVersionSchema,
});

const clustersListSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
});

const clusterVersionsListSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  location: locationSchema,
  apiVersion: apiVersionSchema,
});

const clusterVersionsGetSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  location: locationSchema,
  clusterVersion: clusterVersionSchema,
  apiVersion: apiVersionSchema,
});

const clusterVersionsListByEnvironmentSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  location: locationSchema,
  environment: environmentSchema,
  apiVersion: apiVersionSchema,
});

const clusterVersionsGetByEnvironmentSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  location: locationSchema,
  environment: environmentSchema,
  clusterVersion: clusterVersionSchema,
  apiVersion: apiVersionSchema,
});

const clusterParamsSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  clusterName: clusterNameSchema,
  apiVersion: apiVersionSchema,
});

const clustersListByResourceGroupSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  apiVersion: apiVersionSchema,
});

const clustersCreateSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  clusterName: clusterNameSchema,
  apiVersion: apiVersionSchema,
  body: clusterSchema.describe("The cluster resource"),
});

const clustersUpdateSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  clusterName: clusterNameSchema,
  apiVersion: apiVersionSchema,
  body: clusterUpdateSchema.describe("The property value and property name used to update the cluster"),
});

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
      name: "operations_list",
      description: `Lists all available Service Fabric resource provider API operations from GET ${OPERATIONS_PATH}.`,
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
      name: "clusters_list",
      description: `Gets all Service Fabric cluster resources in the subscription from GET ${CLUSTERS_SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: CLUSTERS_SUBSCRIPTION_PATH,
      operationId: "Clusters_List",
      inputSchema: clustersListSchema,
      handler: (input) =>
        run(clustersListSchema, input, async (parsed): Promise<ClusterListResult> =>
          client.clustersList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "cluster_versions_list",
      description:
        "Gets all available code versions for Service Fabric cluster resources by location from GET " +
        `${LOCATION_VERSIONS_PATH}.`,
      method: "GET",
      path: LOCATION_VERSIONS_PATH,
      operationId: "ClusterVersions_List",
      inputSchema: clusterVersionsListSchema,
      handler: (input) =>
        run(clusterVersionsListSchema, input, async (parsed): Promise<ClusterCodeVersionsListResult> =>
          client.clusterVersionsList({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "cluster_versions_get",
      description:
        "Gets information about an available Service Fabric cluster code version from GET " +
        `${LOCATION_VERSION_PATH}.`,
      method: "GET",
      path: LOCATION_VERSION_PATH,
      operationId: "ClusterVersions_Get",
      inputSchema: clusterVersionsGetSchema,
      handler: (input) =>
        run(clusterVersionsGetSchema, input, async (parsed): Promise<ClusterCodeVersionsListResult> =>
          client.clusterVersionsGet({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            clusterVersion: parsed.clusterVersion,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "cluster_versions_list_by_environment",
      description:
        "Gets all available code versions for cluster resources by environment from GET " +
        `${ENVIRONMENT_VERSIONS_PATH}.`,
      method: "GET",
      path: ENVIRONMENT_VERSIONS_PATH,
      operationId: "ClusterVersions_ListByEnvironment",
      inputSchema: clusterVersionsListByEnvironmentSchema,
      handler: (input) =>
        run(
          clusterVersionsListByEnvironmentSchema,
          input,
          async (parsed): Promise<ClusterCodeVersionsListResult> =>
            client.clusterVersionsListByEnvironment({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              environment: parsed.environment satisfies ClusterEnvironment,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "cluster_versions_get_by_environment",
      description:
        "Gets information about an available cluster code version by environment from GET " +
        `${ENVIRONMENT_VERSION_PATH}.`,
      method: "GET",
      path: ENVIRONMENT_VERSION_PATH,
      operationId: "ClusterVersions_GetByEnvironment",
      inputSchema: clusterVersionsGetByEnvironmentSchema,
      handler: (input) =>
        run(
          clusterVersionsGetByEnvironmentSchema,
          input,
          async (parsed): Promise<ClusterCodeVersionsListResult> =>
            client.clusterVersionsGetByEnvironment({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              environment: parsed.environment satisfies ClusterEnvironment,
              clusterVersion: parsed.clusterVersion,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "clusters_delete",
      description: `Deletes a Service Fabric cluster resource with the specified name from DELETE ${CLUSTER_PATH}.`,
      method: "DELETE",
      path: CLUSTER_PATH,
      operationId: "Clusters_Delete",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<undefined> =>
          client.clustersDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "clusters_get",
      description: `Gets a Service Fabric cluster resource from GET ${CLUSTER_PATH}.`,
      method: "GET",
      path: CLUSTER_PATH,
      operationId: "Clusters_Get",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<Cluster> =>
          client.clustersGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "clusters_update",
      description: `Updates the configuration of a Service Fabric cluster resource with PATCH ${CLUSTER_PATH}.`,
      method: "PATCH",
      path: CLUSTER_PATH,
      operationId: "Clusters_Update",
      inputSchema: clustersUpdateSchema,
      handler: (input) =>
        run(clustersUpdateSchema, input, async (parsed): Promise<Cluster> =>
          client.clustersUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
            body: parsed.body satisfies ClusterUpdateParameters,
          })
        ),
    },
    {
      name: "clusters_create",
      description: `Creates or updates a Service Fabric cluster resource with PUT ${CLUSTER_PATH}.`,
      method: "PUT",
      path: CLUSTER_PATH,
      operationId: "Clusters_Create",
      inputSchema: clustersCreateSchema,
      handler: (input) =>
        run(clustersCreateSchema, input, async (parsed): Promise<Cluster> =>
          client.clustersCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "clusters_list_by_resource_group",
      description:
        "Gets all Service Fabric cluster resources in the resource group from GET " +
        `${CLUSTERS_RESOURCE_GROUP_PATH}.`,
      method: "GET",
      path: CLUSTERS_RESOURCE_GROUP_PATH,
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: clustersListByResourceGroupSchema,
      handler: (input) =>
        run(clustersListByResourceGroupSchema, input, async (parsed): Promise<ClusterListResult> =>
          client.clustersListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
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
