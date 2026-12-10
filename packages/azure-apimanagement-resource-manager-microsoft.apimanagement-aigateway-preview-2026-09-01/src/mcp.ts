import { z } from "zod";
import {
  AiGatewayClient,
  type AiGatewayResource,
  type AiGatewayResourceListResult,
  type AiGatewayUpdateParameters,
  type ClientOptions,
  type OperationListResult,
} from "./client.js";

const SubscriptionId = z.string().min(1).describe("Azure subscription identifier (GUID).");
const ResourceGroupName = z
  .string()
  .min(1)
  .describe("Azure resource group name that contains the AI Gateway resource.");
const AiGatewayName = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{1,22}[a-z0-9]$/)
  .describe("The name of the AiGatewayResource (2-24 lowercase alphanumeric or hyphen characters).");
const IfMatch = z.string().min(1).describe("The If-Match header that makes a request conditional (ETag).");
const ApiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Override the api-version query parameter, defaults to 2026-09-01-preview.");

const UserAssignedIdentityInput = z.object({
  principalId: z.string().optional(),
  clientId: z.string().optional(),
});

const ManagedServiceIdentityInput = z
  .object({
    type: z.enum(["None", "SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned"]).optional(),
    principalId: z.string().optional(),
    tenantId: z.string().optional(),
    userAssignedIdentities: z.record(UserAssignedIdentityInput).optional(),
  })
  .describe("Managed identity assigned to the AI Gateway.");

const SkuInput = z
  .object({
    name: z.string().optional(),
    tier: z.enum(["Free", "Basic", "Standard", "Premium"]).optional(),
    size: z.string().optional(),
    family: z.string().optional(),
    capacity: z.number().int().optional(),
  })
  .describe("SKU of the AI Gateway resource.");

const AiGatewayPropertiesInput = z
  .object({
    provisioningState: z.enum(["Succeeded", "Failed", "Canceled"]).optional(),
    frontend: z.object({ defaultHostname: z.string().optional() }).optional(),
    backend: z.object({ subnet: z.object({ id: z.string().min(1) }).optional() }).optional(),
  })
  .describe("Properties of an AI Gateway resource.");

const AiGatewayResourceInput = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: AiGatewayPropertiesInput,
    identity: ManagedServiceIdentityInput.optional(),
    sku: SkuInput.optional(),
    eTag: z.string().optional(),
  })
  .strict()
  .describe("An AI Gateway resource payload.");

const AiGatewayUpdateParametersInput = z
  .object({
    tags: z.record(z.string()).optional(),
    identity: ManagedServiceIdentityInput.optional(),
    sku: SkuInput.optional(),
  })
  .strict()
  .describe("Parameters for updating an AI Gateway.");

export const ListOperationsInput = z.object({ apiVersion: ApiVersion }).strict();

export const ListBySubscriptionInput = z
  .object({ subscriptionId: SubscriptionId, apiVersion: ApiVersion })
  .strict();

export const ListByResourceGroupInput = z
  .object({ subscriptionId: SubscriptionId, resourceGroupName: ResourceGroupName, apiVersion: ApiVersion })
  .strict();

export const GetAiGatewayInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    aiGatewayName: AiGatewayName,
    apiVersion: ApiVersion,
  })
  .strict();

export const CreateOrUpdateAiGatewayInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    aiGatewayName: AiGatewayName,
    body: AiGatewayResourceInput,
    apiVersion: ApiVersion,
  })
  .strict();

export const UpdateAiGatewayInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    aiGatewayName: AiGatewayName,
    ifMatch: IfMatch,
    body: AiGatewayUpdateParametersInput,
    apiVersion: ApiVersion,
  })
  .strict();

export const DeleteAiGatewayInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    aiGatewayName: AiGatewayName,
    ifMatch: IfMatch,
    apiVersion: ApiVersion,
  })
  .strict();

export type ListOperationsInput = z.infer<typeof ListOperationsInput>;
export type ListBySubscriptionInput = z.infer<typeof ListBySubscriptionInput>;
export type ListByResourceGroupInput = z.infer<typeof ListByResourceGroupInput>;
export type GetAiGatewayInput = z.infer<typeof GetAiGatewayInput>;
export type CreateOrUpdateAiGatewayInput = z.infer<typeof CreateOrUpdateAiGatewayInput>;
export type UpdateAiGatewayInput = z.infer<typeof UpdateAiGatewayInput>;
export type DeleteAiGatewayInput = z.infer<typeof DeleteAiGatewayInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  handler(input: unknown): Promise<unknown>;
}

export interface TypedMcpTool<TInput, TOutput> extends McpTool {
  readonly inputSchema: z.ZodType<TInput>;
  handler(input: TInput): Promise<TOutput>;
}

export interface DeleteResult {
  readonly deleted: boolean;
}

function withVersion(options: ClientOptions, apiVersion?: string): ClientOptions {
  if (apiVersion === undefined) return options;
  return { ...options, apiVersion };
}

