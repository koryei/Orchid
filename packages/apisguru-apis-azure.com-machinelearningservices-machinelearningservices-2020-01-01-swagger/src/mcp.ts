import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OperationInvocation,
  type QueryValue,
  type RequestOptions,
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

/** Semantic MCP server exposing every operation of the Azure ML Workspaces API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2020-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices";
const WS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces";
const COMPUTE = `${WS}/{workspaceName}/computes/{computeName}`;
const PRIVATE_EP = `${WS}/{workspaceName}/privateEndpointConnections/{privateEndpointConnectionName}`;

/** Method + path template for every operation, keyed by OpenAPI operationId. */
const OPERATIONS: Readonly<Record<string, OperationInvocation>> = {
  Operations_List: { method: "GET", pathTemplate: "/providers/Microsoft.MachineLearningServices/operations" },
  Quotas_List: { method: "GET", pathTemplate: `${SUB}/locations/{location}/Quotas` },
  Quotas_Update: { method: "POST", pathTemplate: `${SUB}/locations/{location}/updateQuotas` },
  Usages_List: { method: "GET", pathTemplate: `${SUB}/locations/{location}/usages` },
  VirtualMachineSizes_List: { method: "GET", pathTemplate: `${SUB}/locations/{location}/vmSizes` },
  Workspaces_ListBySubscription: { method: "GET", pathTemplate: `${SUB}/workspaces` },
  ListSkus: { method: "GET", pathTemplate: `${SUB}/workspaces/skus` },
  Workspaces_ListByResourceGroup: { method: "GET", pathTemplate: WS },
  Workspaces_Delete: { method: "DELETE", pathTemplate: `${WS}/{workspaceName}` },
  Workspaces_Get: { method: "GET", pathTemplate: `${WS}/{workspaceName}` },
  Workspaces_Update: { method: "PATCH", pathTemplate: `${WS}/{workspaceName}` },
  Workspaces_CreateOrUpdate: { method: "PUT", pathTemplate: `${WS}/{workspaceName}` },
  MachineLearningCompute_ListByWorkspace: { method: "GET", pathTemplate: `${WS}/{workspaceName}/computes` },
  MachineLearningCompute_Delete: { method: "DELETE", pathTemplate: COMPUTE },
  MachineLearningCompute_Get: { method: "GET", pathTemplate: COMPUTE },
  MachineLearningCompute_Update: { method: "PATCH", pathTemplate: COMPUTE },
  MachineLearningCompute_CreateOrUpdate: { method: "PUT", pathTemplate: COMPUTE },
  MachineLearningCompute_ListKeys: { method: "POST", pathTemplate: `${COMPUTE}/listKeys` },
  MachineLearningCompute_ListNodes: { method: "POST", pathTemplate: `${COMPUTE}/listNodes` },
  WorkspaceFeatures_List: { method: "GET", pathTemplate: `${WS}/{workspaceName}/features` },
  Workspaces_ListKeys: { method: "POST", pathTemplate: `${WS}/{workspaceName}/listKeys` },
  PrivateEndpointConnections_Delete: { method: "DELETE", pathTemplate: PRIVATE_EP },
  PrivateEndpointConnections_Get: { method: "GET", pathTemplate: PRIVATE_EP },
  PrivateEndpointConnections_Put: { method: "PUT", pathTemplate: PRIVATE_EP },
  PrivateLinkResources_ListByWorkspace: { method: "GET", pathTemplate: `${WS}/{workspaceName}/privateLinkResources` },
  Workspaces_ResyncKeys: { method: "POST", pathTemplate: `${WS}/{workspaceName}/resyncKeys` },
};

const PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  subscriptionId: "Azure subscription identifier.",
  resourceGroupName: "Name of the resource group in which the workspace is located.",
  workspaceName: "Name of the Azure Machine Learning workspace.",
  computeName: "Name of the Azure Machine Learning compute.",
  location: "The Azure location/region for which the resource is queried.",
  privateEndpointConnectionName: "The name of the private endpoint connection associated with the workspace.",
};

type Caller = (client: OrchidClient, input: Record<string, unknown>) => Promise<unknown>;

interface ToolSpec {
  readonly operationId: string;
  readonly name: string;
  readonly description: string;
  readonly params: readonly string[];
  readonly body?: boolean;
  readonly paging?: boolean;
  readonly call: Caller;
}

function pathParam(name: string): z.ZodTypeAny {
  return z.string().min(1).describe(PARAM_DESCRIPTIONS[name] ?? name);
}

