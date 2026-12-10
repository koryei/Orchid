import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-cluster-2019-03-01-preview-swagger";
const SERVER_VERSION = "2019-03-01-preview";

const subscriptionId = z.string().min(1).describe("The customer subscription identifier.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const clusterName = z.string().min(1).describe("The name of the cluster resource.");
const location = z.string().min(1).describe("The location for the cluster code versions.");
const environment = z.enum(["Windows", "Linux"]).describe("The operating system of the cluster.");
const clusterVersion = z.string().min(1).describe("The cluster code version.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Overrides the resource-provider API version for this call.");
const tags = z.record(z.string()).optional().describe("Azure resource tags.");
const nodeTypes = z.array(z.record(z.unknown())).optional().describe("The list of node types in the cluster.");
const fabricSettings = z.array(z.record(z.unknown())).optional().describe("The list of custom fabric settings.");

const clusterBody = z
  .object({
    location: z.string().min(1).describe("Azure resource location."),
    tags,
    properties: z
      .object({
        managementEndpoint: z.string().min(1).optional(),
        nodeTypes,
        fabricSettings,
        reliabilityLevel: z.enum(["None", "Bronze", "Silver", "Gold", "Platinum"]).optional(),
        upgradeMode: z.enum(["Automatic", "Manual"]).optional(),
        clusterCodeVersion: z.string().optional(),
        eventStoreServiceEnabled: z.boolean().optional(),
        vmImage: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The cluster resource to create or update.");

const clusterUpdateBody = z
  .object({
    tags,
    properties: z
      .object({
        nodeTypes,
        fabricSettings,
        reliabilityLevel: z.enum(["None", "Bronze", "Silver", "Gold", "Platinum"]).optional(),
        upgradeMode: z.enum(["Automatic", "Manual"]).optional(),
        clusterCodeVersion: z.string().optional(),
        eventStoreServiceEnabled: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The cluster configuration update payload.");

const operationsListSchema = z.object({ apiVersion }).strict();
const clustersListSchema = z.object({ subscriptionId, apiVersion }).strict();
const clusterVersionsListSchema = z.object({ subscriptionId, location, apiVersion }).strict();
const clusterVersionsGetSchema = z.object({ subscriptionId, location, clusterVersion, apiVersion }).strict();
const clusterVersionsListByEnvironmentSchema = z
  .object({ subscriptionId, location, environment, apiVersion })
  .strict();
const clusterVersionsGetByEnvironmentSchema = z
  .object({ subscriptionId, location, environment, clusterVersion, apiVersion })
  .strict();
const clustersDeleteSchema = z.object({ subscriptionId, resourceGroupName, clusterName, apiVersion }).strict();
const clustersGetSchema = z.object({ subscriptionId, resourceGroupName, clusterName, apiVersion }).strict();
const clustersUpdateSchema = z
  .object({ subscriptionId, resourceGroupName, clusterName, body: clusterUpdateBody, apiVersion })
  .strict();
const clustersCreateSchema = z
  .object({ subscriptionId, resourceGroupName, clusterName, body: clusterBody, apiVersion })
  .strict();
const clustersListByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "{}" : typeof data === "string" ? data : JSON.stringify(data);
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
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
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
        "Lists all of the available Service Fabric resource provider API operations from GET /providers/Microsoft.ServiceFabric/operations.",
      method: "GET",
      path: "/providers/Microsoft.ServiceFabric/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "clusters_list",
      description:
        "Gets all Service Fabric cluster resources in the subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters",
      operationId: "Clusters_List",
      inputSchema: clustersListSchema,
      handler: (input) =>
        run(clustersListSchema, input, async (parsed): Promise<ClusterListResult> =>
          client.clustersList(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "cluster_versions_list",
      description:
        "Gets all available code versions for cluster resources by location from GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions",
      operationId: "ClusterVersions_List",
      inputSchema: clusterVersionsListSchema,
      handler: (input) =>
        run(clusterVersionsListSchema, input, async (parsed): Promise<ClusterCodeVersionsListResult> =>
          client.clusterVersionsList(parsed.subscriptionId, parsed.location, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "cluster_versions_get",
      description:
        "Gets information about an available cluster code version from GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}",
      operationId: "ClusterVersions_Get",
      inputSchema: clusterVersionsGetSchema,
      handler: (input) =>
        run(clusterVersionsGetSchema, input, async (parsed): Promise<ClusterCodeVersionsListResult> =>
          client.clusterVersionsGet(parsed.subscriptionId, parsed.location, parsed.clusterVersion, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "cluster_versions_list_by_environment",
      description:
        "Gets all available code versions for cluster resources by environment from GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions",
      operationId: "ClusterVersions_ListByEnvironment",
      inputSchema: clusterVersionsListByEnvironmentSchema,
      handler: (input) =>
        run(clusterVersionsListByEnvironmentSchema, input, async (parsed): Promise<ClusterCodeVersionsListResult> =>
          client.clusterVersionsListByEnvironment(parsed.subscriptionId, parsed.location, parsed.environment, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "cluster_versions_get_by_environment",
      description:
        "Gets information about a cluster code version by environment from GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}",
      operationId: "ClusterVersions_GetByEnvironment",
      inputSchema: clusterVersionsGetByEnvironmentSchema,
      handler: (input) =>
        run(clusterVersionsGetByEnvironmentSchema, input, async (parsed): Promise<ClusterCodeVersionsListResult> =>
          client.clusterVersionsGetByEnvironment(
            parsed.subscriptionId,
            parsed.location,
            parsed.environment,
            parsed.clusterVersion,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_delete",
      description:
        "Deletes a Service Fabric cluster resource from DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      operationId: "Clusters_Delete",
      inputSchema: clustersDeleteSchema,
      handler: (input) =>
        run(clustersDeleteSchema, input, async (parsed): Promise<void> =>
          client.clustersDelete(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "clusters_get",
      description:
        "Gets a Service Fabric cluster resource from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      operationId: "Clusters_Get",
      inputSchema: clustersGetSchema,
      handler: (input) =>
        run(clustersGetSchema, input, async (parsed): Promise<Cluster> =>
          client.clustersGet(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "clusters_update",
      description:
        "Updates the configuration of a Service Fabric cluster resource with PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      operationId: "Clusters_Update",
      inputSchema: clustersUpdateSchema,
      handler: (input) =>
        run(clustersUpdateSchema, input, async (parsed): Promise<Cluster> =>
          client.clustersUpdate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.clusterName,
            parsed.body as ClusterUpdateParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_create",
      description:
        "Creates or updates a Service Fabric cluster resource with PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      operationId: "Clusters_Create",
      inputSchema: clustersCreateSchema,
      handler: (input) =>
        run(clustersCreateSchema, input, async (parsed): Promise<Cluster> =>
          client.clustersCreate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.clusterName,
            parsed.body as Cluster,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_list_by_resource_group",
      description:
        "Gets all Service Fabric cluster resources in the resource group from GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters",
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: clustersListByResourceGroupSchema,
      handler: (input) =>
        run(clustersListByResourceGroupSchema, input, async (parsed): Promise<ClusterListResult> =>
          client.clustersListByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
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
