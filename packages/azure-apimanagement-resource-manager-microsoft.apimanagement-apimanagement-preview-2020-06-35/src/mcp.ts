import { z } from "zod";
import { ApiError, ApiManagementClient, type ClientOptions } from "./client";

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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-35";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client subscription id");

const serviceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
    serviceName: z.string().min(1).describe("Name of the API Management service"),
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: z.string().min(1).describe("Resource group to list API Management services from"),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const emptySchema = z.object({}).strict();

const jsonBodySchema = z.record(z.unknown()).describe("Request body sent as JSON to the operation");

const serviceWithBodySchema = serviceSchema.extend({ body: jsonBodySchema });

const applyNetworkSchema = serviceSchema.extend({
  body: z
    .object({ location: z.string().min(1).optional().describe("Region to update for a multi-region service") })
    .strict()
    .optional()
    .describe("Optional parameters for the apply network configuration operation"),
});

const nameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: z.string().min(1).describe("Candidate API Management service name"),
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
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return [
    {
      name: "list_operations",
      description:
        "List all REST API operations available from the Microsoft.ApiManagement resource provider (GET /providers/Microsoft.ApiManagement/operations).",
      method: "GET",
      path: "/providers/Microsoft.ApiManagement/operations",
      operationId: "ApiManagementOperations_List",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listOperations()),
    },
    {
      name: "list_available_service_skus",
      description:
        "List the SKUs available for a given API Management service, including capacity ranges and scale type.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/skus",
      operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
      inputSchema: serviceSchema,
      handler: (input) => run(serviceSchema, input, async (parsed) => client.listAvailableServiceSkus(parsed)),
    },
    {
      name: "restore_service",
      description:
        "Restore an API Management service from a backup produced by the backup operation. Long-running operation.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/restore",
      operationId: "ApiManagementService_Restore",
      inputSchema: serviceWithBodySchema,
      handler: (input) =>
        run(serviceWithBodySchema, input, async (parsed) =>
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
      name: "backup_service",
      description: "Create a backup of an API Management service into an Azure Storage container. Long-running operation.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backup",
      operationId: "ApiManagementService_Backup",
      inputSchema: serviceWithBodySchema,
      handler: (input) =>
        run(serviceWithBodySchema, input, async (parsed) =>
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
      name: "create_or_update_service",
      description: "Create or update an API Management service instance. Long-running operation.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      operationId: "ApiManagementService_CreateOrUpdate",
      inputSchema: serviceWithBodySchema,
      handler: (input) =>
        run(serviceWithBodySchema, input, async (parsed) =>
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
      name: "update_service",
      description: "Update an existing API Management service instance. Long-running operation.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      operationId: "ApiManagementService_Update",
      inputSchema: serviceWithBodySchema,
      handler: (input) =>
        run(serviceWithBodySchema, input, async (parsed) =>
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
      name: "get_service",
      description: "Get the resource description of a single API Management service instance.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      operationId: "ApiManagementService_Get",
      inputSchema: serviceSchema,
      handler: (input) => run(serviceSchema, input, async (parsed) => client.getService(parsed)),
    },
    {
      name: "delete_service",
      description: "Delete an existing API Management service instance. Long-running operation.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
      operationId: "ApiManagementService_Delete",
      inputSchema: serviceSchema,
      handler: (input) => run(serviceSchema, input, async (parsed) => client.deleteService(parsed)),
    },
    {
      name: "list_services_by_resource_group",
      description: "List all API Management services inside a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service",
      operationId: "ApiManagementService_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) => run(resourceGroupSchema, input, async (parsed) => client.listByResourceGroup(parsed)),
    },
    {
      name: "list_services",
      description: "List all API Management services inside a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service",
      operationId: "ApiManagementService_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) => run(subscriptionOnlySchema, input, async (parsed) => client.listServices(parsed)),
    },
    {
      name: "get_sso_token",
      description: "Get the Single-Sign-On token (valid for five minutes) for an API Management service.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/getssotoken",
      operationId: "ApiManagementService_GetSsoToken",
      inputSchema: serviceSchema,
      handler: (input) => run(serviceSchema, input, async (parsed) => client.getSsoToken(parsed)),
    },
    {
      name: "check_name_availability",
      description: "Check availability and correctness of a candidate API Management service name.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
      operationId: "ApiManagementService_CheckNameAvailability",
      inputSchema: nameAvailabilitySchema,
      handler: (input) => run(nameAvailabilitySchema, input, async (parsed) => client.checkNameAvailability(parsed)),
    },
    {
      name: "get_domain_ownership_identifier",
      description: "Get the custom domain ownership identifier for an API Management service.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier",
      operationId: "ApiManagementService_GetDomainOwnershipIdentifier",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed) => client.getDomainOwnershipIdentifier(parsed)),
    },
    {
      name: "apply_network_configuration_updates",
      description:
        "Apply updated DNS/network configuration to a virtual-network deployed API Management service. Long-running operation.",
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
            parsed.body ?? {}
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApiManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApiManagementClient());

export type { ClientOptions };
