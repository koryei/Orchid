import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Cluster,
  type ClusterCodeVersionsListResult,
  type ClusterCodeVersionsResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const SF_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric";
const LOCATION_BASE = `${SF_BASE}/locations/{location}`;
const CLUSTER_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The customer subscription identifier");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The version of the ServiceFabric resource provider api (defaults to 2016-09-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group to which the resource belongs or get created");

const clusterNameSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("The name of the cluster resource");

const locationSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The location for the cluster code versions, this is different from cluster location");

const clusterVersionSchema = z.string().min(1).max(64).describe("The cluster code version");

const environmentSchema = z.enum(["Windows", "Linux"]).describe("Cluster operating system");

const portRangeSchema = z
  .object({
    startPort: z.number().int().min(0).max(65535).describe("Starting port of a range of ports"),
    endPort: z.number().int().min(0).max(65535).describe("End port of a range of ports"),
  })
  .strict();

const settingsParameterSchema = z
  .object({
    name: z.string().min(1).describe("The name of settings property"),
    value: z.string().describe("The value of the property"),
  })
  .strict();

const settingsSectionSchema = z
  .object({
    name: z.string().min(1).describe("The name of settings section"),
    parameters: z.array(settingsParameterSchema).describe("Collection of settings in the section"),
  })
  .strict();

const certificateSchema = z
  .object({
    thumbprint: z.string().min(1).describe("Thumbprint of the primary certificate"),
    thumbprintSecondary: z.string().min(1).optional().describe("Thumbprint of the secondary certificate"),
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
      .describe("The local certificate store location"),
  })
  .strict();

const clientCertificateCommonNameSchema = z
  .object({
    certificateCommonName: z.string().min(1).describe("Certificate common name to be granted access"),
    certificateIssuerThumbprint: z.string().min(1).describe("Certificate issuer thumbprint"),
    isAdmin: z.boolean().describe("Is this certificate used for admin access from the client"),
  })
  .strict();

const clientCertificateThumbprintSchema = z
  .object({
    certificateThumbprint: z.string().min(1).describe("Certificate thumbprint"),
    isAdmin: z.boolean().describe("Is this certificate used for admin access from the client"),
  })
  .strict();

const nodeTypeSchema = z
  .object({
    name: z.string().min(1).describe("Name of the node type"),
    clientConnectionEndpointPort: z.number().int().describe("The TCP cluster management endpoint port"),
    httpGatewayEndpointPort: z.number().int().describe("The HTTP cluster management endpoint port"),
    isPrimary: z.boolean().describe("Mark this as the primary node type"),
    vmInstanceCount: z.number().int().min(1).max(2147483647).describe("The number of node instances"),
    applicationPorts: portRangeSchema.optional(),
    ephemeralPorts: portRangeSchema.optional(),
    durabilityLevel: z.enum(["Bronze", "Silver", "Gold"]).optional().describe("Node type durability Level"),
    reverseProxyEndpointPort: z.number().int().optional().describe("Endpoint used by reverse proxy"),
    placementProperties: z.record(z.string()).optional().describe("Placement tags applied to nodes"),
    capacities: z.record(z.string()).optional().describe("Capacity tags applied to nodes"),
  })
  .strict();

const healthPolicySchema = z
  .object({
    maxPercentUnhealthyNodes: z.number().int().min(0).max(100).optional(),
    maxPercentUnhealthyApplications: z.number().int().min(0).max(100).optional(),
  })
  .strict();

const deltaHealthPolicySchema = z
  .object({
    maxPercentDeltaUnhealthyNodes: z.number().int().min(0).max(100),
    maxPercentUpgradeDomainDeltaUnhealthyNodes: z.number().int().min(0).max(100),
    maxPercentDeltaUnhealthyApplications: z.number().int().min(0).max(100),
  })
  .strict();

const upgradePolicySchema = z
  .object({
    upgradeReplicaSetCheckTimeout: z.string().min(1).describe("Timeout for replica set upgrade to complete"),
    healthCheckWaitDuration: z.string().min(1).describe("Time to wait after completing an upgrade domain"),
    healthCheckStableDuration: z.string().min(1).describe("Time that health checks must pass continuously"),
    healthCheckRetryTimeout: z.string().min(1).describe("Time that health checks can fail continuously"),
    upgradeTimeout: z.string().min(1).describe("The upgrade timeout"),
    upgradeDomainTimeout: z.string().min(1).describe("The timeout for any upgrade domain"),
    healthPolicy: healthPolicySchema,
    deltaHealthPolicy: deltaHealthPolicySchema.optional(),
    forceRestart: z.boolean().optional().describe("Force node to restart or not"),
    overrideUserUpgradePolicy: z.boolean().optional().describe("Use the user defined upgrade policy or not"),
  })
  .strict();

