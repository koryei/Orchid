import { z } from "zod";
import {
  PublicIPAddressesClient,
  type ClientOptions,
  type PublicIPAddress,
  type PublicIPAddressListResult,
} from "./client.js";

const SubscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id. Falls back to the client's configured subscriptionId.");

const ResourceGroupName = z.string().min(1).describe("Name of the Azure resource group.");

const PublicIpAddressName = z.string().min(1).describe("Name of the public IP address resource.");

const Tags = z.record(z.string()).describe("Resource tags as a flat string key/value map.");

const PublicIPAddressBody = z
  .object({
    location: z.string().optional().describe("Azure region of the resource, for example westus."),
    tags: Tags.optional(),
    etag: z.string().optional(),
    zones: z.array(z.string()).optional().describe("Availability zones for the allocated IP."),
    sku: z.object({ name: z.enum(["Basic", "Standard"]).optional() }).strict().optional(),
    properties: z
      .object({
        idleTimeoutInMinutes: z.number().int().optional(),
        ipAddress: z.string().optional(),
        provisioningState: z.string().optional(),
        publicIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
        publicIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        resourceGuid: z.string().optional(),
        dnsSettings: z
          .object({
            domainNameLabel: z.string().optional(),
            fqdn: z.string().optional(),
            reverseFqdn: z.string().optional(),
          })
          .strict()
          .optional(),
        ddosSettings: z
          .object({
            protectionCoverage: z.enum(["Basic", "Standard"]).optional(),
            ddosCustomPolicy: z.object({ id: z.string().optional() }).strict().optional(),
          })
          .strict()
          .optional(),
        ipTags: z
          .array(z.object({ ipTagType: z.string().optional(), tag: z.string().optional() }).strict())
          .optional(),
        ipConfiguration: z.object({ id: z.string().optional() }).strict().optional(),
        publicIPPrefix: z.object({ id: z.string().optional() }).strict().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const ListAllInput = z.object({ subscriptionId: SubscriptionId }).strict();
export const ListInput = z
  .object({ subscriptionId: SubscriptionId, resourceGroupName: ResourceGroupName })
  .strict();
export const GetInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    publicIpAddressName: PublicIpAddressName,
    expand: z.string().min(1).optional().describe("Expands referenced resources."),
  })
  .strict();
export const DeleteInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    publicIpAddressName: PublicIpAddressName,
  })
  .strict();
export const UpdateTagsInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    publicIpAddressName: PublicIpAddressName,
    body: z.object({ tags: Tags.optional() }).strict().describe("Tags object for patch operations."),
  })
  .strict();
export const CreateOrUpdateInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    publicIpAddressName: PublicIpAddressName,
    body: PublicIPAddressBody.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

export type ListAllInput = z.infer<typeof ListAllInput>;
export type ListInput = z.infer<typeof ListInput>;
export type GetInput = z.infer<typeof GetInput>;
export type DeleteInput = z.infer<typeof DeleteInput>;
export type UpdateTagsInput = z.infer<typeof UpdateTagsInput>;
export type CreateOrUpdateInput = z.infer<typeof CreateOrUpdateInput>;

export interface McpTool<TInput, TResult> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TResult>;
}

/**
 * Type-erased view of an MCP tool used for the public registry. The `handler`
 * parameter is `never` so every concretely typed tool is assignable, and the
 * schema keeps its runtime `safeParse` contract.
 */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: never) => Promise<unknown>;
}

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}";

export function createListAllTool(
  options: ClientOptions = {}
): McpTool<ListAllInput, PublicIPAddressListResult> {
  return {
    name: "public_ip_addresses_list_all",
    description: "List every public IP address in the subscription.",
    method: "GET",
    path: LIST_ALL_PATH,
    operationId: "PublicIPAddresses_ListAll",
    inputSchema: ListAllInput,
    handler: async (input: ListAllInput): Promise<PublicIPAddressListResult> => {
      const parsed = ListAllInput.parse(input);
      return new PublicIPAddressesClient(options).listAll(parsed);
    },
  };
}

export function createListTool(options: ClientOptions = {}): McpTool<ListInput, PublicIPAddressListResult> {
  return {
    name: "public_ip_addresses_list",
    description: "List every public IP address inside one resource group.",
    method: "GET",
    path: GROUP_PATH,
    operationId: "PublicIPAddresses_List",
    inputSchema: ListInput,
    handler: async (input: ListInput): Promise<PublicIPAddressListResult> => {
      const parsed = ListInput.parse(input);
      return new PublicIPAddressesClient(options).list(parsed);
    },
  };
}

export function createGetTool(options: ClientOptions = {}): McpTool<GetInput, PublicIPAddress> {
  return {
    name: "public_ip_addresses_get",
    description: "Fetch a single public IP address resource by name from a resource group.",
    method: "GET",
    path: ITEM_PATH,
    operationId: "PublicIPAddresses_Get",
    inputSchema: GetInput,
    handler: async (input: GetInput): Promise<PublicIPAddress> => {
      const parsed = GetInput.parse(input);
      return new PublicIPAddressesClient(options).get(parsed);
    },
  };
}

export function createDeleteTool(options: ClientOptions = {}): McpTool<DeleteInput, void> {
  return {
    name: "public_ip_addresses_delete",
    description: "Delete a public IP address resource from a resource group.",
    method: "DELETE",
    path: ITEM_PATH,
    operationId: "PublicIPAddresses_Delete",
    inputSchema: DeleteInput,
    handler: async (input: DeleteInput): Promise<void> => {
      const parsed = DeleteInput.parse(input);
      await new PublicIPAddressesClient(options).delete(parsed);
    },
  };
}

export function createUpdateTagsTool(options: ClientOptions = {}): McpTool<UpdateTagsInput, PublicIPAddress> {
  return {
    name: "public_ip_addresses_update_tags",
    description: "Patch the tags of an existing public IP address resource.",
    method: "PATCH",
    path: ITEM_PATH,
    operationId: "PublicIPAddresses_UpdateTags",
    inputSchema: UpdateTagsInput,
    handler: async (input: UpdateTagsInput): Promise<PublicIPAddress> => {
      const parsed = UpdateTagsInput.parse(input);
      return new PublicIPAddressesClient(options).updateTags(parsed);
    },
  };
}

export function createCreateOrUpdateTool(
  options: ClientOptions = {}
): McpTool<CreateOrUpdateInput, PublicIPAddress> {
  return {
    name: "public_ip_addresses_create_or_update",
    description: "Create or replace a static or dynamic public IP address resource.",
    method: "PUT",
    path: ITEM_PATH,
    operationId: "PublicIPAddresses_CreateOrUpdate",
    inputSchema: CreateOrUpdateInput,
    handler: async (input: CreateOrUpdateInput): Promise<PublicIPAddress> => {
      const parsed = CreateOrUpdateInput.parse(input);
      return new PublicIPAddressesClient(options).createOrUpdate(parsed);
    },
  };
}

export function createMcpTools(options: ClientOptions = {}): McpToolDescriptor[] {
  return [
    createListAllTool(options),
    createListTool(options),
    createGetTool(options),
    createDeleteTool(options),
    createUpdateTagsTool(options),
    createCreateOrUpdateTool(options),
  ];
}

export const MCP_TOOLS: readonly McpToolDescriptor[] = createMcpTools();

export function findTool(name: string): McpToolDescriptor | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