function buildSchema(spec: ToolSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of spec.params) {
    shape[param] = pathParam(param);
  }
  if (spec.paging) {
    shape["$skiptoken"] = z.string().min(1).optional().describe("Continuation token for pagination.");
  }
  if (spec.operationId === "MachineLearningCompute_Delete") {
    shape.underlyingResourceAction = z
      .enum(["Delete", "Detach"])
      .describe("Delete the underlying compute, or detach it from the workspace.");
  }
  if (spec.body) {
    shape.body = z.unknown().describe("JSON request body defined by the OpenAPI schema.");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function field(input: Record<string, unknown>, key: string): string {
  const value = input[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required string field: ${key}`);
  }
  return value;
}

function pagingOptions(input: Record<string, unknown>): RequestOptions {
  const query: Record<string, QueryValue> = {};
  const skip = input["$skiptoken"];
  if (typeof skip === "string" && skip.length > 0) {
    query["$skiptoken"] = skip;
  }
  return { query };
}

function underlyingAction(input: Record<string, unknown>): "Delete" | "Detach" {
  const value = input.underlyingResourceAction;
  if (value !== "Delete" && value !== "Detach") {
    throw new Error("underlyingResourceAction must be 'Delete' or 'Detach'");
  }
  return value;
}

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    operationId: "Operations_List",
    name: "operations_list",
    description: "Lists all available Azure Machine Learning Workspaces REST API operations.",
    params: [],
    call: (client) => client.operationsList(),
  },
  {
    operationId: "Quotas_List",
    name: "quotas_list",
    description: "Gets the currently assigned workspace quotas by VM family for a subscription and location.",
    params: ["subscriptionId", "location"],
    paging: true,
    call: (client, input) =>
      client.quotasList(field(input, "subscriptionId"), field(input, "location"), pagingOptions(input)),
  },
  {
    operationId: "Quotas_Update",
    name: "quotas_update",
    description: "Updates the quota for each VM family in a workspace.",
    params: ["subscriptionId", "location"],
    body: true,
    call: (client, input) =>
      client.quotasUpdate(field(input, "subscriptionId"), field(input, "location"), input.body),
  },
  {
    operationId: "Usages_List",
    name: "usages_list",
    description: "Gets current usage information and limits for AML resources for a subscription and location.",
    params: ["subscriptionId", "location"],
    paging: true,
    call: (client, input) =>
      client.usagesList(field(input, "subscriptionId"), field(input, "location"), pagingOptions(input)),
  },
  {
    operationId: "VirtualMachineSizes_List",
    name: "virtual_machine_sizes_list",
    description: "Returns the supported VM sizes in a location.",
    params: ["subscriptionId", "location"],
    call: (client, input) =>
      client.virtualMachineSizesList(field(input, "subscriptionId"), field(input, "location")),
  },
  {
    operationId: "Workspaces_ListBySubscription",
    name: "workspaces_list_by_subscription",
    description: "Lists all machine learning workspaces under the specified subscription.",
    params: ["subscriptionId"],
    paging: true,
    call: (client, input) =>
      client.workspacesListBySubscription(field(input, "subscriptionId"), pagingOptions(input)),
  },
  {
    operationId: "ListSkus",
    name: "list_skus",
    description: "Lists all workspace SKUs with their associated features.",
    params: ["subscriptionId"],
    call: (client, input) => client.listSkus(field(input, "subscriptionId")),
  },
  {
    operationId: "Workspaces_ListByResourceGroup",
    name: "workspaces_list_by_resource_group",
    description: "Lists all machine learning workspaces under the specified resource group.",
    params: ["subscriptionId", "resourceGroupName"],
    paging: true,
    call: (client, input) =>
      client.workspacesListByResourceGroup(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        pagingOptions(input)
      ),
  },
  {
    operationId: "Workspaces_Delete",
    name: "workspaces_delete",
    description: "Deletes a machine learning workspace.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName"],
    call: (client, input) =>
      client.workspacesDelete(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName")
      ),
  },
  {
    operationId: "Workspaces_Get",
    name: "workspaces_get",
    description: "Gets the properties of the specified machine learning workspace.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName"],
    call: (client, input) =>
      client.workspacesGet(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName")
      ),
  },
  {
    operationId: "Workspaces_Update",
    name: "workspaces_update",
    description: "Updates a machine learning workspace with the specified parameters.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName"],
    body: true,
    call: (client, input) =>
      client.workspacesUpdate(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName"),
        input.body
      ),
  },
  {
    operationId: "Workspaces_CreateOrUpdate",
    name: "workspaces_create_or_update",
    description: "Creates or updates a machine learning workspace with the specified parameters.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName"],
    body: true,
    call: (client, input) =>
      client.workspacesCreateOrUpdate(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName"),
        input.body
      ),
  },
  {
    operationId: "MachineLearningCompute_ListByWorkspace",
    name: "machine_learning_compute_list_by_workspace",
    description: "Gets the computes in the specified workspace.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName"],
    paging: true,
    call: (client, input) =>
      client.machineLearningComputeListByWorkspace(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName"),
        pagingOptions(input)
      ),
  },
  {
    operationId: "MachineLearningCompute_Delete",
    name: "machine_learning_compute_delete",
    description: "Deletes the specified machine learning compute, or detaches it from the workspace.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName", "computeName"],
    call: (client, input) =>
      client.machineLearningComputeDelete(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName"),
        field(input, "computeName"),
        underlyingAction(input)
      ),
  },
  {
    operationId: "MachineLearningCompute_Get",
    name: "machine_learning_compute_get",
    description: "Gets a compute definition by name; secrets are not returned.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName", "computeName"],
    call: (client, input) =>
      client.machineLearningComputeGet(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName"),
        field(input, "computeName")
      ),
  },
  {
    operationId: "MachineLearningCompute_Update",
    name: "machine_learning_compute_update",
    description: "Updates the properties of a compute; overwrites the compute if it exists.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName", "computeName"],
    body: true,
    call: (client, input) =>
      client.machineLearningComputeUpdate(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName"),
        field(input, "computeName"),
        input.body
      ),
  },
  {
    operationId: "MachineLearningCompute_CreateOrUpdate",
    name: "machine_learning_compute_create_or_update",
    description: "Creates or updates a compute; overwrites the compute if it exists.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName", "computeName"],
    body: true,
    call: (client, input) =>
      client.machineLearningComputeCreateOrUpdate(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName"),
        field(input, "computeName"),
        input.body
      ),
  },
  {
    operationId: "MachineLearningCompute_ListKeys",
    name: "machine_learning_compute_list_keys",
    description: "Gets secrets related to a machine learning compute (storage keys, service credentials).",
    params: ["subscriptionId", "resourceGroupName", "workspaceName", "computeName"],
    call: (client, input) =>
      client.machineLearningComputeListKeys(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName"),
        field(input, "computeName")
      ),
  },
  {
    operationId: "MachineLearningCompute_ListNodes",
    name: "machine_learning_compute_list_nodes",
    description: "Gets details (IP address, port) of all compute nodes in the compute.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName", "computeName"],
    call: (client, input) =>
      client.machineLearningComputeListNodes(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName"),
        field(input, "computeName")
      ),
  },
  {
    operationId: "WorkspaceFeatures_List",
    name: "workspace_features_list",
    description: "Lists all enabled features for a workspace.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName"],
    paging: true,
    call: (client, input) =>
      client.workspaceFeaturesList(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName"),
        pagingOptions(input)
      ),
  },
  {
    operationId: "Workspaces_ListKeys",
    name: "workspaces_list_keys",
    description: "Lists all keys associated with the workspace (storage, app insights, container registry).",
    params: ["subscriptionId", "resourceGroupName", "workspaceName"],
    call: (client, input) =>
      client.workspacesListKeys(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName")
      ),
  },
  {
    operationId: "PrivateEndpointConnections_Delete",
    name: "private_endpoint_connections_delete",
    description: "Deletes the specified private endpoint connection associated with the workspace.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName", "privateEndpointConnectionName"],
    call: (client, input) =>
      client.privateEndpointConnectionsDelete(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName"),
        field(input, "privateEndpointConnectionName")
      ),
  },
  {
    operationId: "PrivateEndpointConnections_Get",
    name: "private_endpoint_connections_get",
    description: "Gets the specified private endpoint connection associated with the workspace.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName", "privateEndpointConnectionName"],
    call: (client, input) =>
      client.privateEndpointConnectionsGet(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName"),
        field(input, "privateEndpointConnectionName")
      ),
  },
  {
    operationId: "PrivateEndpointConnections_Put",
    name: "private_endpoint_connections_put",
    description: "Updates the state of the specified private endpoint connection associated with the workspace.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName", "privateEndpointConnectionName"],
    body: true,
    call: (client, input) =>
      client.privateEndpointConnectionsPut(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName"),
        field(input, "privateEndpointConnectionName"),
        input.body
      ),
  },
  {
    operationId: "PrivateLinkResources_ListByWorkspace",
    name: "private_link_resources_list_by_workspace",
    description: "Gets the private link resources that need to be created for a workspace.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName"],
    call: (client, input) =>
      client.privateLinkResourcesListByWorkspace(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName")
      ),
  },
  {
    operationId: "Workspaces_ResyncKeys",
    name: "workspaces_resync_keys",
    description: "Resyncs all keys associated with the workspace.",
    params: ["subscriptionId", "resourceGroupName", "workspaceName"],
    call: (client, input) =>
      client.workspacesResyncKeys(
        field(input, "subscriptionId"),
        field(input, "resourceGroupName"),
        field(input, "workspaceName")
      ),
  },
];

function operationFor(operationId: string): OperationInvocation {
  const operation = OPERATIONS[operationId];
  if (!operation) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return operation;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_SPECS.map((spec): McpTool => {
    const schema = buildSchema(spec);
    const operation = operationFor(spec.operationId);
    return {
      name: spec.name,
      description: spec.description,
      method: operation.method,
      path: operation.pathTemplate,
      operationId: spec.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        let parsed: Record<string, unknown>;
        try {
          parsed = schema.parse(input) as Record<string, unknown>;
        } catch (error) {
          return errorResult(error);
        }
        try {
          return textResult(await spec.call(client, parsed));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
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