const azureActiveDirectorySchema = z
  .object({
    clientApplication: z.string().min(1).optional().describe("Azure active directory client application id"),
    clusterApplication: z.string().min(1).optional().describe("Azure active directory cluster application id"),
    tenantId: z.string().min(1).optional().describe("Azure active directory tenant id"),
  })
  .strict();

const diagnosticsStorageAccountSchema = z
  .object({
    storageAccountName: z.string().min(1).describe("Diagnostics storage account name"),
    protectedAccountKeyName: z.string().min(1).describe("Protected Diagnostics storage key name"),
    blobEndpoint: z.string().min(1).describe("Diagnostics storage account blob endpoint"),
    queueEndpoint: z.string().min(1).describe("Diagnostics storage account queue endpoint"),
    tableEndpoint: z.string().min(1).describe("Diagnostics storage account table endpoint"),
  })
  .strict();

const clusterVersionDetailsSchema = z
  .object({
    codeVersion: z.string().min(1).optional().describe("The ServiceFabric runtime version of the cluster"),
    environment: environmentSchema.optional(),
    supportExpiryUtc: z.string().min(1).optional().describe("The date of expiry of support of the version"),
  })
  .strict();

const clusterPropertiesSchema = z
  .object({
    availableClusterVersions: z.array(clusterVersionDetailsSchema).optional(),
    azureActiveDirectory: azureActiveDirectorySchema.optional(),
    certificate: certificateSchema.optional(),
    clientCertificateCommonNames: z.array(clientCertificateCommonNameSchema).optional(),
    clientCertificateThumbprints: z.array(clientCertificateThumbprintSchema).optional(),
    clusterCodeVersion: z.string().min(1).optional().describe("The ServiceFabric code version running"),
    clusterEndpoint: z.string().min(1).optional(),
    clusterId: z.string().min(1).optional(),
    clusterState: z.string().min(1).optional(),
    diagnosticsStorageAccountConfig: diagnosticsStorageAccountSchema.optional(),
    fabricSettings: z.array(settingsSectionSchema).optional(),
    managementEndpoint: z.string().min(1).describe("The http management endpoint of the cluster"),
    nodeTypes: z.array(nodeTypeSchema).describe("The list of node types that make up the cluster"),
    provisioningState: z.enum(["Updating", "Succeeded", "Failed", "Canceled"]).optional(),
    reliabilityLevel: z.enum(["Bronze", "Silver", "Gold", "Platinum"]).optional(),
    reverseProxyCertificate: certificateSchema.optional(),
    upgradeDescription: upgradePolicySchema.optional(),
    upgradeMode: z.enum(["Automatic", "Manual"]).optional(),
    vmImage: z.string().min(1).optional().describe("The name of VM image VMSS has been configured with"),
  })
  .strict();

const clusterSchema = z
  .object({
    id: z.string().min(1).optional().describe("Resource ID"),
    location: z.string().min(1).describe("Resource location"),
    name: z.string().min(1).optional().describe("Resource name"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().min(1).optional().describe("Resource type"),
    properties: clusterPropertiesSchema.optional(),
  })
  .strict();

const clusterPropertiesUpdateSchema = z
  .object({
    certificate: certificateSchema.optional(),
    clientCertificateCommonNames: z.array(clientCertificateCommonNameSchema).optional(),
    clientCertificateThumbprints: z.array(clientCertificateThumbprintSchema).optional(),
    clusterCodeVersion: z.string().min(1).optional(),
    fabricSettings: z.array(settingsSectionSchema).optional(),
    nodeTypes: z.array(nodeTypeSchema).optional(),
    reliabilityLevel: z.enum(["Bronze", "Silver", "Gold"]).optional(),
    reverseProxyCertificate: certificateSchema.optional(),
    upgradeDescription: upgradePolicySchema.optional(),
    upgradeMode: z.enum(["Automatic", "Manual"]).optional(),
  })
  .strict();

const clusterUpdateParametersSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Cluster update parameters"),
    properties: clusterPropertiesUpdateSchema.optional(),
  })
  .strict();

const operationsSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterWriteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    cluster: clusterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterPatchSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    parameters: clusterUpdateParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const locationSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const locationVersionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    clusterVersion: clusterVersionSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const environmentSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    environment: environmentSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const environmentVersionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    environment: environmentSchema,
    clusterVersion: clusterVersionSchema,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available ServiceFabric REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.ServiceFabric/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "clusters_list",
      description: "List cluster resources in the subscription.",
      method: "GET",
      path: `${SF_BASE}/clusters`,
      operationId: "Clusters_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ClusterListResult> =>
          client.listClusters({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "cluster_versions_list",
      description: "List cluster code versions by location.",
      method: "GET",
      path: `${LOCATION_BASE}/clusterVersions`,
      operationId: "ClusterVersions_List",
      inputSchema: locationSchemaInput,
      handler: (input) =>
        run(locationSchemaInput, input, async (parsed): Promise<ClusterCodeVersionsListResult> =>
          client.listClusterVersions(parsed.location, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "cluster_versions_list_by_version",
      description: "List cluster code versions by version.",
      method: "GET",
      path: `${LOCATION_BASE}/clusterVersions/{clusterVersion}`,
      operationId: "ClusterVersions_ListByVersion",
      inputSchema: locationVersionSchema,
      handler: (input) =>
        run(locationVersionSchema, input, async (parsed): Promise<ClusterCodeVersionsListResult> =>
          client.listClusterVersionsByVersion(
            { location: parsed.location, clusterVersion: parsed.clusterVersion },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "cluster_versions_list_by_environment",
      description: "List cluster code versions by environment.",
      method: "GET",
      path: `${LOCATION_BASE}/environments/{environment}/clusterVersions`,
      operationId: "ClusterVersions_ListByEnvironment",
      inputSchema: environmentSchemaInput,
      handler: (input) =>
        run(environmentSchemaInput, input, async (parsed): Promise<ClusterCodeVersionsListResult> =>
          client.listClusterVersionsByEnvironment(
            { location: parsed.location, environment: parsed.environment },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "cluster_versions_get",
      description: "Get cluster code versions by environment and version.",
      method: "GET",
      path: `${LOCATION_BASE}/environments/{environment}/clusterVersions/{clusterVersion}`,
      operationId: "ClusterVersions_Get",
      inputSchema: environmentVersionSchema,
      handler: (input) =>
        run(environmentVersionSchema, input, async (parsed): Promise<ClusterCodeVersionsResult> =>
          client.getClusterVersion(
            {
              location: parsed.location,
              environment: parsed.environment,
              clusterVersion: parsed.clusterVersion,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_get",
      description: "Get a cluster resource.",
      method: "GET",
      path: CLUSTER_BASE,
      operationId: "Clusters_Get",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<Cluster> =>
          client.getCluster(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_create",
      description: "Create a cluster resource (long running operation).",
      method: "PUT",
      path: CLUSTER_BASE,
      operationId: "Clusters_Create",
      inputSchema: clusterWriteSchema,
      handler: (input) =>
        run(clusterWriteSchema, input, async (parsed): Promise<Cluster> => {
          const body: Cluster = parsed.cluster;
          return client.createCluster(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "clusters_update",
      description: "Update cluster configuration (long running operation).",
      method: "PATCH",
      path: CLUSTER_BASE,
      operationId: "Clusters_Update",
      inputSchema: clusterPatchSchema,
      handler: (input) =>
        run(clusterPatchSchema, input, async (parsed): Promise<Cluster> => {
          const body: ClusterUpdateParameters = parsed.parameters;
          return client.updateCluster(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "clusters_delete",
      description: "Delete a cluster resource.",
      method: "DELETE",
      path: CLUSTER_BASE,
      operationId: "Clusters_Delete",
      inputSchema: clusterParamsSchema,
      handler: (input) =>
        run(clusterParamsSchema, input, async (parsed): Promise<null> => {
          await client.deleteCluster(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "clusters_list_by_resource_group",
      description: "List cluster resources by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters",
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ClusterListResult> =>
          client.listClustersByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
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
