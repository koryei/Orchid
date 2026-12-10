import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Cluster,
  type ClusterCodeVersionsListResult,
  type ClusterListResult,
  type ClusterUpdateParameters,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Service Fabric cluster API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-cluster-2019-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric";
const CLUSTER_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";
const CLUSTER_COLLECTION_BASE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters";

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
  .describe('The version of the Service Fabric resource provider API (defaults to "2019-03-01")');

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const clusterNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("The name of the cluster resource");

const locationSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9]+$/)
  .describe("The location for the cluster code versions; this is different from cluster location");

const clusterVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The cluster code version");

const environmentSchema = z
  .enum(["Windows", "Linux"])
  .describe("The operating system of the cluster; the default means all");

const tagsSchema = z.record(z.string()).describe("Azure resource tags");

const portRangeSchema = z
  .object({
    startPort: z.number().int().min(0).max(65535).describe("Starting port of a range of ports"),
    endPort: z.number().int().min(0).max(65535).describe("End port of a range of ports"),
  })
  .strict();

const nodeTypeSchema = z
  .object({
    name: z.string().min(1).describe("The name of the node type"),
    isPrimary: z.boolean().describe("Whether system services run on this node type"),
    vmInstanceCount: z.number().int().min(1).max(2147483647).describe("The number of nodes in the node type"),
    clientConnectionEndpointPort: z.number().int().min(0).max(65535).describe("The TCP cluster management endpoint port"),
    httpGatewayEndpointPort: z.number().int().min(0).max(65535).describe("The HTTP cluster management endpoint port"),
    durabilityLevel: z.enum(["Bronze", "Silver", "Gold"]).optional(),
    applicationPorts: portRangeSchema.optional(),
    ephemeralPorts: portRangeSchema.optional(),
    reverseProxyEndpointPort: z.number().int().min(0).max(65535).optional(),
    capacities: z.record(z.string()).optional(),
    placementProperties: z.record(z.string()).optional(),
  })
  .strict();

const fabricSettingParameterSchema = z
  .object({
    name: z.string().min(1).describe("The parameter name of the fabric setting"),
    value: z.string().describe("The parameter value of the fabric setting"),
  })
  .strict();

const fabricSettingSectionSchema = z
  .object({
    name: z.string().min(1).describe("The section name of the fabric settings"),
    parameters: z.array(fabricSettingParameterSchema).describe("The collection of parameters in the section"),
  })
  .strict();

const certificateSchema = z
  .object({
    thumbprint: z.string().min(1).describe("Thumbprint of the primary certificate"),
    thumbprintSecondary: z.string().optional(),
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
      .optional(),
  })
  .strict();

const clientCertificateCommonNameSchema = z
  .object({
    certificateCommonName: z.string().min(1),
    certificateIssuerThumbprint: z.string().min(1),
    isAdmin: z.boolean(),
  })
  .strict();

const clientCertificateThumbprintSchema = z
  .object({
    certificateThumbprint: z.string().min(1),
    isAdmin: z.boolean(),
  })
  .strict();

const serverCertificateCommonNameSchema = z
  .object({
    certificateCommonName: z.string().min(1),
    certificateIssuerThumbprint: z.string().min(1),
  })
  .strict();

const serverCertificateCommonNamesSchema = z
  .object({
    commonNames: z.array(serverCertificateCommonNameSchema).optional(),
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
      .optional(),
  })
  .strict();

const clusterPropertiesSchema = z
  .object({
    managementEndpoint: z.string().url().describe("The http management endpoint of the cluster"),
    nodeTypes: z.array(nodeTypeSchema).min(1).describe("The list of node types in the cluster"),
    addOnFeatures: z
      .array(z.enum(["RepairManager", "DnsService", "BackupRestoreService", "ResourceMonitorService"]))
      .optional(),
    azureActiveDirectory: z
      .object({
        clientApplication: z.string().optional(),
        clusterApplication: z.string().optional(),
        tenantId: z.string().optional(),
      })
      .strict()
      .optional(),
    certificate: certificateSchema.optional(),
    certificateCommonNames: serverCertificateCommonNamesSchema.optional(),
    clientCertificateCommonNames: z.array(clientCertificateCommonNameSchema).optional(),
    clientCertificateThumbprints: z.array(clientCertificateThumbprintSchema).optional(),
    clusterCodeVersion: z.string().optional(),
    eventStoreServiceEnabled: z.boolean().optional(),
    fabricSettings: z.array(fabricSettingSectionSchema).optional(),
    reliabilityLevel: z.enum(["None", "Bronze", "Silver", "Gold", "Platinum"]).optional(),
    reverseProxyCertificate: certificateSchema.optional(),
    reverseProxyCertificateCommonNames: serverCertificateCommonNamesSchema.optional(),
    upgradeMode: z.enum(["Automatic", "Manual"]).optional(),
    vmImage: z.string().optional(),
  })
  .strict();

const clusterSchema = z
  .object({
    location: z.string().min(1).describe("Azure resource location"),
    tags: tagsSchema.optional(),
    properties: clusterPropertiesSchema.optional(),
  })
  .strict();

