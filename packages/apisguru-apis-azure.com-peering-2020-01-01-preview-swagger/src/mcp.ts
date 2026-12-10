import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckServiceProviderAvailabilityInput,
  type ClientOptions,
  type OperationListResult,
  type Peering,
  type PeeringListResult,
  type PeeringLocationListResult,
  type PeeringRegisteredAsn,
  type PeeringRegisteredAsnListResult,
  type PeeringRegisteredPrefix,
  type PeeringRegisteredPrefixListResult,
  type PeeringService,
  type PeeringServiceCountryListResult,
  type PeeringServiceListResult,
  type PeeringServiceLocationListResult,
  type PeeringServicePrefix,
  type PeeringServicePrefixListResult,
  type PeeringServiceProviderListResult,
  type PeerAsn,
  type PeerAsnListResult,
  type ResourceTags,
  type ServiceProviderAvailability,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Peering API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-peering-2020-01-01-preview-swagger";
const SERVER_VERSION = "2020-01-01-preview";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("The Azure resource group name");
const peeringName = z.string().min(1).describe("The name of the peering");
const peeringServiceName = z.string().min(1).describe("The name of the peering service");
const prefixName = z.string().min(1).describe("The name of the peering service prefix");
const peerAsnName = z.string().min(1).describe("The peer ASN name");
const registeredAsnName = z.string().min(1).describe("The name of the registered ASN");
const registeredPrefixName = z.string().min(1).describe("The name of the registered prefix");
const expand = z.string().optional().describe("The properties to be expanded");
const armResource = {
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
};
const contactDetail = z
  .object({
    email: z.string().optional(),
    phone: z.string().optional(),
    role: z.enum(["Noc", "Policy", "Technical", "Service", "Other"]).optional(),
  })
  .strict();
