import { z } from "zod";
import {
  NatGatewaysClient,
  type ClientOptions,
  type NatGateway,
  type NatGatewayListResult,
} from "./client.js";

export const SubscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

export const ResourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");

export const NatGatewayNameSchema = z.string().min(1).describe("The name of the nat gateway.");

export const ApiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version. Defaults to 2019-02-01.");

export const SubResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID.") })
  .describe("Reference to another subresource.");

export const NatGatewaySkuSchema = z
  .object({
    name: z.string().optional().describe("Name of Nat Gateway SKU."),
  })
  .describe("SKU of nat gateway.");

export const NatGatewayPropertiesFormatSchema = z
  .object({
    idleTimeoutInMinutes: z.number().int().optional().describe("The idle timeout of the nat gateway."),
    provisioningState: z.string().optional().describe("The provisioning state of the NatGateway resource."),
    publicIpAddresses: z.array(SubResourceSchema).optional().describe("Public ip addresses associated with the nat gateway."),
    publicIpPrefixes: z.array(SubResourceSchema).optional().describe("Public ip prefixes associated with the nat gateway."),
    resourceGuid: z.string().optional().describe("The resource GUID property of the nat gateway resource."),
    subnets: z.array(SubResourceSchema).optional().describe("References to the subnets using this nat gateway."),
  })
  .describe("Nat Gateway properties.");

export const NatGatewaySchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    properties: NatGatewayPropertiesFormatSchema.optional(),
    sku: NatGatewaySkuSchema.optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .describe("Nat Gateway resource.");

export const TagsObjectSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .describe("Tags object for patch operations.");

export const ListAllInput = z.object({ subscriptionId: SubscriptionIdSchema, apiVersion: ApiVersionSchema }).strict();
export type ListAllInput = z.infer<typeof ListAllInput>;

export const ListInput = z
  .object({ subscriptionId: SubscriptionIdSchema, resourceGroupName: ResourceGroupNameSchema, apiVersion: ApiVersionSchema })
  .strict();
export type ListInput = z.infer<typeof ListInput>;

export const GetInput = z
  .object({
    subscriptionId: SubscriptionIdSchema,
    resourceGroupName: ResourceGroupNameSchema,
    natGatewayName: NatGatewayNameSchema,
    apiVersion: ApiVersionSchema,
    expand: z.string().optional().describe("Expands referenced resources."),
  })
  .strict();
export type GetInput = z.infer<typeof GetInput>;

export const DeleteInput = z
  .object({
    subscriptionId: SubscriptionIdSchema,
    resourceGroupName: ResourceGroupNameSchema,
    natGatewayName: NatGatewayNameSchema,
    apiVersion: ApiVersionSchema,
  })
  .strict();
export type DeleteInput = z.infer<typeof DeleteInput>;

export const UpdateTagsInput = z
  .object({
    subscriptionId: SubscriptionIdSchema,
    resourceGroupName: ResourceGroupNameSchema,
    natGatewayName: NatGatewayNameSchema,
    apiVersion: ApiVersionSchema,
    body: TagsObjectSchema,
  })
  .strict();
export type UpdateTagsInput = z.infer<typeof UpdateTagsInput>;

export const CreateOrUpdateInput = z
  .object({
    subscriptionId: SubscriptionIdSchema,
    resourceGroupName: ResourceGroupNameSchema,
    natGatewayName: NatGatewayNameSchema,
    apiVersion: ApiVersionSchema,
    body: NatGatewaySchema,
  })
  .strict();
export type CreateOrUpdateInput = z.infer<typeof CreateOrUpdateInput>;

export type ToolResult = NatGateway | NatGatewayListResult | void;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<ToolResult>;
}

export type AnyMcpTool =
  | McpTool<ListAllInput>
  | McpTool<ListInput>
  | McpTool<GetInput>
  | McpTool<DeleteInput>
  | McpTool<UpdateTagsInput>
  | McpTool<CreateOrUpdateInput>;

export interface McpToolOptions extends ClientOptions {
  client?: NatGatewaysClient;
}

function clientFor(options: McpToolOptions): NatGatewaysClient {
  return options.client ?? new NatGatewaysClient(options);
}

export function createListAllTool(options: McpToolOptions = {}): McpTool<ListAllInput> {
  return {
    name: "nat_gateways_list_all",
    description: "Gets all the Nat Gateways in a subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/natGateways",
    operationId: "NatGateways_ListAll",
    inputSchema: ListAllInput,
    handler: async (input: ListAllInput): Promise<NatGatewayListResult> =>
      clientFor(options).listAll(ListAllInput.parse(input)),
  };
}

export function createListTool(options: McpToolOptions = {}): McpTool<ListInput> {
  return {
    name: "nat_gateways_list",
    description: "Gets all nat gateways in a resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways",
    operationId: "NatGateways_List",
    inputSchema: ListInput,
    handler: async (input: ListInput): Promise<NatGatewayListResult> =>
      clientFor(options).list(ListInput.parse(input)),
  };
}

export function createGetTool(options: McpToolOptions = {}): McpTool<GetInput> {
  return {
    name: "nat_gateways_get",
    description: "Gets the specified nat gateway in a specified resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
    operationId: "NatGateways_Get",
    inputSchema: GetInput,
    handler: async (input: GetInput): Promise<NatGateway> => clientFor(options).get(GetInput.parse(input)),
  };
}

export function createDeleteTool(options: McpToolOptions = {}): McpTool<DeleteInput> {
  return {
    name: "nat_gateways_delete",
    description: "Deletes the specified nat gateway.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
    operationId: "NatGateways_Delete",
    inputSchema: DeleteInput,
    handler: async (input: DeleteInput): Promise<void> => clientFor(options).delete(DeleteInput.parse(input)),
  };
}

export function createUpdateTagsTool(options: McpToolOptions = {}): McpTool<UpdateTagsInput> {
  return {
    name: "nat_gateways_update_tags",
    description: "Updates nat gateway tags.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
    operationId: "NatGateways_UpdateTags",
    inputSchema: UpdateTagsInput,
    handler: async (input: UpdateTagsInput): Promise<NatGateway> =>
      clientFor(options).updateTags(UpdateTagsInput.parse(input)),
  };
}

export function createCreateOrUpdateTool(options: McpToolOptions = {}): McpTool<CreateOrUpdateInput> {
  return {
    name: "nat_gateways_create_or_update",
    description: "Creates or updates a nat gateway.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
    operationId: "NatGateways_CreateOrUpdate",
    inputSchema: CreateOrUpdateInput,
    handler: async (input: CreateOrUpdateInput): Promise<NatGateway> =>
      clientFor(options).createOrUpdate(CreateOrUpdateInput.parse(input)),
  };
}

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createListAllTool(),
  createListTool(),
  createGetTool(),
  createDeleteTool(),
  createUpdateTagsTool(),
  createCreateOrUpdateTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
