import { z } from "zod";
import {
  VirtualNetworkTapsClient,
  type ClientOptions,
  type VirtualNetworkTap,
  type VirtualNetworkTapListResult,
} from "./client.js";

const ApiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version. Defaults to 2018-08-01 when omitted.");

const SubscriptionField = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const ResourceGroupField = z.string().min(1).describe("The name of the resource group.");

const TapNameField = z.string().min(1).describe("The name of the virtual network tap.");

const TagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict()
  .describe("Tags object for patch operations.");

const IpConfigurationReferenceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
  })
  .strict();

const VirtualNetworkTapPropertiesSchema = z
  .object({
    destinationPort: z
      .number()
      .int()
      .optional()
      .describe("The VXLAN destination port that will receive the tapped traffic."),
    destinationNetworkInterfaceIPConfiguration: IpConfigurationReferenceSchema.optional(),
    destinationLoadBalancerFrontEndIPConfiguration: IpConfigurationReferenceSchema.optional(),
  })
  .strict();

const VirtualNetworkTapSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: VirtualNetworkTapPropertiesSchema.optional(),
  })
  .strict()
  .describe("Virtual Network Tap resource to create or update.");

export const ListAllInput = z
  .object({
    subscriptionId: SubscriptionField,
    apiVersion: ApiVersionField,
  })
  .strict();
export type ListAllInput = z.infer<typeof ListAllInput>;

export const ListByResourceGroupInput = z
  .object({
    subscriptionId: SubscriptionField,
    resourceGroupName: ResourceGroupField,
    apiVersion: ApiVersionField,
  })
  .strict();
export type ListByResourceGroupInput = z.infer<typeof ListByResourceGroupInput>;

export const GetInput = z
  .object({
    subscriptionId: SubscriptionField,
    resourceGroupName: ResourceGroupField,
    tapName: TapNameField,
    apiVersion: ApiVersionField,
  })
  .strict();
export type GetInput = z.infer<typeof GetInput>;

export const CreateOrUpdateInput = z
  .object({
    subscriptionId: SubscriptionField,
    resourceGroupName: ResourceGroupField,
    tapName: TapNameField,
    apiVersion: ApiVersionField,
    body: VirtualNetworkTapSchema,
  })
  .strict();
export type CreateOrUpdateInput = z.infer<typeof CreateOrUpdateInput>;

export const UpdateTagsInput = z
  .object({
    subscriptionId: SubscriptionField,
    resourceGroupName: ResourceGroupField,
    tapName: TapNameField,
    apiVersion: ApiVersionField,
    body: TagsObjectSchema,
  })
  .strict();
export type UpdateTagsInput = z.infer<typeof UpdateTagsInput>;

export const DeleteInput = z
  .object({
    subscriptionId: SubscriptionField,
    resourceGroupName: ResourceGroupField,
    tapName: TapNameField,
    apiVersion: ApiVersionField,
  })
  .strict();
export type DeleteInput = z.infer<typeof DeleteInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const SUBSCRIPTION_TAPS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps";
const GROUP_TAPS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps";
const TAP = `${GROUP_TAPS}/{tapName}`;

export function createListAllTool(
  options: ClientOptions = {}
): McpTool<ListAllInput, VirtualNetworkTapListResult> {
  return {
    name: "virtual_network_taps_list_all",
    description: "Lists every Virtual Network Tap in an Azure subscription.",
    method: "GET",
    path: SUBSCRIPTION_TAPS,
    operationId: "VirtualNetworkTaps_ListAll",
    inputSchema: ListAllInput,
    handler: async (input: ListAllInput): Promise<VirtualNetworkTapListResult> => {
      const parsed = ListAllInput.parse(input);
      return new VirtualNetworkTapsClient(options).listAll(parsed);
    },
  };
}

export function createListByResourceGroupTool(
  options: ClientOptions = {}
): McpTool<ListByResourceGroupInput, VirtualNetworkTapListResult> {
  return {
    name: "virtual_network_taps_list_by_resource_group",
    description: "Lists every Virtual Network Tap inside a single Azure resource group.",
    method: "GET",
    path: GROUP_TAPS,
    operationId: "VirtualNetworkTaps_ListByResourceGroup",
    inputSchema: ListByResourceGroupInput,
    handler: async (input: ListByResourceGroupInput): Promise<VirtualNetworkTapListResult> => {
      const parsed = ListByResourceGroupInput.parse(input);
      return new VirtualNetworkTapsClient(options).listByResourceGroup(parsed);
    },
  };
}

export function createGetTool(options: ClientOptions = {}): McpTool<GetInput, VirtualNetworkTap> {
  return {
    name: "virtual_network_taps_get",
    description: "Gets a single Virtual Network Tap by resource group and tap name.",
    method: "GET",
    path: TAP,
    operationId: "VirtualNetworkTaps_Get",
    inputSchema: GetInput,
    handler: async (input: GetInput): Promise<VirtualNetworkTap> => {
      const parsed = GetInput.parse(input);
      return new VirtualNetworkTapsClient(options).get(parsed);
    },
  };
}

export function createCreateOrUpdateTool(
  options: ClientOptions = {}
): McpTool<CreateOrUpdateInput, VirtualNetworkTap> {
  return {
    name: "virtual_network_taps_create_or_update",
    description: "Creates or replaces a Virtual Network Tap with the supplied resource definition.",
    method: "PUT",
    path: TAP,
    operationId: "VirtualNetworkTaps_CreateOrUpdate",
    inputSchema: CreateOrUpdateInput,
    handler: async (input: CreateOrUpdateInput): Promise<VirtualNetworkTap> => {
      const parsed = CreateOrUpdateInput.parse(input);
      return new VirtualNetworkTapsClient(options).createOrUpdate(parsed);
    },
  };
}

export function createUpdateTagsTool(
  options: ClientOptions = {}
): McpTool<UpdateTagsInput, VirtualNetworkTap> {
  return {
    name: "virtual_network_taps_update_tags",
    description: "Patches the tag map of an existing Virtual Network Tap.",
    method: "PATCH",
    path: TAP,
    operationId: "VirtualNetworkTaps_UpdateTags",
    inputSchema: UpdateTagsInput,
    handler: async (input: UpdateTagsInput): Promise<VirtualNetworkTap> => {
      const parsed = UpdateTagsInput.parse(input);
      return new VirtualNetworkTapsClient(options).updateTags(parsed);
    },
  };
}

export function createDeleteTool(options: ClientOptions = {}): McpTool<DeleteInput, void> {
  return {
    name: "virtual_network_taps_delete",
    description: "Deletes a Virtual Network Tap by resource group and tap name.",
    method: "DELETE",
    path: TAP,
    operationId: "VirtualNetworkTaps_Delete",
    inputSchema: DeleteInput,
    handler: async (input: DeleteInput): Promise<void> => {
      const parsed = DeleteInput.parse(input);
      return new VirtualNetworkTapsClient(options).delete(parsed);
    },
  };
}

export const MCP_TOOLS = [
  createListAllTool(),
  createListByResourceGroupTool(),
  createGetTool(),
  createCreateOrUpdateTool(),
  createUpdateTagsTool(),
  createDeleteTool(),
] as const;

export type AnyMcpTool = (typeof MCP_TOOLS)[number];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