const peerAsnBody = z
  .object({
    ...armResource,
    properties: z
      .object({
        peerAsn: z.number().int().optional(),
        peerContactDetail: z.array(contactDetail).optional(),
        peerName: z.string().optional(),
        validationState: z.enum(["None", "Pending", "Approved", "Failed"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
const resourceTags = z
  .object({
    tags: z.record(z.string()).optional().describe("Gets or sets the tags, a dictionary of descriptors arm object"),
  })
  .strict();
const peeringServiceBody = z
  .object({
    ...armResource,
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    sku: z.object({ name: z.string().optional() }).strict().optional(),
    properties: z
      .object({
        peeringServiceLocation: z.string().optional(),
        peeringServiceProvider: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
const prefixBody = z
  .object({
    ...armResource,
    properties: z
      .object({
        peeringServicePrefixKey: z.string().optional(),
        prefix: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
const bgpSession = z
  .object({
    maxPrefixesAdvertisedV4: z.number().int().optional(),
    maxPrefixesAdvertisedV6: z.number().int().optional(),
    md5AuthenticationKey: z.string().optional(),
    peerSessionIPv4Address: z.string().optional(),
    peerSessionIPv6Address: z.string().optional(),
    sessionPrefixV4: z.string().optional(),
    sessionPrefixV6: z.string().optional(),
  })
  .strict();
const directConnection = z
  .object({
    bandwidthInMbps: z.number().int().optional(),
    bgpSession: bgpSession.optional(),
    connectionIdentifier: z.string().optional(),
    peeringDBFacilityId: z.number().int().optional(),
    sessionAddressProvider: z.enum(["Microsoft", "Peer"]).optional(),
    useForPeeringService: z.boolean().optional(),
  })
  .strict();
const exchangeConnection = z
  .object({
    bgpSession: bgpSession.optional(),
    connectionIdentifier: z.string().optional(),
    peeringDBFacilityId: z.number().int().optional(),
  })
  .strict();
const peeringBody = z
  .object({
    ...armResource,
    sku: z
      .object({
        name: z.string().optional(),
        family: z.enum(["Direct", "Exchange"]).optional(),
        size: z.enum(["Free", "Metered", "Unlimited"]).optional(),
        tier: z.enum(["Basic", "Premium"]).optional(),
      })
      .strict()
      .optional(),
    kind: z.enum(["Direct", "Exchange"]).optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        direct: z
          .object({
            connections: z.array(directConnection).optional(),
            directPeeringType: z.enum(["Edge", "Transit", "Cdn", "Internal", "Ix", "IxRs"]).optional(),
            peerAsn: z.object({ id: z.string().optional() }).strict().optional(),
            useForPeeringService: z.boolean().optional(),
          })
          .strict()
          .optional(),
        exchange: z
          .object({
            connections: z.array(exchangeConnection).optional(),
            peerAsn: z.object({ id: z.string().optional() }).strict().optional(),
          })
          .strict()
          .optional(),
        peeringLocation: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
const registeredAsnBody = z
  .object({
    ...armResource,
    properties: z.object({ asn: z.number().int().optional() }).strict().optional(),
  })
  .strict();
const registeredPrefixBody = z
  .object({
    ...armResource,
    properties: z.object({ prefix: z.string().optional() }).strict().optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

const emptySchema = z.object({}).strict();
const subscriptionSchema = z.object({ subscriptionId }).strict();
const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const peeringKeySchema = z.object({ subscriptionId, resourceGroupName, peeringName }).strict();
const peeringServiceKeySchema = z.object({ subscriptionId, resourceGroupName, peeringServiceName }).strict();
const prefixKeySchema = peeringServiceKeySchema.extend({ prefixName }).strict();
const registeredAsnKeySchema = peeringKeySchema.extend({ registeredAsnName }).strict();
const registeredPrefixKeySchema = peeringKeySchema.extend({ registeredPrefixName }).strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available API operations for peering resources.",
      method: "GET",
      path: "/providers/Microsoft.Peering/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input): Promise<McpToolResult> =>
        run(emptySchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "check_service_provider_availability",
      description:
        "Checks if the peering service provider is present within 1000 miles of the customer's location.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/CheckServiceProviderAvailability",
      operationId: "CheckServiceProviderAvailability",
      inputSchema: z
        .object({
          subscriptionId,
          body: z
            .object({
              peeringServiceLocation: z.string().optional(),
              peeringServiceProvider: z.string().optional(),
            })
            .strict(),
        })
        .strict(),
      handler: (input): Promise<McpToolResult> =>
        run(
          z
            .object({
              subscriptionId,
              body: z
                .object({
                  peeringServiceLocation: z.string().optional(),
                  peeringServiceProvider: z.string().optional(),
                })
                .strict(),
            })
            .strict(),
          input,
          async (parsed): Promise<ServiceProviderAvailability> =>
            client.checkServiceProviderAvailability(
              parsed.body as CheckServiceProviderAvailabilityInput,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "legacy_peerings_list",
      description: "Lists all of the legacy peerings under the subscription matching the given kind and location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings",
      operationId: "LegacyPeerings_List",
      inputSchema: z
        .object({
          subscriptionId,
          peeringLocation: z.string().min(1).describe("The location of the peering"),
          kind: z.enum(["Direct", "Exchange"]).describe("The kind of the peering"),
          asn: z.number().int().optional().describe("The ASN number associated with a legacy peering"),
        })
        .strict(),
      handler: (input): Promise<McpToolResult> =>
        run(
          z
            .object({
              subscriptionId,
              peeringLocation: z.string().min(1),
              kind: z.enum(["Direct", "Exchange"]),
              asn: z.number().int().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<PeeringListResult> =>
            client.listLegacyPeerings({
              peeringLocation: parsed.peeringLocation,
              kind: parsed.kind,
              asn: parsed.asn,
              subscriptionId: parsed.subscriptionId,
            })
        ),
    },
    {
      name: "peer_asns_list_by_subscription",
      description: "Lists all of the peer ASNs under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns",
      operationId: "PeerAsns_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input): Promise<McpToolResult> =>
        run(subscriptionSchema, input, async (parsed): Promise<PeerAsnListResult> =>
          client.listPeerAsns(parsed.subscriptionId)
        ),
    },
    {
      name: "peer_asns_delete",
      description: "Deletes an existing peer ASN with the specified name under the given subscription.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "PeerAsns_Delete",
      inputSchema: z.object({ subscriptionId, peerAsnName }).strict(),
      handler: (input): Promise<McpToolResult> =>
        run(z.object({ subscriptionId, peerAsnName }).strict(), input, async (parsed): Promise<void> => {
          await client.deletePeerAsn(parsed.peerAsnName, parsed.subscriptionId);
        }),
    },
    {
      name: "peer_asns_get",
      description: "Gets the peer ASN with the specified name under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "PeerAsns_Get",
      inputSchema: z.object({ subscriptionId, peerAsnName }).strict(),
      handler: (input): Promise<McpToolResult> =>
        run(z.object({ subscriptionId, peerAsnName }).strict(), input, async (parsed): Promise<PeerAsn> =>
          client.getPeerAsn(parsed.peerAsnName, parsed.subscriptionId)
        ),
    },
    {
      name: "peer_asns_create_or_update",
      description:
        "Creates a new peer ASN or updates an existing peer ASN with the specified name under the subscription.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "PeerAsns_CreateOrUpdate",
      inputSchema: z.object({ subscriptionId, peerAsnName, body: peerAsnBody }).strict(),
      handler: (input): Promise<McpToolResult> =>
        run(
          z.object({ subscriptionId, peerAsnName, body: peerAsnBody }).strict(),
          input,
          async (parsed): Promise<PeerAsn> =>
            client.createOrUpdatePeerAsn(parsed.peerAsnName, parsed.body as PeerAsn, parsed.subscriptionId)
        ),
    },
    {
      name: "peering_locations_list",
      description: "Lists all of the available peering locations for the specified kind of peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations",
      operationId: "PeeringLocations_List",
      inputSchema: z
        .object({
          subscriptionId,
          kind: z.enum(["Direct", "Exchange"]).describe("The kind of the peering"),
          directPeeringType: z.enum(["Edge", "Transit", "Cdn", "Internal", "Ix", "IxRs"]).optional(),
        })
        .strict(),
      handler: (input): Promise<McpToolResult> =>
        run(
          z
            .object({
              subscriptionId,
              kind: z.enum(["Direct", "Exchange"]),
              directPeeringType: z.enum(["Edge", "Transit", "Cdn", "Internal", "Ix", "IxRs"]).optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<PeeringLocationListResult> =>
            client.listPeeringLocations({
              kind: parsed.kind,
              directPeeringType: parsed.directPeeringType,
              subscriptionId: parsed.subscriptionId,
            })
        ),
    },
    {
      name: "peering_service_countries_list",
      description: "Lists all of the available countries for peering service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceCountries",
      operationId: "PeeringServiceCountries_List",
      inputSchema: subscriptionSchema,
      handler: (input): Promise<McpToolResult> =>
        run(subscriptionSchema, input, async (parsed): Promise<PeeringServiceCountryListResult> =>
          client.listPeeringServiceCountries(parsed.subscriptionId)
        ),
    },
    {
      name: "peering_service_locations_list",
      description: "Lists all of the available locations for peering service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceLocations",
      operationId: "PeeringServiceLocations_List",
      inputSchema: z
        .object({ subscriptionId, country: z.string().optional().describe("The country of interest") })
        .strict(),
      handler: (input): Promise<McpToolResult> =>
        run(
          z.object({ subscriptionId, country: z.string().optional() }).strict(),
          input,
          async (parsed): Promise<PeeringServiceLocationListResult> =>
            client.listPeeringServiceLocations({ country: parsed.country, subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "peering_service_providers_list",
      description: "Lists all of the available peering service providers.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceProviders",
      operationId: "PeeringServiceProviders_List",
      inputSchema: subscriptionSchema,
      handler: (input): Promise<McpToolResult> =>
        run(subscriptionSchema, input, async (parsed): Promise<PeeringServiceProviderListResult> =>
          client.listPeeringServiceProviders(parsed.subscriptionId)
        ),
    },
    {
      name: "peering_services_list_by_subscription",
      description: "Lists all of the peering services under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServices",
      operationId: "PeeringServices_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input): Promise<McpToolResult> =>
        run(subscriptionSchema, input, async (parsed): Promise<PeeringServiceListResult> =>
          client.listPeeringServices(parsed.subscriptionId)
        ),
    },
    {
      name: "peerings_list_by_subscription",
      description: "Lists all of the peerings under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings",
      operationId: "Peerings_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input): Promise<McpToolResult> =>
        run(subscriptionSchema, input, async (parsed): Promise<PeeringListResult> =>
          client.listPeeringsBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "peering_services_list_by_resource_group",
      description: "Lists all of the peering services under the given subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices",
      operationId: "PeeringServices_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input): Promise<McpToolResult> =>
        run(resourceGroupSchema, input, async (parsed): Promise<PeeringServiceListResult> =>
          client.listPeeringServicesByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "peering_services_delete",
      description: "Deletes an existing peering service with the specified name under the given resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      operationId: "PeeringServices_Delete",
      inputSchema: peeringServiceKeySchema,
      handler: (input): Promise<McpToolResult> =>
        run(peeringServiceKeySchema, input, async (parsed): Promise<void> => {
          await client.deletePeeringService(
            parsed.resourceGroupName,
            parsed.peeringServiceName,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "peering_services_get",
      description: "Gets an existing peering service with the specified name under the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      operationId: "PeeringServices_Get",
      inputSchema: peeringServiceKeySchema,
      handler: (input): Promise<McpToolResult> =>
        run(peeringServiceKeySchema, input, async (parsed): Promise<PeeringService> =>
          client.getPeeringService(parsed.resourceGroupName, parsed.peeringServiceName, parsed.subscriptionId)
        ),
    },
    {
      name: "peering_services_update",
      description: "Updates tags for a peering service with the specified name under the given resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      operationId: "PeeringServices_Update",
      inputSchema: peeringServiceKeySchema.extend({ body: resourceTags }).strict(),
      handler: (input): Promise<McpToolResult> =>
        run(
          peeringServiceKeySchema.extend({ body: resourceTags }).strict(),
          input,
          async (parsed): Promise<PeeringService> =>
            client.updatePeeringService(
              parsed.resourceGroupName,
              parsed.peeringServiceName,
              parsed.body as ResourceTags,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "peering_services_create_or_update",
      description: "Creates a new peering service or updates an existing one under the given resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      operationId: "PeeringServices_CreateOrUpdate",
      inputSchema: peeringServiceKeySchema.extend({ body: peeringServiceBody }).strict(),
      handler: (input): Promise<McpToolResult> =>
        run(
          peeringServiceKeySchema.extend({ body: peeringServiceBody }).strict(),
          input,
          async (parsed): Promise<PeeringService> =>
            client.createOrUpdatePeeringService(
              parsed.resourceGroupName,
              parsed.peeringServiceName,
              parsed.body as PeeringService,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "prefixes_list_by_peering_service",
      description: "Lists all prefixes under the given subscription, resource group and peering service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes",
      operationId: "Prefixes_ListByPeeringService",
      inputSchema: peeringServiceKeySchema.extend({ expand }).strict(),
      handler: (input): Promise<McpToolResult> =>
        run(
          peeringServiceKeySchema.extend({ expand }).strict(),
          input,
          async (parsed): Promise<PeeringServicePrefixListResult> =>
            client.listPrefixesByPeeringService(
              parsed.resourceGroupName,
              parsed.peeringServiceName,
              { expand: parsed.expand, subscriptionId: parsed.subscriptionId }
            )
        ),
    },
    {
      name: "prefixes_delete",
      description: "Deletes an existing prefix under the given subscription, resource group and peering service.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
      operationId: "Prefixes_Delete",
      inputSchema: prefixKeySchema,
      handler: (input): Promise<McpToolResult> =>
        run(prefixKeySchema, input, async (parsed): Promise<void> => {
          await client.deletePrefix(
            parsed.resourceGroupName,
            parsed.peeringServiceName,
            parsed.prefixName,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "prefixes_get",
      description: "Gets an existing prefix under the given subscription, resource group and peering service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
      operationId: "Prefixes_Get",
      inputSchema: prefixKeySchema.extend({ expand }).strict(),
      handler: (input): Promise<McpToolResult> =>
        run(
          prefixKeySchema.extend({ expand }).strict(),
          input,
          async (parsed): Promise<PeeringServicePrefix> =>
            client.getPrefix(
              parsed.resourceGroupName,
              parsed.peeringServiceName,
              parsed.prefixName,
              { expand: parsed.expand, subscriptionId: parsed.subscriptionId }
            )
        ),
    },
    {
      name: "prefixes_create_or_update",
      description: "Creates a new prefix under the given subscription, resource group and peering service.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
      operationId: "Prefixes_CreateOrUpdate",
      inputSchema: prefixKeySchema.extend({ body: prefixBody }).strict(),
      handler: (input): Promise<McpToolResult> =>
        run(
          prefixKeySchema.extend({ body: prefixBody }).strict(),
          input,
          async (parsed): Promise<PeeringServicePrefix> =>
            client.createOrUpdatePrefix(
              parsed.resourceGroupName,
              parsed.peeringServiceName,
              parsed.prefixName,
              parsed.body as PeeringServicePrefix,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "peerings_list_by_resource_group",
      description: "Lists all of the peerings under the given subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings",
      operationId: "Peerings_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input): Promise<McpToolResult> =>
        run(resourceGroupSchema, input, async (parsed): Promise<PeeringListResult> =>
          client.listPeeringsByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "peerings_delete",
      description: "Deletes an existing peering with the specified name under the given resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_Delete",
      inputSchema: peeringKeySchema,
      handler: (input): Promise<McpToolResult> =>
        run(peeringKeySchema, input, async (parsed): Promise<void> => {
          await client.deletePeering(parsed.resourceGroupName, parsed.peeringName, parsed.subscriptionId);
        }),
    },
    {
      name: "peerings_get",
      description: "Gets an existing peering with the specified name under the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_Get",
      inputSchema: peeringKeySchema,
      handler: (input): Promise<McpToolResult> =>
        run(peeringKeySchema, input, async (parsed): Promise<Peering> =>
          client.getPeering(parsed.resourceGroupName, parsed.peeringName, parsed.subscriptionId)
        ),
    },
    {
      name: "peerings_update",
      description: "Updates tags for a peering with the specified name under the given resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_Update",
      inputSchema: peeringKeySchema.extend({ body: resourceTags }).strict(),
      handler: (input): Promise<McpToolResult> =>
        run(
          peeringKeySchema.extend({ body: resourceTags }).strict(),
          input,
          async (parsed): Promise<Peering> =>
            client.updatePeering(
              parsed.resourceGroupName,
              parsed.peeringName,
              parsed.body as ResourceTags,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "peerings_create_or_update",
      description: "Creates a new peering or updates an existing one under the given resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_CreateOrUpdate",
      inputSchema: peeringKeySchema.extend({ body: peeringBody }).strict(),
      handler: (input): Promise<McpToolResult> =>
        run(
          peeringKeySchema.extend({ body: peeringBody }).strict(),
          input,
          async (parsed): Promise<Peering> =>
            client.createOrUpdatePeering(
              parsed.resourceGroupName,
              parsed.peeringName,
              parsed.body as Peering,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "registered_asns_list_by_peering",
      description: "Lists all registered ASNs under the given subscription, resource group and peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns",
      operationId: "RegisteredAsns_ListByPeering",
      inputSchema: peeringKeySchema,
      handler: (input): Promise<McpToolResult> =>
        run(peeringKeySchema, input, async (parsed): Promise<PeeringRegisteredAsnListResult> =>
          client.listRegisteredAsnsByPeering(parsed.resourceGroupName, parsed.peeringName, parsed.subscriptionId)
        ),
    },
    {
      name: "registered_asns_delete",
      description: "Deletes an existing registered ASN under the given subscription, resource group and peering.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns/{registeredAsnName}",
      operationId: "RegisteredAsns_Delete",
      inputSchema: registeredAsnKeySchema,
      handler: (input): Promise<McpToolResult> =>
        run(registeredAsnKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteRegisteredAsn(
            parsed.resourceGroupName,
            parsed.peeringName,
            parsed.registeredAsnName,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "registered_asns_get",
      description: "Gets an existing registered ASN under the given subscription, resource group and peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns/{registeredAsnName}",
      operationId: "RegisteredAsns_Get",
      inputSchema: registeredAsnKeySchema,
      handler: (input): Promise<McpToolResult> =>
        run(registeredAsnKeySchema, input, async (parsed): Promise<PeeringRegisteredAsn> =>
          client.getRegisteredAsn(
            parsed.resourceGroupName,
            parsed.peeringName,
            parsed.registeredAsnName,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "registered_asns_create_or_update",
      description: "Creates a new registered ASN under the given subscription, resource group and peering.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns/{registeredAsnName}",
      operationId: "RegisteredAsns_CreateOrUpdate",
      inputSchema: registeredAsnKeySchema.extend({ body: registeredAsnBody }).strict(),
      handler: (input): Promise<McpToolResult> =>
        run(
          registeredAsnKeySchema.extend({ body: registeredAsnBody }).strict(),
          input,
          async (parsed): Promise<PeeringRegisteredAsn> =>
            client.createOrUpdateRegisteredAsn(
              parsed.resourceGroupName,
              parsed.peeringName,
              parsed.registeredAsnName,
              parsed.body as PeeringRegisteredAsn,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "registered_prefixes_list_by_peering",
      description: "Lists all registered prefixes under the given subscription, resource group and peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes",
      operationId: "RegisteredPrefixes_ListByPeering",
      inputSchema: peeringKeySchema,
      handler: (input): Promise<McpToolResult> =>
        run(peeringKeySchema, input, async (parsed): Promise<PeeringRegisteredPrefixListResult> =>
          client.listRegisteredPrefixesByPeering(
            parsed.resourceGroupName,
            parsed.peeringName,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "registered_prefixes_delete",
      description: "Deletes an existing registered prefix under the given subscription, resource group and peering.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes/{registeredPrefixName}",
      operationId: "RegisteredPrefixes_Delete",
      inputSchema: registeredPrefixKeySchema,
      handler: (input): Promise<McpToolResult> =>
        run(registeredPrefixKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteRegisteredPrefix(
            parsed.resourceGroupName,
            parsed.peeringName,
            parsed.registeredPrefixName,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "registered_prefixes_get",
      description: "Gets an existing registered prefix under the given subscription, resource group and peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes/{registeredPrefixName}",
      operationId: "RegisteredPrefixes_Get",
      inputSchema: registeredPrefixKeySchema,
      handler: (input): Promise<McpToolResult> =>
        run(registeredPrefixKeySchema, input, async (parsed): Promise<PeeringRegisteredPrefix> =>
          client.getRegisteredPrefix(
            parsed.resourceGroupName,
            parsed.peeringName,
            parsed.registeredPrefixName,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "registered_prefixes_create_or_update",
      description: "Creates a new registered prefix under the given subscription, resource group and peering.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes/{registeredPrefixName}",
      operationId: "RegisteredPrefixes_CreateOrUpdate",
      inputSchema: registeredPrefixKeySchema.extend({ body: registeredPrefixBody }).strict(),
      handler: (input): Promise<McpToolResult> =>
        run(
          registeredPrefixKeySchema.extend({ body: registeredPrefixBody }).strict(),
          input,
          async (parsed): Promise<PeeringRegisteredPrefix> =>
            client.createOrUpdateRegisteredPrefix(
              parsed.resourceGroupName,
              parsed.peeringName,
              parsed.registeredPrefixName,
              parsed.body as PeeringRegisteredPrefix,
              parsed.subscriptionId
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
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
