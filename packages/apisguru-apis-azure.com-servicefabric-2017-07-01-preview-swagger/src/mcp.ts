import { z } from "zod";
import {
  ApiError,
  ServiceFabricClient,
  type Cluster,
  type ClusterCodeVersionsListResult,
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

/** Semantic MCP server exposing every operation of the Service Fabric API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-2017-07-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The customer subscription identifier.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const clusterNameSchema = z.string().min(1).describe("The name of the cluster resource.");
const locationSchema = z.string().min(1).describe("The location for the cluster code versions.");
const codeVersionSchema = z
  .string()
  .min(1)
  .describe("The Service Fabric runtime version, for example 6.0.219.9494.");
const environmentSchema = z.enum(["Windows", "Linux"]).describe("Cluster operating system, the default means all.");

const endpointRangeSchema = z
  .object({
    endPort: z.number().int().describe("End port of a range of ports."),
    startPort: z.number().int().describe("Starting port of a range of ports."),
  })
  .strict();

const certificateSchema = z
  .object({
    thumbprint: z.string().min(1).describe("Thumbprint of the primary certificate."),
    thumbprintSecondary: z.string().optional().describe("Thumbprint of the secondary certificate."),
    x509StoreName: z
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
      .optional()
      .describe("The local certificate store location."),
  })
  .strict();

const clientCertificateCommonNameSchema = z
  .object({
    certificateCommonName: z.string().min(1).describe("The common name of the client certificate."),
    certificateIssuerThumbprint: z.string().min(1).describe("The issuer thumbprint of the client certificate."),
    isAdmin: z.boolean().describe("Indicates if the client certificate has admin access to the cluster."),
  })
  .strict();

const clientCertificateThumbprintSchema = z
  .object({
    certificateThumbprint: z.string().min(1).describe("The thumbprint of the client certificate."),
    isAdmin: z.boolean().describe("Indicates if the client certificate has admin access to the cluster."),
  })
  .strict();

const diagnosticsStorageAccountConfigSchema = z
  .object({
    blobEndpoint: z.string().min(1).describe("The blob endpoint of the azure storage account."),
    protectedAccountKeyName: z.string().min(1).describe("The protected diagnostics storage key name."),
    queueEndpoint: z.string().min(1).describe("The queue endpoint of the azure storage account."),
    storageAccountName: z.string().min(1).describe("The Azure storage account name."),
    tableEndpoint: z.string().min(1).describe("The table endpoint of the azure storage account."),
  })
  .strict();

const settingsParameterSchema = z
  .object({
    name: z.string().min(1).describe("The parameter name of fabric setting."),
    value: z.string().min(1).describe("The parameter value of fabric setting."),
  })
  .strict();

const settingsSectionSchema = z
  .object({
    name: z.string().min(1).describe("The section name of the fabric settings."),
    parameters: z.array(settingsParameterSchema).describe("The collection of parameters in the section."),
  })
  .strict();

const nodeTypeSchema = z
  .object({
    applicationPorts: endpointRangeSchema.optional().describe("The ports used by applications."),
    capacities: z.record(z.string()).optional().describe("The capacity tags applied to the nodes in the node type."),
    clientConnectionEndpointPort: z.number().int().describe("The TCP cluster management endpoint port."),
    durabilityLevel: z
      .enum(["Bronze", "Silver", "Gold"])
      .optional()
      .describe("The durability level of the node type."),
    ephemeralPorts: endpointRangeSchema.optional().describe("The ephemeral ports used by the node type."),
    httpGatewayEndpointPort: z.number().int().describe("The HTTP cluster management endpoint port."),
    isPrimary: z.boolean().describe("The node type on which system services will run."),
    name: z.string().min(1).describe("The name of the node type."),
    placementProperties: z
      .record(z.string())
      .optional()
      .describe("The placement tags applied to nodes in the node type."),
    reverseProxyEndpointPort: z.number().int().optional().describe("The endpoint used by reverse proxy."),
    vmInstanceCount: z.number().int().min(1).describe("The number of nodes in the node type."),
  })
  .strict();

const clusterHealthPolicySchema = z
  .object({
    maxPercentUnhealthyApplications: z.number().int().min(0).max(100).optional(),
    maxPercentUnhealthyNodes: z.number().int().min(0).max(100).optional(),
  })
  .strict();

const clusterUpgradeDeltaHealthPolicySchema = z
  .object({
    maxPercentDeltaUnhealthyApplications: z.number().int().min(0).max(100),
    maxPercentDeltaUnhealthyNodes: z.number().int().min(0).max(100),
    maxPercentUpgradeDomainDeltaUnhealthyNodes: z.number().int().min(0).max(100),
  })
  .strict();

const clusterUpgradePolicySchema = z
  .object({
    deltaHealthPolicy: clusterUpgradeDeltaHealthPolicySchema.optional(),
    forceRestart: z.boolean().optional(),
    healthCheckRetryTimeout: z.string().min(1),
    healthCheckStableDuration: z.string().min(1),
    healthCheckWaitDuration: z.string().min(1),
    healthPolicy: clusterHealthPolicySchema,
    upgradeDomainTimeout: z.string().min(1),
    upgradeReplicaSetCheckTimeout: z.string().min(1),
    upgradeTimeout: z.string().min(1),
  })
  .strict();

const azureActiveDirectorySchema = z
  .object({
    clientApplication: z.string().optional().describe("Azure active directory client application id."),
    clusterApplication: z.string().optional().describe("Azure active directory cluster application id."),
    tenantId: z.string().optional().describe("Azure active directory tenant id."),
  })
  .strict();

const clusterVersionDetailsSchema = z
  .object({
    codeVersion: z.string().optional().describe("The Service Fabric runtime version of the cluster."),
    environment: z.enum(["Windows", "Linux"]).optional().describe("Cluster operating system."),
    supportExpiryUtc: z.string().optional().describe("The date of expiry of support of the version."),
  })
  .strict();

const clusterPropertiesSchema = z
  .object({
    addOnFeatures: z
      .array(z.enum(["RepairManager", "DnsService", "BackupRestoreService"]))
      .optional()
      .describe("The list of add-on features to enable in the cluster."),
    availableClusterVersions: z
      .array(clusterVersionDetailsSchema)
      .optional()
      .describe("The Service Fabric runtime versions available for this cluster."),
    azureActiveDirectory: azureActiveDirectorySchema.optional(),
    certificate: certificateSchema.optional(),
    clientCertificateCommonNames: z.array(clientCertificateCommonNameSchema).optional(),
    clientCertificateThumbprints: z.array(clientCertificateThumbprintSchema).optional(),
    clusterCodeVersion: z.string().optional().describe("The Service Fabric runtime version of the cluster."),
    clusterEndpoint: z.string().optional().describe("The Azure Resource Provider endpoint."),
    clusterId: z.string().optional().describe("A service generated unique identifier for the cluster."),
    clusterState: z
      .enum([
        "WaitingForNodes",
        "Deploying",
        "BaselineUpgrade",
        "UpdatingUserConfiguration",
        "UpdatingUserCertificate",
        "UpdatingInfrastructure",
        "EnforcingClusterVersion",
        "UpgradeServiceUnreachable",
        "AutoScale",
        "Ready",
      ])
      .optional()
      .describe("The current state of the cluster."),
    diagnosticsStorageAccountConfig: diagnosticsStorageAccountConfigSchema.optional(),
    fabricSettings: z.array(settingsSectionSchema).optional(),
    managementEndpoint: z.string().min(1).describe("The http management endpoint of the cluster."),
    nodeTypes: z.array(nodeTypeSchema).describe("The list of node types in the cluster."),
    provisioningState: z
      .enum(["Updating", "Succeeded", "Failed", "Canceled"])
      .optional()
      .describe("The provisioning state of the cluster resource."),
    reliabilityLevel: z
      .enum(["None", "Bronze", "Silver", "Gold", "Platinum"])
      .optional()
      .describe("The reliability level sets the replica set size of system services."),
    reverseProxyCertificate: certificateSchema.optional(),
    upgradeDescription: clusterUpgradePolicySchema.optional(),
    upgradeMode: z.enum(["Automatic", "Manual"]).optional().describe("The upgrade mode of the cluster."),
    vmImage: z.string().optional().describe("The VM image VMSS has been configured with."),
  })
  .strict();

const clusterSchema: z.ZodType<Cluster> = z
  .object({
    id: z.string().optional().describe("Azure resource ID."),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional().describe("Azure resource name."),
    properties: clusterPropertiesSchema.optional().describe("The cluster resource properties."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Azure resource type."),
  })
  .strict();

const clusterPropertiesUpdateSchema = z
  .object({
    addOnFeatures: z.array(z.enum(["RepairManager", "DnsService", "BackupRestoreService"])).optional(),
    certificate: certificateSchema.optional(),
    clientCertificateCommonNames: z.array(clientCertificateCommonNameSchema).optional(),
    clientCertificateThumbprints: z.array(clientCertificateThumbprintSchema).optional(),
    clusterCodeVersion: z.string().optional(),
    fabricSettings: z.array(settingsSectionSchema).optional(),
    nodeTypes: z.array(nodeTypeSchema).optional(),
    reliabilityLevel: z.enum(["Bronze", "Silver", "Gold"]).optional(),
    reverseProxyCertificate: certificateSchema.optional(),
    upgradeDescription: clusterUpgradePolicySchema.optional(),
    upgradeMode: z.enum(["Automatic", "Manual"]).optional(),
  })
  .strict();

const clusterUpdateParametersSchema: z.ZodType<ClusterUpdateParameters> = z
  .object({
    properties: clusterPropertiesUpdateSchema.optional().describe("The cluster update properties."),
    tags: z.record(z.string()).optional().describe("Cluster update parameters tags."),
  })
  .strict();

const noInputSchema = z.object({}).strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const versionsByLocationSchema = z
  .object({ subscriptionId: subscriptionIdSchema, location: locationSchema })
  .strict();

const versionByLocationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    clusterVersion: codeVersionSchema,
  })
  .strict();

const versionsByEnvironmentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    environment: environmentSchema,
  })
  .strict();

const versionByEnvironmentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    environment: environmentSchema,
    clusterVersion: codeVersionSchema,
  })
  .strict();

const clusterKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
  })
  .strict();

const clusterCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    body: clusterSchema.describe("The cluster resource."),
  })
  .strict();

const clusterUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    body: clusterUpdateParametersSchema.describe("The cluster properties to update."),
  })
  .strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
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
export function createMcpTools(client: ServiceFabricClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available ServiceFabric Resource Manager REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.ServiceFabric/operations",
      operationId: "Operations_List",
      inputSchema: noInputSchema,
      handler: (input) =>
        run(noInputSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "clusters_list",
      description: "List cluster resources in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters",
      operationId: "Clusters_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ClusterListResult> => client.listClusters(parsed.subscriptionId)
        ),
    },
    {
      name: "cluster_versions_list",
      description: "List cluster code versions by location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions",
      operationId: "ClusterVersions_List",
      inputSchema: versionsByLocationSchema,
      handler: (input) =>
        run(
          versionsByLocationSchema,
          input,
          async (parsed): Promise<ClusterCodeVersionsListResult> =>
            client.listClusterVersions(parsed.subscriptionId, parsed.location)
        ),
    },
    {
      name: "cluster_versions_get",
      description: "Get a cluster code version by location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}",
      operationId: "ClusterVersions_Get",
      inputSchema: versionByLocationSchema,
      handler: (input) =>
        run(
          versionByLocationSchema,
          input,
          async (parsed): Promise<ClusterCodeVersionsListResult> =>
            client.getClusterVersion(parsed.subscriptionId, parsed.location, parsed.clusterVersion)
        ),
    },
    {
      name: "cluster_versions_list_by_environment",
      description: "List cluster code versions by environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions",
      operationId: "ClusterVersions_ListByEnvironment",
      inputSchema: versionsByEnvironmentSchema,
      handler: (input) =>
        run(
          versionsByEnvironmentSchema,
          input,
          async (parsed): Promise<ClusterCodeVersionsListResult> =>
            client.listClusterVersionsByEnvironment(parsed.subscriptionId, parsed.location, parsed.environment)
        ),
    },
    {
      name: "cluster_versions_get_by_environment",
      description: "Get a cluster code version by environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}",
      operationId: "ClusterVersions_GetByEnvironment",
      inputSchema: versionByEnvironmentSchema,
      handler: (input) =>
        run(
          versionByEnvironmentSchema,
          input,
          async (parsed): Promise<ClusterCodeVersionsListResult> =>
            client.getClusterVersionByEnvironment(
              parsed.subscriptionId,
              parsed.location,
              parsed.environment,
              parsed.clusterVersion
            )
        ),
    },
    {
      name: "clusters_delete",
      description: "Delete a cluster resource.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      operationId: "Clusters_Delete",
      inputSchema: clusterKeySchema,
      handler: (input) =>
        run(clusterKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName);
          return null;
        }),
    },
    {
      name: "clusters_get",
      description: "Get a cluster resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      operationId: "Clusters_Get",
      inputSchema: clusterKeySchema,
      handler: (input) =>
        run(
          clusterKeySchema,
          input,
          async (parsed): Promise<Cluster> =>
            client.getCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName)
        ),
    },
    {
      name: "clusters_update",
      description: "Update cluster configuration.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      operationId: "Clusters_Update",
      inputSchema: clusterUpdateSchema,
      handler: (input) =>
        run(
          clusterUpdateSchema,
          input,
          async (parsed): Promise<Cluster> =>
            client.updateCluster(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.body
            )
        ),
    },
    {
      name: "clusters_create",
      description: "Create a ServiceFabric cluster.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      operationId: "Clusters_Create",
      inputSchema: clusterCreateSchema,
      handler: (input) =>
        run(
          clusterCreateSchema,
          input,
          async (parsed): Promise<Cluster> =>
            client.createCluster(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.body
            )
        ),
    },
    {
      name: "clusters_list_by_resource_group",
      description: "List cluster resources by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters",
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<ClusterListResult> =>
            client.listClustersByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ServiceFabricClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ServiceFabricClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ServiceFabricClient());
