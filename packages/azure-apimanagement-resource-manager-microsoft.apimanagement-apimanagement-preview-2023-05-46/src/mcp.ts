/**
 * Semantic MCP server for Azure API Management (2023-05-01-preview).
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { ApiManagementClient, type QueryParams, type SdkConfig } from "./client";

export interface InputSchema {
  safeParse(input: unknown): { success: boolean; data?: unknown; error?: unknown };
  parse(input: unknown): unknown;
}

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: InputSchema;
  handler: (input: unknown) => Promise<unknown>;
}

export interface McpServerOptions {
  client?: ApiManagementClient;
  config?: SdkConfig;
}

const subscriptionField = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription id (defaults to the client subscription)."),
};

const serviceScope = {
  ...subscriptionField,
  resourceGroupName: z.string().min(1).describe("Resource group that contains the service."),
  serviceName: z.string().min(1).describe("API Management service name."),
};

const jsonBody = z.record(z.string(), z.unknown());

function readString(input: Record<string, unknown>, key: string): string | undefined {
  const value = input[key];
  return typeof value === "string" ? value : undefined;
}

function dispatch(
  client: ApiManagementClient,
  method: string,
  path: string,
  schema: InputSchema,
  raw: unknown
): Promise<unknown> {
  const parsed = schema.parse(raw);
  const input = (parsed && typeof parsed === "object" ? parsed : {}) as Record<string, unknown>;
  const pathParams: Record<string, string> = {};
  const subscriptionId = readString(input, "subscriptionId") ?? client.subscriptionId;
  if (subscriptionId) pathParams["subscriptionId"] = subscriptionId;
  for (const key of ["resourceGroupName", "serviceName"]) {
    const value = readString(input, key);
    if (value !== undefined) pathParams[key] = value;
  }
  const query: QueryParams = {};
  const top = input["top"];
  if (typeof top === "number") query["top"] = top;
  const skip = input["skipToken"];
  if (typeof skip === "string") query["$skiptoken"] = skip;
  return client.request(method, path, pathParams, { query, body: input["body"] });
}

interface ToolDefinition {
  name: string;
  description: string;
  method: string;
  path: string;
  schema: InputSchema;
}

const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: "apimanagement_operations_list",
    description: "Lists all available REST API operations of the Microsoft.ApiManagement provider.",
    method: "GET",
    path: "/providers/Microsoft.ApiManagement/operations",
    schema: z.object({ top: z.number().int().positive().optional(), skipToken: z.string().optional() }).strict(),
  },
  {
    name: "apimanagement_service_skus_list_available",
    description: "Gets all available SKUs for a given API Management service.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/skus",
    schema: z.object({ ...serviceScope, top: z.number().int().positive().optional() }).strict(),
  },
  {
    name: "apimanagement_service_restore",
    description: "Restores a backup of an API Management service onto the current service.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/restore",
    schema: z.object({ ...serviceScope, body: jsonBody }).strict(),
  },
  {
    name: "apimanagement_service_backup",
    description: "Creates a backup of the API Management service to the given Azure Storage Account.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backup",
    schema: z.object({ ...serviceScope, body: jsonBody }).strict(),
  },
  {
    name: "apimanagement_service_create_or_update",
    description: "Creates or updates an API Management service.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    schema: z.object({ ...serviceScope, body: jsonBody }).strict(),
  },
  {
    name: "apimanagement_service_update",
    description: "Updates an existing API Management service.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    schema: z.object({ ...serviceScope, body: jsonBody }).strict(),
  },
  {
    name: "apimanagement_service_get",
    description: "Gets an API Management service resource description.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    schema: z.object({ ...serviceScope }).strict(),
  },
  {
    name: "apimanagement_service_delete",
    description: "Deletes an existing API Management service.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    schema: z.object({ ...serviceScope }).strict(),
  },
  {
    name: "apimanagement_service_migrate_to_stv2",
    description: "Upgrades an API Management service to the Stv2 platform. This change is not reversible.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/migrateToStv2",
    schema: z.object({ ...serviceScope, body: jsonBody.optional() }).strict(),
  },
  {
    name: "apimanagement_service_list_by_resource_group",
    description: "Lists all API Management services within a resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service",
    schema: z.object({ ...serviceScope, top: z.number().int().positive().optional() }).strict(),
  },
  {
    name: "apimanagement_service_list",
    description: "Lists all API Management services within an Azure subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service",
    schema: z.object({ ...subscriptionField, top: z.number().int().positive().optional() }).strict(),
  },
  {
    name: "apimanagement_service_get_sso_token",
    description: "Gets the Single-Sign-On token for the API Management service, valid for 5 minutes.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/getssotoken",
    schema: z.object({ ...serviceScope }).strict(),
  },
  {
    name: "apimanagement_service_check_name_availability",
    description: "Checks availability and correctness of a name for an API Management service.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
    schema: z.object({ ...subscriptionField, body: jsonBody }).strict(),
  },
  {
    name: "apimanagement_service_get_domain_ownership_identifier",
    description: "Gets the custom domain ownership identifier for an API Management service.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier",
    schema: z.object({ ...subscriptionField }).strict(),
  },
  {
    name: "apimanagement_service_apply_network_configuration_updates",
    description: "Updates the resource running in the Virtual network to pick up DNS changes.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/applynetworkconfigurationupdates",
    schema: z.object({ ...serviceScope, body: jsonBody.optional() }).strict(),
  },
];

function resolveClient(options: McpServerOptions): ApiManagementClient {
  return options.client ?? new ApiManagementClient(options.config ?? {});
}

export function createMcpServer(options: McpServerOptions = {}): McpTool[] {
  const client = resolveClient(options);
  return TOOL_DEFINITIONS.map((definition) => ({
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    inputSchema: definition.schema,
    handler: (input: unknown) => dispatch(client, definition.method, definition.path, definition.schema, input),
  }));
}

export const MCP_TOOLS: readonly McpTool[] = createMcpServer();

export function listTools(): Array<{ name: string; description: string; inputSchema: InputSchema }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

export async function callTool(
  name: string,
  input: unknown,
  options: McpServerOptions = {}
): Promise<unknown> {
  const tools = options.client ? createMcpServer(options) : MCP_TOOLS;
  const tool = tools.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input);
}
