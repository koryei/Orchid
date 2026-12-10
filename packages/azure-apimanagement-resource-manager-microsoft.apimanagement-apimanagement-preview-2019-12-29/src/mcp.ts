import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-29";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure subscription id; defaults to the client subscription when omitted");

const jsonBodySchema = z
  .record(z.string(), z.unknown())
  .describe("JSON request body supplied to the operation");

const emptySchema = z.object({}).strict();

const serviceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
    serviceName: z.string().min(1).describe("API Management service name"),
  })
  .strict();

const serviceBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
    serviceName: z.string().min(1).describe("API Management service name"),
    body: jsonBodySchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: z.string().min(1).describe("Resource group to list services from"),
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
  })
  .strict();

const nameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    body: jsonBodySchema,
  })
  .strict();

const applyNetworkSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
    serviceName: z.string().min(1).describe("API Management service name"),
    body: jsonBodySchema.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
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
      name: "api_management_operations_list",
      description: "List all available REST API operations of the Microsoft.ApiManagement provider.",
      method: "GET",
      path: "/providers/Microsoft.ApiManagement/operations",
      operationId: "ApiManagementOperations_List",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listOperations()),
    },
    {
      name: "api_management_service_skus_list",
      description: "Get the available SKUs for a given API Management service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/skus",
      operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
      inputSchema: serviceSchema,
      handler: (input) => run(serviceSchema, input, async (parsed) => client.listAvailableServiceSkus(parsed)),
    },
    {
      name: "api_management_service_restore",
      description: "Restore an API Management service from a backup created by the backup operation.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/restore",
      operationId: "ApiManagementService_Restore",
      inputSchema: serviceBodySchema,
      handler: (input) =>
        run(serviceBodySchema, input, async (parsed) =>
          client.restore(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "api_management_service_backup",
      description: "Back up an API Management service to the given Azure Storage Account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backup",
      operationId: "ApiManagementService_Backup",
      inputSchema: serviceBodySchema,
      handler: (input) =>
        run(serviceBodySchema, input, async (parsed) =>
          client.backup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "api_management_service_create_or_update",
      description: "Create or update an API Management service.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      operationId: "ApiManagementService_CreateOrUpdate",
      inputSchema: serviceBodySchema,
      handler: (input) =>
        run(serviceBodySchema, input, async (parsed) =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "api_management_service_update",
      description: "Update an existing API Management service.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      operationId: "ApiManagementService_Update",
      inputSchema: serviceBodySchema,
      handler: (input) =>
        run(serviceBodySchema, input, async (parsed) =>
          client.update(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "api_management_service_get",
      description: "Get an API Management service resource description.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      operationId: "ApiManagementService_Get",
      inputSchema: serviceSchema,
      handler: (input) => run(serviceSchema, input, async (parsed) => client.get(parsed)),
    },
    {
      name: "api_management_service_delete",
      description: "Delete an existing API Management service.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      operationId: "ApiManagementService_Delete",
      inputSchema: serviceSchema,
      handler: (input) => run(serviceSchema, input, async (parsed) => client.delete(parsed)),
    },
    {
      name: "api_management_service_list_by_resource_group",
      description: "List all API Management services within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service",
      operationId: "ApiManagementService_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) => run(resourceGroupSchema, input, async (parsed) => client.listByResourceGroup(parsed)),
    },
    {
      name: "api_management_service_list",
      description: "List all API Management services within an Azure subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service",
      operationId: "ApiManagementService_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed) => client.list(parsed.subscriptionId)),
    },
    {
      name: "api_management_service_get_sso_token",
      description: "Get the Single-Sign-On token for the API Management service, valid for 5 minutes.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/getssotoken",
      operationId: "ApiManagementService_GetSsoToken",
      inputSchema: serviceSchema,
      handler: (input) => run(serviceSchema, input, async (parsed) => client.getSsoToken(parsed)),
    },
    {
      name: "api_management_service_check_name_availability",
      description: "Check availability and correctness of a name for an API Management service.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
      operationId: "ApiManagementService_CheckNameAvailability",
      inputSchema: nameAvailabilitySchema,
      handler: (input) =>
        run(nameAvailabilitySchema, input, async (parsed) =>
          client.checkNameAvailability(parsed.subscriptionId, parsed.body)
        ),
    },
    {
      name: "api_management_service_apply_network_configuration_updates",
      description: "Update the API Management resource running in the virtual network to pick up network settings.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/applynetworkconfigurationupdates",
      operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
      inputSchema: applyNetworkSchema,
      handler: (input) =>
        run(applyNetworkSchema, input, async (parsed) =>
          client.applyNetworkConfigurationUpdates(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body
          )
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

export type { ClientOptions };
