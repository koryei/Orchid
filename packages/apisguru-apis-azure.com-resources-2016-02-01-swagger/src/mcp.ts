import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ParamValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Resources API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-2016-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const pathParamSchema = z.record(z.string().min(1)).optional();
const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);
const querySchema = z.record(queryValueSchema).optional();
const bodySchema = z.union([z.record(z.unknown()), z.array(z.unknown())]).optional();
const headersSchema = z.record(z.string()).optional();

/** Strict, shared input schema for every generated operation tool. */
export const TOOL_INPUT_SCHEMA = z
  .object({
    pathParams: pathParamSchema.describe("Values for {placeholder} segments of the operation path"),
    query: querySchema.describe("Query-string parameters such as $filter, $expand or $top"),
    body: bodySchema.describe("JSON request body for PUT, POST and PATCH operations"),
    headers: headersSchema.describe("Extra HTTP headers for this call"),
  })
  .strict();

/** Parsed input shared by every tool handler. */
export type ToolInput = z.infer<typeof TOOL_INPUT_SCHEMA>;

interface OperationDefinition {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly description: string;
}

const OPERATIONS: readonly OperationDefinition[] = [
  { method: "POST", path: "/providers/Microsoft.Resources/calculateTemplateHash", operationId: "Deployments_CalculateTemplateHash", description: "Calculate the hash of the given template." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers", operationId: "Providers_List", description: "Gets a list of resource providers." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}", operationId: "Providers_Get", description: "Gets a resource provider." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register", operationId: "Providers_Register", description: "Registers provider to be used with a subscription." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister", operationId: "Providers_Unregister", description: "Unregisters provider from a subscription." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources", operationId: "ResourceGroups_ListResources", description: "Get all of the resources under a subscription." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources", operationId: "Resources_MoveResources", description: "Move resources from one resource group to another. The resources being moved should all be in the same resource group." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups", operationId: "ResourceGroups_List", description: "Gets a collection of resource groups." },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_Delete", description: "Delete resource group." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_Get", description: "Get a resource group." },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_CheckExistence", description: "Checks whether resource group exists." },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_Patch", description: "Resource groups can be updated through a simple PATCH operation to a group address. The format of the request is the same as that for creating a resource groups, though if a field is unspecified current value will be carried over." },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_CreateOrUpdate", description: "Create a resource group." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations", operationId: "DeploymentOperations_List", description: "Gets a list of deployments operations." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}", operationId: "DeploymentOperations_Get", description: "Get a list of deployments operations." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate", operationId: "ResourceGroups_ExportTemplate", description: "Captures the specified resource group as a template." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/", operationId: "Deployments_List", description: "Get a list of deployments." },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_Delete", description: "Delete deployment." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_Get", description: "Get a deployment." },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_CheckExistence", description: "Checks whether deployment exists." },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_CreateOrUpdate", description: "Create a named template deployment using a template." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", operationId: "Deployments_Cancel", description: "Cancel a currently running template deployment." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", operationId: "Deployments_ExportTemplate", description: "Exports a deployment template." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", operationId: "Deployments_Validate", description: "Validate a deployment template." },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_Delete", description: "Delete resource and all of its resources." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_Get", description: "Returns a resource belonging to a resource group." },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_CheckExistence", description: "Checks whether resource exists." },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_Update", description: "Updates a resource." },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_CreateOrUpdate", description: "Create a resource." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resources", operationId: "Resources_List", description: "Get all of the resources under a subscription." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/tagNames", operationId: "Tags_List", description: "Get a list of subscription resource tags." },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}", operationId: "Tags_Delete", description: "Delete a subscription resource tag." },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}", operationId: "Tags_CreateOrUpdate", description: "Create a subscription resource tag." },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", operationId: "Tags_DeleteValue", description: "Delete a subscription resource tag value." },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", operationId: "Tags_CreateOrUpdateValue", description: "Create a subscription resource tag value." },
];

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

function sanitizeName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function toPathParams(input: ToolInput): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.pathParams ?? {})) {
    out[key] = value;
  }
  return out;
}

function toQuery(input: ToolInput): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.query ?? {})) {
    out[key] = value;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => ({
    name: sanitizeName(operation.operationId),
    description: `${operation.description} (${operation.method} ${operation.path})`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: TOOL_INPUT_SCHEMA,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = TOOL_INPUT_SCHEMA.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        const data = await client.call(operation.method, operation.path, toPathParams(parsed.data), {
          query: toQuery(parsed.data),
          body: parsed.data.body,
          headers: parsed.data.headers,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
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
