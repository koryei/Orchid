import { z } from "zod";
import { InterfaceEndpointClient, type ClientOptions } from "./client.js";

const endpointServiceSchema = z
  .object({
    id: z.string().optional().describe("A unique identifier of the service being referenced by the interface endpoint."),
  })
  .strict();

const subnetSchema = z
  .object({
    id: z.string().optional().describe("Resource ID of the subnet."),
  })
  .strict();

const interfaceEndpointPropertiesSchema = z
  .object({
    endpointService: endpointServiceSchema.optional().describe("The service being brought into the virtual network."),
    fqdn: z
      .string()
      .optional()
      .describe("A first-party service FQDN mapped to the private IP allocated via this interface endpoint."),
    networkInterfaces: z
      .array(z.object({ id: z.string().optional() }).strict())
      .optional()
      .describe("References to the network interfaces created for this interface endpoint."),
    owner: z.string().optional().describe("Read-only identifier of who created this interface endpoint."),
    provisioningState: z.string().optional().describe("The provisioning state of the interface endpoint."),
    subnet: subnetSchema.optional().describe("The subnet of the interface endpoint."),
  })
  .strict();

const interfaceEndpointSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: interfaceEndpointPropertiesSchema.optional().describe("Properties of the interface endpoint."),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const interfaceEndpointName = z.string().min(1).describe("The name of the interface endpoint.");

export const InterfaceEndpointsListBySubscriptionInput = z.object({ subscriptionId }).strict();

export const InterfaceEndpointsListInput = z.object({ subscriptionId, resourceGroupName }).strict();

export const InterfaceEndpointsDeleteInput = z
  .object({ subscriptionId, resourceGroupName, interfaceEndpointName })
  .strict();

export const InterfaceEndpointsGetInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    interfaceEndpointName,
    expand: z.string().min(1).optional().describe("Expands referenced resources."),
  })
  .strict();

export const InterfaceEndpointsCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    interfaceEndpointName,
    body: interfaceEndpointSchema.describe(
      "Parameters supplied to the create or update interface endpoint operation."
    ),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new InterfaceEndpointClient(options);
  return [
    {
      name: "network_interface_endpoints_list_by_subscription",
      description: "Gets all interface endpoints in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/interfaceEndpoints",
      operationId: "InterfaceEndpoints_ListBySubscription",
      inputSchema: InterfaceEndpointsListBySubscriptionInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = InterfaceEndpointsListBySubscriptionInput.parse(input);
        return client.listBySubscription(parsed);
      },
    },
    {
      name: "network_interface_endpoints_list",
      description: "Gets all interface endpoints in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints",
      operationId: "InterfaceEndpoints_List",
      inputSchema: InterfaceEndpointsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = InterfaceEndpointsListInput.parse(input);
        return client.list(parsed);
      },
    },
    {
      name: "network_interface_endpoints_delete",
      description: "Deletes the specified interface endpoint.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}",
      operationId: "InterfaceEndpoints_Delete",
      inputSchema: InterfaceEndpointsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = InterfaceEndpointsDeleteInput.parse(input);
        await client.deleteInterfaceEndpoint(parsed);
        return { deleted: true };
      },
    },
    {
      name: "network_interface_endpoints_get",
      description: "Gets the specified interface endpoint by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}",
      operationId: "InterfaceEndpoints_Get",
      inputSchema: InterfaceEndpointsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = InterfaceEndpointsGetInput.parse(input);
        return client.getInterfaceEndpoint(parsed);
      },
    },
    {
      name: "network_interface_endpoints_create_or_update",
      description: "Creates or updates an interface endpoint in the specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}",
      operationId: "InterfaceEndpoints_CreateOrUpdate",
      inputSchema: InterfaceEndpointsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = InterfaceEndpointsCreateOrUpdateInput.parse(input);
        return client.createOrUpdate(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
