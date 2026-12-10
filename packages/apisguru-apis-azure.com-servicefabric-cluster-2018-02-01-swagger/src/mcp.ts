import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the Service Fabric RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-cluster-2018-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ServiceFabric/operations";
const CLUSTERS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters";
const RG_CLUSTERS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters";
const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";
const VERSIONS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions";
const VERSION_PATH = `${VERSIONS_PATH}/{clusterVersion}`;
const ENV_VERSIONS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions";
const ENV_VERSION_PATH = `${ENV_VERSIONS_PATH}/{clusterVersion}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe('The version of the Service Fabric resource provider API, e.g. "2018-02-01"');

const subscriptionIdSchema = z.string().min(1).describe("The customer subscription identifier");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const clusterNameSchema = z.string().min(1).describe("The name of the cluster resource");

const locationSchema = z
  .string()
  .min(1)
  .describe("The location for the cluster code versions (different from cluster location)");

const environmentSchema = z
  .enum(["Windows", "Linux"])
  .describe("The operating system of the cluster. The default means all");

const clusterVersionSchema = z.string().min(1).describe("The cluster code version");

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const clustersListSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const clustersListByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterVersionsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterVersionGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    clusterVersion: clusterVersionSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterVersionsListByEnvironmentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    environment: environmentSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterVersionGetByEnvironmentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    environment: environmentSchema,
    clusterVersion: clusterVersionSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterResourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterBodySchema = z
  .record(z.string(), z.unknown())
  .describe("The cluster resource body (Cluster schema of the OpenAPI document)");

const clusterUpdateBodySchema = z
  .record(z.string(), z.unknown())
  .describe("The cluster update body (ClusterUpdateParameters schema of the OpenAPI document)");

const clustersCreateSchema = clusterResourceSchema.extend({ body: clusterBodySchema }).strict();

const clustersUpdateSchema = clusterResourceSchema.extend({ body: clusterUpdateBodySchema }).strict();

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
      description:
        "Lists all of the available Service Fabric resource provider API operations. " +
        `GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(
          operationsListSchema,
          input,
          async (parsed): Promise<OperationListResult> =>
            client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "clusters_list",
      description:
        "Gets all Service Fabric cluster resources created or in the process of being created " +
        `in the subscription. GET ${CLUSTERS_PATH}.`,
      method: "GET",
      path: CLUSTERS_PATH,
      operationId: "Clusters_List",
      inputSchema: clustersListSchema,
      handler: (input) =>
        run(
          clustersListSchema,
          input,
          async (parsed): Promise<ClusterListResult> =>
            client.clustersList({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "clusters_list_by_resource_group",
      description:
        "Gets all Service Fabric cluster resources created or in the process of being created " +
        `in the resource group. GET ${RG_CLUSTERS_PATH}.`,
      method: "GET",
      path: RG_CLUSTERS_PATH,
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: clustersListByResourceGroupSchema,
      handler: (input) =>
        run(
          clustersListByResourceGroupSchema,
          input,
          async (parsed): Promise<ClusterListResult> =>
            client.clustersListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "cluster_versions_list",
      description:
        "Gets all available code versions for Service Fabric cluster resources by location. " +
        `GET ${VERSIONS_PATH}.`,
      method: "GET",
      path: VERSIONS_PATH,
      operationId: "ClusterVersions_List",
      inputSchema: clusterVersionsListSchema,
      handler: (input) =>
        run(
          clusterVersionsListSchema,
          input,
          async (parsed): Promise<ClusterCodeVersionsListResult> =>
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
        "Gets information about an available Service Fabric cluster code version. " +
        `GET ${VERSION_PATH}.`,
      method: "GET",
      path: VERSION_PATH,
      operationId: "ClusterVersions_Get",
      inputSchema: clusterVersionGetSchema,
      handler: (input) =>
        run(
          clusterVersionGetSchema,
          input,
          async (parsed): Promise<ClusterCodeVersionsListResult> =>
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
        "Gets all available code versions for Service Fabric cluster resources by environment. " +
        `GET ${ENV_VERSIONS_PATH}.`,
      method: "GET",
      path: ENV_VERSIONS_PATH,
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
              environment: parsed.environment,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "cluster_versions_get_by_environment",
      description:
        "Gets information about an available Service Fabric cluster code version by environment. " +
        `GET ${ENV_VERSION_PATH}.`,
      method: "GET",
      path: ENV_VERSION_PATH,
      operationId: "ClusterVersions_GetByEnvironment",
      inputSchema: clusterVersionGetByEnvironmentSchema,
      handler: (input) =>
        run(
          clusterVersionGetByEnvironmentSchema,
          input,
          async (parsed): Promise<ClusterCodeVersionsListResult> =>
            client.clusterVersionsGetByEnvironment({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              environment: parsed.environment,
              clusterVersion: parsed.clusterVersion,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "clusters_get",
      description: `Gets a Service Fabric cluster resource. GET ${CLUSTER_PATH}.`,
      method: "GET",
      path: CLUSTER_PATH,
      operationId: "Clusters_Get",
      inputSchema: clusterResourceSchema,
      handler: (input) =>
        run(
          clusterResourceSchema,
          input,
          async (parsed): Promise<Cluster> =>
            client.clustersGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "clusters_create",
      description: `Creates or updates a Service Fabric cluster resource. PUT ${CLUSTER_PATH}.`,
      method: "PUT",
      path: CLUSTER_PATH,
      operationId: "Clusters_Create",
      inputSchema: clustersCreateSchema,
      handler: (input) =>
        run(
          clustersCreateSchema,
          input,
          async (parsed): Promise<Cluster> =>
            client.clustersCreate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                clusterName: parsed.clusterName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as unknown as Cluster
            )
        ),
    },
    {
      name: "clusters_update",
      description: `Updates the configuration of a Service Fabric cluster resource. PATCH ${CLUSTER_PATH}.`,
      method: "PATCH",
      path: CLUSTER_PATH,
      operationId: "Clusters_Update",
      inputSchema: clustersUpdateSchema,
      handler: (input) =>
        run(
          clustersUpdateSchema,
          input,
          async (parsed): Promise<Cluster> =>
            client.clustersUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                clusterName: parsed.clusterName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as unknown as ClusterUpdateParameters
            )
        ),
    },
    {
      name: "clusters_delete",
      description: `Deletes a Service Fabric cluster resource. DELETE ${CLUSTER_PATH}.`,
      method: "DELETE",
      path: CLUSTER_PATH,
      operationId: "Clusters_Delete",
      inputSchema: clusterResourceSchema,
      handler: (input) =>
        run(
          clusterResourceSchema,
          input,
          async (parsed): Promise<undefined> =>
            client.clustersDelete({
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