export function createListOperationsTool(
  options: ClientOptions = {},
): TypedMcpTool<ListOperationsInput, OperationListResult> {
  return {
    name: "operations_list",
    description: "Lists all available REST API operations of the Microsoft.ApiManagement resource provider.",
    method: "GET",
    path: "/providers/Microsoft.ApiManagement/operations",
    operationId: "Operations_List",
    inputSchema: ListOperationsInput,
    handler: async (input) => {
      const parsed = ListOperationsInput.parse(input);
      return new AiGatewayClient(withVersion(options, parsed.apiVersion)).listOperations();
    },
  };
}

export function createListBySubscriptionTool(
  options: ClientOptions = {},
): TypedMcpTool<ListBySubscriptionInput, AiGatewayResourceListResult> {
  return {
    name: "ai_gateway_list_by_subscription",
    description: "Lists every AI Gateway resource deployed in an Azure subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/aigateways",
    operationId: "AiGatewayResources_ListBySubscription",
    inputSchema: ListBySubscriptionInput,
    handler: async (input) => {
      const parsed = ListBySubscriptionInput.parse(input);
      return new AiGatewayClient(withVersion(options, parsed.apiVersion)).listBySubscription(parsed.subscriptionId);
    },
  };
}

export function createListByResourceGroupTool(
  options: ClientOptions = {},
): TypedMcpTool<ListByResourceGroupInput, AiGatewayResourceListResult> {
  return {
    name: "ai_gateway_list_by_resource_group",
    description: "Lists AI Gateway resources inside a single Azure resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways",
    operationId: "AiGatewayResources_ListByResourceGroup",
    inputSchema: ListByResourceGroupInput,
    handler: async (input) => {
      const parsed = ListByResourceGroupInput.parse(input);
      return new AiGatewayClient(withVersion(options, parsed.apiVersion)).listByResourceGroup(
        parsed.subscriptionId,
        parsed.resourceGroupName,
      );
    },
  };
}

export function createGetAiGatewayTool(
  options: ClientOptions = {},
): TypedMcpTool<GetAiGatewayInput, AiGatewayResource> {
  return {
    name: "ai_gateway_get",
    description: "Retrieves one AI Gateway resource including its frontend hostname and backend subnet.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}",
    operationId: "AiGatewayResources_Get",
    inputSchema: GetAiGatewayInput,
    handler: async (input) => {
      const parsed = GetAiGatewayInput.parse(input);
      return new AiGatewayClient(withVersion(options, parsed.apiVersion)).get(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.aiGatewayName,
      );
    },
  };
}

export function createCreateOrUpdateAiGatewayTool(
  options: ClientOptions = {},
): TypedMcpTool<CreateOrUpdateAiGatewayInput, AiGatewayResource> {
  return {
    name: "ai_gateway_create_or_update",
    description: "Creates or replaces an AI Gateway resource (long running Azure operation).",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}",
    operationId: "AiGatewayResources_CreateOrUpdate",
    inputSchema: CreateOrUpdateAiGatewayInput,
    handler: async (input) => {
      const parsed = CreateOrUpdateAiGatewayInput.parse(input);
      const body: AiGatewayResource = parsed.body;
      return new AiGatewayClient(withVersion(options, parsed.apiVersion)).createOrUpdate(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.aiGatewayName,
        body,
      );
    },
  };
}

export function createUpdateAiGatewayTool(
  options: ClientOptions = {},
): TypedMcpTool<UpdateAiGatewayInput, AiGatewayResource> {
  return {
    name: "ai_gateway_update",
    description: "Updates tags, identity or SKU of an AI Gateway resource using a conditional If-Match request.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}",
    operationId: "AiGatewayResources_Update",
    inputSchema: UpdateAiGatewayInput,
    handler: async (input) => {
      const parsed = UpdateAiGatewayInput.parse(input);
      const body: AiGatewayUpdateParameters = parsed.body;
      return new AiGatewayClient(withVersion(options, parsed.apiVersion)).update(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.aiGatewayName,
        body,
        parsed.ifMatch,
      );
    },
  };
}

export function createDeleteAiGatewayTool(options: ClientOptions = {}): TypedMcpTool<DeleteAiGatewayInput, DeleteResult> {
  return {
    name: "ai_gateway_delete",
    description: "Deletes an AI Gateway resource using a conditional If-Match request.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways/{aiGatewayName}",
    operationId: "AiGatewayResources_Delete",
    inputSchema: DeleteAiGatewayInput,
    handler: async (input) => {
      const parsed = DeleteAiGatewayInput.parse(input);
      await new AiGatewayClient(withVersion(options, parsed.apiVersion)).remove(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.aiGatewayName,
        parsed.ifMatch,
      );
      return { deleted: true };
    },
  };
}

export function createMcpServer(options: ClientOptions = {}): readonly McpTool[] {
  return [
    createListOperationsTool(options),
    createListBySubscriptionTool(options),
    createListByResourceGroupTool(options),
    createGetAiGatewayTool(options),
    createCreateOrUpdateAiGatewayTool(options),
    createUpdateAiGatewayTool(options),
    createDeleteAiGatewayTool(options),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createMcpServer();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
