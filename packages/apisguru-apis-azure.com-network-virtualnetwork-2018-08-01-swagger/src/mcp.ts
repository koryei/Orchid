/**
 * Semantic MCP server for the Azure Network Virtual Networks REST API.
 * Every tool is generated from the endpoint table so MCP_TOOLS always matches
 * SDK_ENDPOINTS one to one, and every input schema is bounded against hostile
 * oversized / deeply nested / prototype-polluting payloads.
 */
import { z } from "zod";
import { VirtualNetworkClient, type ClientOptions } from "./client.js";
import { ENDPOINTS, type EndpointRow } from "./endpoints.js";
import { guardPayload } from "./guard.js";
import { UnsafeInputError } from "./security.js";

const MAX_SCHEMA_TEXT = 4_096;
const MAX_ARRAY_ITEMS = 1_024;
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;

const identifier = (description: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(512)
    .refine((value) => !CONTROL_CHARS.test(value), "must not contain control characters")
    .refine((value) => !value.includes(".."), "must not contain path traversal")
    .refine((value) => !/^[a-z][a-z0-9+.-]*:\/\//i.test(value), "must not contain a URL scheme")
    .describe(description);

const text = (description: string): z.ZodType<string> =>
  z
    .string()
    .max(MAX_SCHEMA_TEXT)
    .refine((value) => !CONTROL_CHARS.test(value), "must not contain control characters")
    .describe(description);

const tagMap: z.ZodType<Record<string, string>> = z
  .record(
    z
      .string()
      .max(MAX_SCHEMA_TEXT)
      .refine((value) => !CONTROL_CHARS.test(value), "must not contain control characters")
  )
  .refine((value) => Object.keys(value).length <= MAX_ARRAY_ITEMS, "too many tags");

const subResourceSchema = z.object({ id: text("Resource ID.").optional() }).strict();

const addressSpaceSchema = z
  .object({
    addressPrefixes: z
      .array(text("An address block in CIDR notation."))
      .max(MAX_ARRAY_ITEMS)
      .optional()
      .describe("A list of address blocks in CIDR notation."),
  })
  .strict();

const dhcpOptionsSchema = z
  .object({
    dnsServers: z
      .array(text("A DNS server address."))
      .max(MAX_ARRAY_ITEMS)
      .optional()
      .describe("The list of DNS server IP addresses."),
  })
  .strict();

const serviceEndpointSchema = z
  .object({
    locations: z.array(text("A location.")).max(MAX_ARRAY_ITEMS).optional().describe("A list of locations."),
    provisioningState: text("The provisioning state of the resource.").optional(),
    service: text("The type of the endpoint service.").optional(),
  })
  .strict();

const delegationSchema = z
  .object({
    id: text("Resource ID.").optional(),
    name: text("The name of the delegation.").optional(),
    properties: z
      .object({
        actions: z
          .array(text("An action."))
          .max(MAX_ARRAY_ITEMS)
          .optional()
          .describe("Actions permitted to the service upon delegation."),
        provisioningState: text("The provisioning state of the resource.").optional(),
        serviceName: text("The name of the delegated service.").optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subnetPropertiesSchema = z
  .object({
    addressPrefix: text("The address prefix for the subnet.").optional(),
    addressPrefixes: z
      .array(text("An address prefix."))
      .max(MAX_ARRAY_ITEMS)
      .optional()
      .describe("List of address prefixes for the subnet."),
    delegations: z
      .array(delegationSchema)
      .max(MAX_ARRAY_ITEMS)
      .optional()
      .describe("References to delegations on the subnet."),
    networkSecurityGroup: subResourceSchema.optional(),
    provisioningState: text("The provisioning state of the resource.").optional(),
    purpose: text("The purpose of the subnet.").optional(),
    routeTable: subResourceSchema.optional(),
    serviceEndpointPolicies: z.array(subResourceSchema).max(MAX_ARRAY_ITEMS).optional(),
    serviceEndpoints: z.array(serviceEndpointSchema).max(MAX_ARRAY_ITEMS).optional(),
  })
  .strict();

const subnetSchema = z
  .object({
    id: text("Resource ID.").optional(),
    name: text("The name of the subnet.").optional(),
    etag: text("A unique read-only string that changes whenever the resource is updated.").optional(),
    properties: subnetPropertiesSchema.optional(),
  })
  .strict();

const peeringPropertiesSchema = z
  .object({
    allowForwardedTraffic: z.boolean().optional(),
    allowGatewayTransit: z.boolean().optional(),
    allowVirtualNetworkAccess: z.boolean().optional(),
    peeringState: z.enum(["Initiated", "Connected", "Disconnected"]).optional(),
    provisioningState: text("The provisioning state of the resource.").optional(),
    remoteAddressSpace: addressSpaceSchema.optional(),
    remoteVirtualNetwork: subResourceSchema.optional(),
    useRemoteGateways: z.boolean().optional(),
  })
  .strict();

const peeringSchema = z
  .object({
    id: text("Resource ID.").optional(),
    name: text("The name of the peering.").optional(),
    etag: text("A unique read-only string that changes whenever the resource is updated.").optional(),
    properties: peeringPropertiesSchema.optional(),
  })
  .strict();

const virtualNetworkPropertiesSchema = z
  .object({
    addressSpace: addressSpaceSchema.optional(),
    ddosProtectionPlan: subResourceSchema.optional(),
    dhcpOptions: dhcpOptionsSchema.optional(),
    enableDdosProtection: z.boolean().optional(),
    enableVmProtection: z.boolean().optional(),
    provisioningState: text("The provisioning state of the resource.").optional(),
    resourceGuid: text("The resource GUID.").optional(),
    subnets: z.array(subnetSchema).max(MAX_ARRAY_ITEMS).optional(),
    virtualNetworkPeerings: z.array(peeringSchema).max(MAX_ARRAY_ITEMS).optional(),
  })
  .strict();

const virtualNetworkSchema = z
  .object({
    id: text("Resource ID.").optional(),
    location: text("Resource location.").optional(),
    name: text("Resource name.").optional(),
    tags: tagMap.optional().describe("Resource tags."),
    type: text("Resource type.").optional(),
    etag: text("A unique read-only string that changes whenever the resource is updated.").optional(),
    properties: virtualNetworkPropertiesSchema.optional(),
  })
  .strict();

const tagsObjectSchema = z.object({ tags: tagMap.optional().describe("Resource tags.") }).strict();

const BODY_SCHEMAS: Record<string, { schema: z.ZodTypeAny; description: string }> = {
  VirtualNetworks_UpdateTags: {
    schema: tagsObjectSchema,
    description: "Parameters supplied to update virtual network tags.",
  },
  VirtualNetworks_CreateOrUpdate: {
    schema: virtualNetworkSchema,
    description: "Parameters supplied to the create or update virtual network operation.",
  },
  Subnets_CreateOrUpdate: {
    schema: subnetSchema,
    description: "Parameters supplied to the create or update subnet operation.",
  },
  VirtualNetworkPeerings_CreateOrUpdate: {
    schema: peeringSchema,
    description: "Parameters supplied to the create or update virtual network peering operation.",
  },
};

const QUERY_SCHEMAS: Record<string, z.ZodTypeAny> = {
  $expand: text("Expands referenced resources.").optional(),
  ipAddress: z.string().min(1).max(64).describe("The private IP address to be verified."),
};

const PATH_DESCRIPTIONS: Record<string, string> = {
  subscriptionId: "The Azure subscription ID.",
  resourceGroupName: "The name of the resource group.",
  virtualNetworkName: "The name of the virtual network.",
  subnetName: "The name of the subnet.",
  virtualNetworkPeeringName: "The name of the virtual network peering.",
};

function buildShape(row: EndpointRow): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of row.pathParams) {
    shape[key] = identifier(PATH_DESCRIPTIONS[key] ?? `The ${key} path parameter.`);
  }
  for (const key of row.queryParams) {
    shape[key] = QUERY_SCHEMAS[key] ?? text(`The ${key} query parameter.`).optional();
  }
  if (row.hasBody) {
    const body = BODY_SCHEMAS[row.operationId];
    shape.body = (body?.schema ?? z.unknown()).describe(body?.description ?? "The request body.");
  }
  return shape;
}

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const HANDLERS: Record<string, (client: VirtualNetworkClient, input: Record<string, unknown>) => Promise<unknown>> = {
  VirtualNetworks_ListAll: (client, input) =>
    client.listAllVirtualNetworks({ subscriptionId: String(input.subscriptionId) }),
  VirtualNetworks_List: (client, input) =>
    client.listVirtualNetworks({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
    }),
  VirtualNetworks_Delete: async (client, input) => {
    await client.deleteVirtualNetwork({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
      virtualNetworkName: String(input.virtualNetworkName),
    });
    return { deleted: true };
  },
  VirtualNetworks_Get: (client, input) =>
    client.getVirtualNetwork({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
      virtualNetworkName: String(input.virtualNetworkName),
      expand: typeof input.$expand === "string" ? input.$expand : undefined,
    }),
  VirtualNetworks_UpdateTags: (client, input) =>
    client.updateVirtualNetworkTags({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
      virtualNetworkName: String(input.virtualNetworkName),
      body: input.body as { tags?: Record<string, string> },
    }),
  VirtualNetworks_CreateOrUpdate: (client, input) =>
    client.createOrUpdateVirtualNetwork({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
      virtualNetworkName: String(input.virtualNetworkName),
      body: input.body as { location?: string },
    }),
  VirtualNetworks_CheckIPAddressAvailability: (client, input) =>
    client.checkIPAddressAvailability({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
      virtualNetworkName: String(input.virtualNetworkName),
      ipAddress: String(input.ipAddress),
    }),
  Subnets_List: (client, input) =>
    client.listSubnets({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
      virtualNetworkName: String(input.virtualNetworkName),
    }),
  Subnets_Delete: async (client, input) => {
    await client.deleteSubnet({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
      virtualNetworkName: String(input.virtualNetworkName),
      subnetName: String(input.subnetName),
    });
    return { deleted: true };
  },
  Subnets_Get: (client, input) =>
    client.getSubnet({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
      virtualNetworkName: String(input.virtualNetworkName),
      subnetName: String(input.subnetName),
      expand: typeof input.$expand === "string" ? input.$expand : undefined,
    }),
  Subnets_CreateOrUpdate: (client, input) =>
    client.createOrUpdateSubnet({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
      virtualNetworkName: String(input.virtualNetworkName),
      subnetName: String(input.subnetName),
      body: input.body as { properties?: { addressPrefix?: string } },
    }),
  VirtualNetworks_ListUsage: (client, input) =>
    client.listVirtualNetworkUsage({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
      virtualNetworkName: String(input.virtualNetworkName),
    }),
  VirtualNetworkPeerings_List: (client, input) =>
    client.listVirtualNetworkPeerings({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
      virtualNetworkName: String(input.virtualNetworkName),
    }),
  VirtualNetworkPeerings_Delete: async (client, input) => {
    await client.deleteVirtualNetworkPeering({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
      virtualNetworkName: String(input.virtualNetworkName),
      virtualNetworkPeeringName: String(input.virtualNetworkPeeringName),
    });
    return { deleted: true };
  },
  VirtualNetworkPeerings_Get: (client, input) =>
    client.getVirtualNetworkPeering({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
      virtualNetworkName: String(input.virtualNetworkName),
      virtualNetworkPeeringName: String(input.virtualNetworkPeeringName),
    }),
  VirtualNetworkPeerings_CreateOrUpdate: (client, input) =>
    client.createOrUpdateVirtualNetworkPeering({
      subscriptionId: String(input.subscriptionId),
      resourceGroupName: String(input.resourceGroupName),
      virtualNetworkName: String(input.virtualNetworkName),
      virtualNetworkPeeringName: String(input.virtualNetworkPeeringName),
      body: input.body as { properties?: { allowVirtualNetworkAccess?: boolean } },
    }),
};

function buildTool(row: EndpointRow, client: VirtualNetworkClient): McpTool<unknown, unknown> {
  const schema = z.object(buildShape(row)).strict() as unknown as z.ZodType<unknown>;
  const handlerLookup = HANDLERS[row.operationId];
  return {
    name: row.tool,
    description: row.description,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<unknown> => {
      guardPayload(row.tool, input);
      const parsed = schema.parse(input);
      const record = parsed as Record<string, unknown>;
      if (!handlerLookup) {
        throw new UnsafeInputError(`No handler for operation: ${row.operationId}`);
      }
      return handlerLookup(client, record);
    },
  };
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new VirtualNetworkClient(options);
  return ENDPOINTS.map((row) => buildTool(row, client));
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

const schemaByName = new Map(MCP_TOOLS.map((tool) => [tool.name, tool.inputSchema]));

export function schemaFor(name: string): z.ZodType<unknown> | undefined {
  return schemaByName.get(name);
}

export const VirtualNetworksListAllInput = schemaFor("virtual_networks_list_all");
export const VirtualNetworksListInput = schemaFor("virtual_networks_list");
export const VirtualNetworksDeleteInput = schemaFor("virtual_networks_delete");
export const VirtualNetworksGetInput = schemaFor("virtual_networks_get");
export const VirtualNetworksUpdateTagsInput = schemaFor("virtual_networks_update_tags");
export const VirtualNetworksCreateOrUpdateInput = schemaFor("virtual_networks_create_or_update");
export const VirtualNetworksCheckIPAddressAvailabilityInput = schemaFor(
  "virtual_networks_check_ip_address_availability"
);
export const SubnetsListInput = schemaFor("subnets_list");
export const SubnetsDeleteInput = schemaFor("subnets_delete");
export const SubnetsGetInput = schemaFor("subnets_get");
export const SubnetsCreateOrUpdateInput = schemaFor("subnets_create_or_update");
export const VirtualNetworksListUsageInput = schemaFor("virtual_networks_list_usage");
export const VirtualNetworkPeeringsListInput = schemaFor("virtual_network_peerings_list");
export const VirtualNetworkPeeringsDeleteInput = schemaFor("virtual_network_peerings_delete");
export const VirtualNetworkPeeringsGetInput = schemaFor("virtual_network_peerings_get");
export const VirtualNetworkPeeringsCreateOrUpdateInput = schemaFor("virtual_network_peerings_create_or_update");
