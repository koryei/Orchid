import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AvailableOperations,
  type CheckUpdateResponse,
  type ClientOptions,
  type OperationalizationCluster,
  type OperationalizationClusterCredentials,
  type OperationalizationClusterUpdateParameters,
  type PaginatedOperationalizationClustersList,
  type UpdateSystemResponse,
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

/** Semantic MCP server exposing every operation of the Machine Learning Compute RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-machinelearningcompute-machinelearningcompute-2017-06-01-preview-s";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.MachineLearningCompute/operations";
const SUBSCRIPTION_CLUSTERS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningCompute/operationalizationClusters";
const CLUSTERS_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters";
const CLUSTER_PATH = `${CLUSTERS_ROOT}/{clusterName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe(
    "The version of the Microsoft.MachineLearningCompute resource provider API, e.g. 2017-06-01-preview"
  );

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("Name of the resource group in which the cluster is located.");

const clusterNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the cluster.");

const skiptokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Continuation token for pagination.");

const tagsSchema = z.record(z.string()).describe("Resource tags defined as key/value pairs.");

const listAvailableOperationsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const listBySubscriptionIdSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    skiptoken: skiptokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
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

const updateClusterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    parameters: z
      .object({
        tags: tagsSchema.optional(),
      })
      .strict()
      .describe("The parameters supplied to patch the cluster."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const servicePrincipalSchema = z
  .object({
    clientId: z.string().min(1).describe("The service principal client ID"),
    secret: z.string().min(1).describe("The service principal secret"),
  })
  .strict();

const containerServiceSchema = z
  .object({
    agentCount: z.number().int().min(1).max(100).optional(),
    agentVmSize: z.string().optional(),
    orchestratorType: z.enum(["Kubernetes"]),
    orchestratorProperties: z
      .object({ servicePrincipal: servicePrincipalSchema })
      .strict()
      .describe("Kubernetes cluster specific properties"),
    systemServices: z.array(z.enum(["Scoring", "Batch"])).optional(),
  })
  .strict()
  .describe("Information about the container service backing the cluster");

const clusterPropertiesSchema = z
  .object({
    appInsights: z
      .object({ apiKey: z.string().optional(), appId: z.string().optional() })
      .strict()
      .optional(),
    clusterType: z.enum(["ACS"]).describe("The cluster type."),
    containerRegistry: z.object({ resourceId: z.string().optional() }).strict().optional(),
    containerService: containerServiceSchema,
    description: z.string().optional(),
    globalServiceConfiguration: z
      .object({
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
        etag: z.string().optional(),
        serviceAuth: z
          .object({
            primaryAuthKeyHash: z.string(),
            secondaryAuthKeyHash: z.string(),
          })
          .strict()
          .optional(),
        ssl: z
          .object({
            cert: z.string().optional(),
            key: z.string().optional(),
            status: z.enum(["Enabled", "Disabled"]).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    storageAccount: z.object({ resourceId: z.string().optional() }).strict().optional(),
  })
  .strict()
  .describe("Properties of an operationalization cluster");

const createOrUpdateClusterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    parameters: z
      .object({
        location: z.string().min(1).describe("Specifies the location of the resource."),
        tags: tagsSchema.optional(),
        properties: clusterPropertiesSchema,
      })
      .strict()
      .describe("Parameters supplied to create or update an Operationalization cluster."),
    apiVersion: apiVersionSchema,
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
      name: "machine_learning_compute_list_available_operations",
      description:
        "Gets all available operations of the Machine Learning Compute resource provider from GET " +
        `${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "MachineLearningCompute_ListAvailableOperations",
      inputSchema: listAvailableOperationsSchema,
      handler: (input) =>
        run(listAvailableOperationsSchema, input, async (parsed): Promise<AvailableOperations> =>
          client.listAvailableOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operationalization_clusters_list_by_subscription_id",
      description:
        "Gets the operationalization clusters in the specified subscription from GET " +
        `${SUBSCRIPTION_CLUSTERS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_CLUSTERS_PATH,
      operationId: "OperationalizationClusters_ListBySubscriptionId",
      inputSchema: listBySubscriptionIdSchema,
      handler: (input) =>
        run(
          listBySubscriptionIdSchema,
          input,
          async (parsed): Promise<PaginatedOperationalizationClustersList> =>
            client.listBySubscriptionId({
              subscriptionId: parsed.subscriptionId,
              skiptoken: parsed.skiptoken,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "operationalization_clusters_list_by_resource_group",
      description: `Gets the clusters in the specified resource group from GET ${CLUSTERS_ROOT}.`,
      method: "GET",
      path: CLUSTERS_ROOT,
      operationId: "OperationalizationClusters_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<PaginatedOperationalizationClustersList> =>
            client.listByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              skiptoken: parsed.skiptoken,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "operationalization_clusters_delete",
      description: `Deletes the specified cluster from DELETE ${CLUSTER_PATH}.`,
      method: "DELETE",
      path: CLUSTER_PATH,
      operationId: "OperationalizationClusters_Delete",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<unknown> =>
          client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "operationalization_clusters_get",
      description:
        `Gets the operationalization cluster resource view from GET ${CLUSTER_PATH}. ` +
        "Credentials are not returned by this call; use listKeys instead.",
      method: "GET",
      path: CLUSTER_PATH,
      operationId: "OperationalizationClusters_Get",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<OperationalizationCluster> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "operationalization_clusters_update",
      description:
        `Updates only the tags of a cluster from PATCH ${CLUSTER_PATH}. ` +
        "Use createOrUpdate to update other properties.",
      method: "PATCH",
      path: CLUSTER_PATH,
      operationId: "OperationalizationClusters_Update",
      inputSchema: updateClusterSchema,
      handler: (input) =>
        run(updateClusterSchema, input, async (parsed): Promise<OperationalizationCluster> => {
          const parameters: OperationalizationClusterUpdateParameters = {
            tags: parsed.parameters.tags,
          };
          return client.update({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
            parameters,
          });
        }),
    },
    {
      name: "operationalization_clusters_create_or_update",
      description: `Creates or updates an operationalization cluster from PUT ${CLUSTER_PATH}.`,
      method: "PUT",
      path: CLUSTER_PATH,
      operationId: "OperationalizationClusters_CreateOrUpdate",
      inputSchema: createOrUpdateClusterSchema,
      handler: (input) =>
        run(
          createOrUpdateClusterSchema,
          input,
          async (parsed): Promise<OperationalizationCluster> => {
            const parameters: OperationalizationCluster = {
              location: parsed.parameters.location,
              tags: parsed.parameters.tags,
              properties: parsed.parameters.properties,
            };
            return client.createOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              apiVersion: parsed.apiVersion,
              parameters,
            });
          }
        ),
    },
    {
      name: "operationalization_clusters_check_update",
      description:
        "Checks if updates are available for system services in the cluster from POST " +
        `${CLUSTER_PATH}/checkUpdate.`,
      method: "POST",
      path: `${CLUSTER_PATH}/checkUpdate`,
      operationId: "OperationalizationClusters_CheckUpdate",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<CheckUpdateResponse> =>
          client.checkUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "operationalization_clusters_list_keys",
      description:
        "Gets the credentials for the specified cluster such as Storage, ACR and ACS credentials from POST " +
        `${CLUSTER_PATH}/listKeys.`,
      method: "POST",
      path: `${CLUSTER_PATH}/listKeys`,
      operationId: "OperationalizationClusters_ListKeys",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<OperationalizationClusterCredentials> =>
          client.listKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "operationalization_clusters_update_system",
      description: `Updates system services in a cluster from POST ${CLUSTER_PATH}/updateSystem.`,
      method: "POST",
      path: `${CLUSTER_PATH}/updateSystem`,
      operationId: "OperationalizationClusters_UpdateSystem",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<UpdateSystemResponse> =>
          client.updateSystem({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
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
