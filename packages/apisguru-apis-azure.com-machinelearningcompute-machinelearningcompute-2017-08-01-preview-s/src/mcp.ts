import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AvailableOperations,
  type CheckSystemServicesUpdatesAvailableResponse,
  type ClusterParams,
  type OperationalizationCluster,
  type OperationalizationClusterCredentials,
  type OperationalizationClusterUpdateParameters,
  type PaginatedOperationalizationClustersList,
  type UpdateSystemServicesResponse,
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

/** Semantic MCP server exposing every operation of the Azure ML Compute Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningcompute-machinelearningcompute-2017-08-01-preview-s";
const SERVER_VERSION = "0.0.1";

const PROVIDER_BASE = "/providers/Microsoft.MachineLearningCompute";
const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningCompute";
const RESOURCE_GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute";
const CLUSTER_BASE = `${RESOURCE_GROUP_BASE}/operationalizationClusters/{clusterName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Azure subscription ID");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The Microsoft.MachineLearningCompute resource provider API version (defaults to 2017-08-01-preview)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the resource group in which the cluster is located");

const clusterNameSchema = z
  .string()
  .min(2)
  .max(90)
  .regex(/^[a-zA-Z][-\w.()]+[a-zA-Z0-9]$/)
  .describe("The name of the operationalization cluster");

const skiptokenSchema = z.string().min(1).optional().describe("Continuation token for pagination");

const providerSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    skiptoken: skiptokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    skiptoken: skiptokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const deleteClusterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    deleteAll: z.boolean().optional().describe("If true, deletes all resources associated with this cluster"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const servicePrincipalSchema = z
  .object({
    clientId: z.string().min(1).describe("The service principal client ID"),
    secret: z.string().min(1).describe("The service principal secret"),
  })
  .strict();

const acsClusterPropertiesSchema = z
  .object({
    agentCount: z.number().int().min(1).max(100).optional().describe("The number of agent nodes"),
    agentVmSize: z.string().min(1).optional().describe("The Azure VM size of the agent VM nodes"),
    masterCount: z.number().int().min(1).max(5).optional().describe("The number of master nodes"),
    orchestratorType: z.enum(["Kubernetes", "None"]).describe("Type of orchestrator"),
    orchestratorProperties: z
      .object({ servicePrincipal: servicePrincipalSchema.optional() })
      .strict()
      .optional(),
    systemServices: z
      .array(
        z
          .object({
            systemServiceType: z.enum(["None", "ScoringFrontEnd", "BatchFrontEnd"]),
            publicIpAddress: z.string().min(1).optional(),
            version: z.string().min(1).optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const clusterPropertiesSchema = z
  .object({
    clusterType: z.enum(["ACS", "Local"]).describe("The cluster type"),
    description: z.string().optional().describe("The description of the cluster"),
    appInsights: z.object({ resourceId: z.string().min(1).optional() }).strict().optional(),
    containerRegistry: z.object({ resourceId: z.string().min(1).optional() }).strict().optional(),
    storageAccount: z.object({ resourceId: z.string().min(1).optional() }).strict().optional(),
    containerService: acsClusterPropertiesSchema.optional(),
    globalServiceConfiguration: z
      .object({
        etag: z.string().optional(),
        autoScale: z
          .object({
            maxReplicas: z.number().int().min(1).optional(),
            minReplicas: z.number().int().min(1).optional(),
            refreshPeriodInSeconds: z.number().int().optional(),
            status: z.enum(["Enabled", "Disabled"]).optional(),
            targetUtilization: z.number().optional(),
          })
          .strict()
          .optional(),
        serviceAuth: z
          .object({
            primaryAuthKeyHash: z.string().min(1),
            secondaryAuthKeyHash: z.string().min(1),
          })
          .strict()
          .optional(),
        ssl: z
          .object({
            cert: z.string().optional(),
            cname: z.string().optional(),
            key: z.string().optional(),
            status: z.enum(["Enabled", "Disabled"]).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const clusterResourceSchema = z
  .object({
    location: z.string().min(1).describe("Specifies the location of the resource"),
    tags: z.record(z.string()).optional().describe("Resource tags defined as key/value pairs"),
    properties: clusterPropertiesSchema.optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    cluster: clusterResourceSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateClusterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    parameters: z
      .object({
        tags: z.record(z.string()).optional().describe("Gets or sets a list of key value pairs that describe the resource"),
      })
      .strict(),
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

function clusterParams(parsed: { resourceGroupName: string; clusterName: string }): ClusterParams {
  return { resourceGroupName: parsed.resourceGroupName, clusterName: parsed.clusterName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "machine_learning_compute_list_available_operations",
      description: "Gets all available operations for Microsoft.MachineLearningCompute.",
      method: "GET",
      path: `${PROVIDER_BASE}/operations`,
      operationId: "MachineLearningCompute_ListAvailableOperations",
      inputSchema: providerSchema,
      handler: (input) =>
        run(providerSchema, input, async (parsed): Promise<AvailableOperations> =>
          client.listAvailableOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operationalization_clusters_list_by_subscription_id",
      description: "Gets the operationalization clusters in the specified subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/operationalizationClusters`,
      operationId: "OperationalizationClusters_ListBySubscriptionId",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<PaginatedOperationalizationClustersList> =>
          client.listBySubscriptionId({ skiptoken: parsed.skiptoken, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operationalization_clusters_list_by_resource_group",
      description: "Gets the operationalization clusters in the specified resource group.",
      method: "GET",
      path: `${RESOURCE_GROUP_BASE}/operationalizationClusters`,
      operationId: "OperationalizationClusters_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<PaginatedOperationalizationClustersList> =>
          client.listByResourceGroup(parsed.resourceGroupName, {
            skiptoken: parsed.skiptoken,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "operationalization_clusters_get",
      description: "Gets the operationalization cluster resource view. Credentials are not returned by this call.",
      method: "GET",
      path: CLUSTER_BASE,
      operationId: "OperationalizationClusters_Get",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<OperationalizationCluster> =>
          client.get(clusterParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operationalization_clusters_create_or_update",
      description: "Create or update an operationalization cluster (long running operation).",
      method: "PUT",
      path: CLUSTER_BASE,
      operationId: "OperationalizationClusters_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<OperationalizationCluster> =>
          client.createOrUpdate(clusterParams(parsed), parsed.cluster, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operationalization_clusters_update",
      description: "Updates only the tags of an operationalization cluster.",
      method: "PATCH",
      path: CLUSTER_BASE,
      operationId: "OperationalizationClusters_Update",
      inputSchema: updateClusterSchema,
      handler: (input) =>
        run(updateClusterSchema, input, async (parsed): Promise<OperationalizationCluster> => {
          const parameters: OperationalizationClusterUpdateParameters = parsed.parameters;
          return client.update(clusterParams(parsed), parameters, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "operationalization_clusters_delete",
      description: "Deletes the specified operationalization cluster (long running operation).",
      method: "DELETE",
      path: CLUSTER_BASE,
      operationId: "OperationalizationClusters_Delete",
      inputSchema: deleteClusterSchema,
      handler: (input) =>
        run(deleteClusterSchema, input, async (parsed): Promise<null> => {
          await client.deleteCluster(clusterParams(parsed), {
            deleteAll: parsed.deleteAll,
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "operationalization_clusters_check_system_services_updates_available",
      description: "Checks if updates are available for system services in the cluster.",
      method: "POST",
      path: `${CLUSTER_BASE}/checkSystemServicesUpdatesAvailable`,
      operationId: "OperationalizationClusters_CheckSystemServicesUpdatesAvailable",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<CheckSystemServicesUpdatesAvailableResponse> =>
          client.checkSystemServicesUpdatesAvailable(clusterParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operationalization_clusters_list_keys",
      description: "Gets the credentials for the specified cluster such as Storage, ACR and ACS credentials.",
      method: "POST",
      path: `${CLUSTER_BASE}/listKeys`,
      operationId: "OperationalizationClusters_ListKeys",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<OperationalizationClusterCredentials> =>
          client.listKeys(clusterParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operationalization_clusters_update_system_services",
      description: "Updates system services in a cluster (long running operation).",
      method: "POST",
      path: `${CLUSTER_BASE}/updateSystemServices`,
      operationId: "OperationalizationClusters_UpdateSystemServices",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<UpdateSystemServicesResponse> =>
          client.updateSystemServices(clusterParams(parsed), { apiVersion: parsed.apiVersion })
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