const clusterPropertiesUpdateSchema = z
  .object({
    addOnFeatures: z
      .array(z.enum(["RepairManager", "DnsService", "BackupRestoreService", "ResourceMonitorService"]))
      .optional(),
    certificate: certificateSchema.optional(),
    certificateCommonNames: serverCertificateCommonNamesSchema.optional(),
    clientCertificateCommonNames: z.array(clientCertificateCommonNameSchema).optional(),
    clientCertificateThumbprints: z.array(clientCertificateThumbprintSchema).optional(),
    clusterCodeVersion: z.string().optional(),
    eventStoreServiceEnabled: z.boolean().optional(),
    fabricSettings: z.array(fabricSettingSectionSchema).optional(),
    nodeTypes: z.array(nodeTypeSchema).optional(),
    reliabilityLevel: z.enum(["None", "Bronze", "Silver", "Gold", "Platinum"]).optional(),
    reverseProxyCertificate: certificateSchema.optional(),
    upgradeMode: z.enum(["Automatic", "Manual"]).optional(),
  })
  .strict();

const clusterUpdateParametersSchema = z
  .object({
    tags: tagsSchema.optional(),
    properties: clusterPropertiesUpdateSchema.optional(),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const locationOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterVersionSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    clusterVersion: clusterVersionSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const environmentOnlySchema = z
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

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createClusterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    cluster: clusterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateClusterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    parameters: clusterUpdateParametersSchema,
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
      description: "Lists all of the available Service Fabric resource provider API operations.",
      method: "GET",
      path: "/providers/Microsoft.ServiceFabric/operations",
      operationId: "Operations_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "clusters_list",
      description: "Gets the list of Service Fabric cluster resources created in the specified subscription.",
      method: "GET",
      path: `${PROVIDER_BASE}/clusters`,
      operationId: "Clusters_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ClusterListResult> =>
          client.listClusters({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "cluster_versions_list",
      description: "Gets the list of Service Fabric cluster code versions available for the specified location.",
      method: "GET",
      path: `${PROVIDER_BASE}/locations/{location}/clusterVersions`,
      operationId: "ClusterVersions_List",
      inputSchema: locationOnlySchema,
      handler: (input) =>
        run(locationOnlySchema, input, async (parsed): Promise<ClusterCodeVersionsListResult> =>
          client.listClusterVersions(parsed.location, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "cluster_versions_get",
      description: "Gets information about a Service Fabric cluster code version available in the specified location.",
      method: "GET",
      path: `${PROVIDER_BASE}/locations/{location}/clusterVersions/{clusterVersion}`,
      operationId: "ClusterVersions_Get",
      inputSchema: clusterVersionSchemaInput,
      handler: (input) =>
        run(clusterVersionSchemaInput, input, async (parsed): Promise<ClusterCodeVersionsListResult> =>
          client.getClusterVersion(
            { location: parsed.location, clusterVersion: parsed.clusterVersion },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "cluster_versions_list_by_environment",
      description: "Gets the list of Service Fabric cluster code versions available for the specified environment.",
      method: "GET",
      path: `${PROVIDER_BASE}/locations/{location}/environments/{environment}/clusterVersions`,
      operationId: "ClusterVersions_ListByEnvironment",
      inputSchema: environmentOnlySchema,
      handler: (input) =>
        run(environmentOnlySchema, input, async (parsed): Promise<ClusterCodeVersionsListResult> =>
          client.listClusterVersionsByEnvironment(
            { location: parsed.location, environment: parsed.environment },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "cluster_versions_get_by_environment",
      description: "Gets information about a Service Fabric cluster code version available for the specified environment.",
      method: "GET",
      path: `${PROVIDER_BASE}/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}`,
      operationId: "ClusterVersions_GetByEnvironment",
      inputSchema: environmentVersionSchema,
      handler: (input) =>
        run(environmentVersionSchema, input, async (parsed): Promise<ClusterCodeVersionsListResult> =>
          client.getClusterVersionByEnvironment(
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
      name: "clusters_list_by_resource_group",
      description: "Gets the list of Service Fabric cluster resources created in the specified resource group.",
      method: "GET",
      path: CLUSTER_COLLECTION_BASE,
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ClusterListResult> =>
          client.listClustersByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "clusters_get",
      description: "Gets a Service Fabric cluster resource.",
      method: "GET",
      path: CLUSTER_BASE,
      operationId: "Clusters_Get",
      inputSchema: clusterSchemaInput,
      handler: (input) =>
        run(clusterSchemaInput, input, async (parsed): Promise<Cluster> =>
          client.getCluster(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_create_or_update",
      description: "Creates or updates a Service Fabric cluster resource (long running operation).",
      method: "PUT",
      path: CLUSTER_BASE,
      operationId: "Clusters_CreateOrUpdate",
      inputSchema: createClusterSchema,
      handler: (input) =>
        run(createClusterSchema, input, async (parsed): Promise<Cluster> => {
          const body: Cluster = parsed.cluster;
          return client.createOrUpdateCluster(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "clusters_update",
      description: "Updates the configuration of a Service Fabric cluster resource (long running operation).",
      method: "PATCH",
      path: CLUSTER_BASE,
      operationId: "Clusters_Update",
      inputSchema: updateClusterSchema,
      handler: (input) =>
        run(updateClusterSchema, input, async (parsed): Promise<Cluster> => {
          const parameters: ClusterUpdateParameters = parsed.parameters;
          return client.updateCluster(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            parameters,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "clusters_delete",
      description: "Deletes a Service Fabric cluster resource.",
      method: "DELETE",
      path: CLUSTER_BASE,
      operationId: "Clusters_Delete",
      inputSchema: clusterSchemaInput,
      handler: (input) =>
        run(clusterSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteCluster(
            { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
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

export type { ClientOptions };
