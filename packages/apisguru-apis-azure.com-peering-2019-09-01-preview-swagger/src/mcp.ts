import { z } from "zod";
import {
  ApiError,
  PeeringClient,
  type OperationListResult,
  type Peering,
  type PeeringListResult,
  type PeeringLocationListResult,
  type PeeringService,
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
import {
  MAX_PATH_PARAM_LENGTH,
  assertBoundedInput,
  assertSafePathParam,
  isUnsafeKey,
} from "./security";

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

const SERVER_NAME = "apisguru-apis-azure.com-peering-2019-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_TEXT_FIELD = 1_024;
const MAX_COLLECTION_ITEMS = 256;
const MAX_ERROR_TEXT = 512;

/**
 * Path segment schema: bounded length, no separators or control characters and
 * no traversal segment after repeated percent-decoding (`../`, `%2e%2e`,
 * `%252e%252e`, encoded slashes).
 */
function pathParamSchema(label: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_PATH_PARAM_LENGTH)
    .refine(
      (value: string): boolean => {
        try {
          assertSafePathParam(label, value);
          return true;
        } catch {
          return false;
        }
      },
      { message: `${label} must not contain path separators, control characters or traversal segments` }
    )
    .describe(label);
}

const subscriptionIdSchema = pathParamSchema("The Azure subscription ID.");
const resourceGroupNameSchema = pathParamSchema("The name of the resource group.");
const peeringServiceNameSchema = pathParamSchema("The name of the peering service.");
const peeringNameSchema = pathParamSchema("The name of the peering.");
const prefixNameSchema = pathParamSchema("The name of the prefix.");
const peerAsnNameSchema = pathParamSchema("The peer ASN name.");
const expandSchema = z
  .string()
  .max(256)
  .regex(/^[A-Za-z0-9_,.$\-]+$/, "The expand expression must be a comma separated list of property names")
  .optional()
  .describe("The properties to be expanded.");
const peeringKindSchema = z.enum(["Direct", "Exchange"]).describe("The kind of the peering.");
const directPeeringTypeSchema = z
  .enum(["Edge", "Transit", "Cdn", "Internal"])
  .optional()
  .describe("The type of direct peering.");
const tagsSchema = z
  .record(z.string().max(MAX_TEXT_FIELD))
  .refine((tags: Record<string, string>): boolean => Object.keys(tags).every((key) => !isUnsafeKey(key)), {
    message: "Prototype pollution key rejected in tags",
  })
  .optional()
  .describe("The resource tags.");
const provisioningStateSchema = z
  .enum(["Succeeded", "Updating", "Deleting", "Failed"])
  .optional()
  .describe("The provisioning state of the resource.");

const resourceShape = {
  id: z.string().max(MAX_TEXT_FIELD).optional().describe("The ID of the resource."),
  name: z.string().max(MAX_TEXT_FIELD).optional().describe("The name of the resource."),
  type: z.string().max(MAX_TEXT_FIELD).optional().describe("The type of the resource."),
};

const resourceTagsSchema: z.ZodType<ResourceTags> = z.object({ tags: tagsSchema }).strict();

const bgpSessionSchema = z
  .object({
    maxPrefixesAdvertisedV4: z.number().int().optional().describe("The maximum number of IPv4 prefixes advertised."),
    maxPrefixesAdvertisedV6: z.number().int().optional().describe("The maximum number of IPv6 prefixes advertised."),
    md5AuthenticationKey: z
      .string()
      .max(MAX_TEXT_FIELD)
      .optional()
      .describe("The MD5 authentication key of the session."),
    microsoftSessionIPv4Address: z.string().max(64).optional().describe("The IPv4 session address on Microsoft's end."),
    microsoftSessionIPv6Address: z.string().max(64).optional().describe("The IPv6 session address on Microsoft's end."),
    peerSessionIPv4Address: z.string().max(64).optional().describe("The IPv4 session address on peer's end."),
    peerSessionIPv6Address: z.string().max(64).optional().describe("The IPv6 session address on peer's end."),
    sessionPrefixV4: z.string().max(64).optional().describe("The IPv4 prefix that contains both ends' IPv4 addresses."),
    sessionPrefixV6: z.string().max(64).optional().describe("The IPv6 prefix that contains both ends' IPv6 addresses."),
    sessionStateV4: z.string().max(64).optional().describe("The state of the IPv4 session."),
    sessionStateV6: z.string().max(64).optional().describe("The state of the IPv6 session."),
  })
  .strict();

const subResourceSchema = z
  .object({ id: z.string().max(MAX_TEXT_FIELD).optional().describe("The identifier of the referenced resource.") })
  .strict();

const directConnectionSchema = z
  .object({
    bandwidthInMbps: z.number().int().optional().describe("The bandwidth of the connection."),
    bgpSession: bgpSessionSchema.optional(),
    connectionIdentifier: z
      .string()
      .max(MAX_TEXT_FIELD)
      .optional()
      .describe("The unique identifier (GUID) for the connection."),
    connectionState: z.string().max(64).optional().describe("The state of the connection."),
    errorMessage: z
      .string()
      .max(MAX_TEXT_FIELD)
      .optional()
      .describe("The error message related to the connection state, if any."),
    peeringDBFacilityId: z.number().int().optional().describe("The PeeringDB.com ID of the facility."),
    provisionedBandwidthInMbps: z.number().int().optional().describe("The bandwidth that is actually provisioned."),
    sessionAddressProvider: z
      .enum(["Microsoft", "Peer"])
      .optional()
      .describe("Whether Microsoft provides session ip addresses."),
    useForPeeringService: z.boolean().optional().describe("Whether the connection is used for peering service."),
  })
  .strict();

const exchangeConnectionSchema = z
  .object({
    bgpSession: bgpSessionSchema.optional(),
    connectionIdentifier: z
      .string()
      .max(MAX_TEXT_FIELD)
      .optional()
      .describe("The unique identifier (GUID) for the connection."),
    connectionState: z.string().max(64).optional().describe("The state of the connection."),
    errorMessage: z
      .string()
      .max(MAX_TEXT_FIELD)
      .optional()
      .describe("The error message related to the connection state, if any."),
    peeringDBFacilityId: z.number().int().optional().describe("The PeeringDB.com ID of the facility."),
  })
  .strict();

const peeringSkuSchema = z
  .object({
    family: z.enum(["Direct", "Exchange"]).optional().describe("The family of the peering SKU."),
    name: z
      .enum([
        "Basic_Exchange_Free",
        "Basic_Direct_Free",
        "Premium_Exchange_Metered",
        "Premium_Direct_Free",
        "Premium_Direct_Metered",
        "Premium_Direct_Unlimited",
      ])
      .optional()
      .describe("The name of the peering SKU."),
    size: z.enum(["Free", "Metered", "Unlimited"]).optional().describe("The size of the peering SKU."),
    tier: z.enum(["Basic", "Premium"]).optional().describe("The tier of the peering SKU."),
  })
  .strict();

const peeringPropertiesSchema = z
  .object({
    direct: z
      .object({
        connections: z
          .array(directConnectionSchema)
          .max(MAX_COLLECTION_ITEMS)
          .optional()
          .describe("The set of direct connections."),
        directPeeringType: directPeeringTypeSchema,
        peerAsn: subResourceSchema.optional(),
        useForPeeringService: z.boolean().optional().describe("Whether the peering is used for peering service."),
      })
      .strict()
      .optional(),
    exchange: z
      .object({
        connections: z
          .array(exchangeConnectionSchema)
          .max(MAX_COLLECTION_ITEMS)
          .optional()
          .describe("The set of exchange connections."),
        peerAsn: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
    peeringLocation: z.string().max(MAX_TEXT_FIELD).optional().describe("The location of the peering."),
    provisioningState: provisioningStateSchema,
  })
  .strict();

const peeringSchema: z.ZodType<Peering> = z
  .object({
    ...resourceShape,
    kind: peeringKindSchema.optional(),
    location: z.string().max(MAX_TEXT_FIELD).optional().describe("The location of the resource."),
    properties: peeringPropertiesSchema.optional(),
    sku: peeringSkuSchema.optional(),
    tags: tagsSchema,
  })
  .strict();

const peeringServicePropertiesSchema = z
  .object({
    peeringServiceLocation: z
      .string()
      .max(MAX_TEXT_FIELD)
      .optional()
      .describe("The PeeringServiceLocation of the Customer."),
    peeringServiceProvider: z.string().max(MAX_TEXT_FIELD).optional().describe("The MAPS Provider Name."),
    provisioningState: provisioningStateSchema,
  })
  .strict();

const peeringServiceSchema: z.ZodType<PeeringService> = z
  .object({
    ...resourceShape,
    location: z.string().max(MAX_TEXT_FIELD).optional().describe("The location of the resource."),
    properties: peeringServicePropertiesSchema.optional(),
    tags: tagsSchema,
  })
  .strict();

const peeringServicePrefixPropertiesSchema = z
  .object({
    errorMessage: z.string().max(MAX_TEXT_FIELD).optional().describe("The error message for validation state."),
    events: z
      .array(
        z
          .object({
            eventDescription: z.string().max(MAX_TEXT_FIELD).optional().describe("The description of the event."),
            eventLevel: z.string().max(64).optional().describe("The level of the event."),
            eventSummary: z.string().max(MAX_TEXT_FIELD).optional().describe("The summary of the event."),
            eventTimestamp: z.string().max(64).optional().describe("The timestamp of the event."),
            eventType: z.string().max(64).optional().describe("The type of the event."),
          })
          .strict()
      )
      .max(MAX_COLLECTION_ITEMS)
      .optional()
      .describe("The list of events for peering service prefix."),
    learnedType: z.enum(["None", "ViaServiceProvider", "ViaSession"]).optional().describe("The prefix learned type."),
    prefix: z.string().max(MAX_TEXT_FIELD).optional().describe("The prefix from which your traffic originates."),
    prefixValidationState: z
      .enum(["None", "Invalid", "Verified", "Failed", "Pending", "Warning", "Unknown"])
      .optional()
      .describe("The prefix validation state."),
    provisioningState: provisioningStateSchema,
  })
  .strict();

const peeringServicePrefixSchema: z.ZodType<PeeringServicePrefix> = z
  .object({
    ...resourceShape,
    properties: peeringServicePrefixPropertiesSchema.optional(),
  })
  .strict();

const peerAsnPropertiesSchema = z
  .object({
    errorMessage: z.string().max(MAX_TEXT_FIELD).optional().describe("The error message for the validation state."),
    peerAsn: z.number().int().optional().describe("The Autonomous System Number (ASN) of the peer."),
    peerContactInfo: z
      .object({
        emails: z.array(z.string().max(MAX_TEXT_FIELD)).max(MAX_COLLECTION_ITEMS).optional().describe("The list of email addresses."),
        phone: z.array(z.string().max(MAX_TEXT_FIELD)).max(MAX_COLLECTION_ITEMS).optional().describe("The list of contact numbers."),
      })
      .strict()
      .optional(),
    peerName: z.string().max(MAX_TEXT_FIELD).optional().describe("The name of the peer."),
    validationState: z
      .enum(["None", "Pending", "Approved", "Failed"])
      .optional()
      .describe("The validation state of the ASN associated with the peer."),
  })
  .strict();

const peerAsnSchema: z.ZodType<PeerAsn> = z
  .object({
    ...resourceShape,
    properties: peerAsnPropertiesSchema.optional(),
  })
  .strict();

const checkAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    body: z
      .object({
        peeringServiceLocation: z
          .string()
          .max(MAX_TEXT_FIELD)
          .optional()
          .describe("Gets or sets the PeeringServiceLocation."),
        peeringServiceProvider: z
          .string()
          .max(MAX_TEXT_FIELD)
          .optional()
          .describe("Gets or sets the PeeringServiceProvider."),
      })
      .strict()
      .describe("The CheckServiceProviderAvailabilityInput indicating customer location and service provider."),
  })
  .strict();

const operationsListSchema = z.object({}).strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const legacyPeeringsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    peeringLocation: z.string().min(1).max(MAX_TEXT_FIELD).describe("The location of the peering."),
    kind: peeringKindSchema,
  })
  .strict();

const peerAsnKeySchema = z
  .object({ subscriptionId: subscriptionIdSchema, peerAsnName: peerAsnNameSchema })
  .strict();

const createPeerAsnSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    peerAsnName: peerAsnNameSchema,
    body: peerAsnSchema.describe("The peer ASN."),
  })
  .strict();

const peeringLocationsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    kind: peeringKindSchema,
    directPeeringType: directPeeringTypeSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const peeringServiceKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    peeringServiceName: peeringServiceNameSchema,
  })
  .strict();

const updatePeeringServiceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    peeringServiceName: peeringServiceNameSchema,
    body: resourceTagsSchema.describe("The resource tags."),
  })
  .strict();

const createPeeringServiceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    peeringServiceName: peeringServiceNameSchema,
    body: peeringServiceSchema.describe("The properties needed to create or update a peering service."),
  })
  .strict();

const prefixesListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    peeringServiceName: peeringServiceNameSchema,
    expand: expandSchema,
  })
  .strict();

const prefixKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    peeringServiceName: peeringServiceNameSchema,
    prefixName: prefixNameSchema,
  })
  .strict();

const getPrefixSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    peeringServiceName: peeringServiceNameSchema,
    prefixName: prefixNameSchema,
    expand: expandSchema,
  })
  .strict();

const createPrefixSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    peeringServiceName: peeringServiceNameSchema,
    prefixName: prefixNameSchema,
    body: peeringServicePrefixSchema.describe("The properties needed to create a prefix."),
  })
  .strict();

const peeringKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    peeringName: peeringNameSchema,
  })
  .strict();

const updatePeeringSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    peeringName: peeringNameSchema,
    body: resourceTagsSchema.describe("The resource tags."),
  })
  .strict();

const createPeeringSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    peeringName: peeringNameSchema,
    body: peeringSchema.describe("The properties needed to create or update a peering."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function sanitizeErrorMessage(message: string): string {
  const withoutSecrets = message
    .replace(/Bearer\s+[^\s"']+/gi, "Bearer [REDACTED]")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim();
  return withoutSecrets.length > MAX_ERROR_TEXT ? `${withoutSecrets.slice(0, MAX_ERROR_TEXT)}[truncated]` : withoutSecrets;
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = sanitizeErrorMessage(raw);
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
  try {
    assertBoundedInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PeeringClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available API operations for peering resources.",
      method: "GET",
      path: "/providers/Microsoft.Peering/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "check_service_provider_availability",
      description: "Checks if the peering service provider is present within 1000 miles of customer's location.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/CheckServiceProviderAvailability",
      operationId: "CheckServiceProviderAvailability",
      inputSchema: checkAvailabilitySchema,
      handler: (input) =>
        run(checkAvailabilitySchema, input, async (parsed): Promise<ServiceProviderAvailability> =>
          client.checkServiceProviderAvailability(parsed.subscriptionId, parsed.body)
        ),
    },
    {
      name: "legacy_peerings_list",
      description: "Lists all of the legacy peerings under the given subscription matching kind and location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings",
      operationId: "LegacyPeerings_List",
      inputSchema: legacyPeeringsSchema,
      handler: (input) =>
        run(legacyPeeringsSchema, input, async (parsed): Promise<PeeringListResult> =>
          client.listLegacyPeerings(parsed.subscriptionId, {
            peeringLocation: parsed.peeringLocation,
            kind: parsed.kind,
          })
        ),
    },
    {
      name: "peer_asns_list_by_subscription",
      description: "Lists all of the peer ASNs under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns",
      operationId: "PeerAsns_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<PeerAsnListResult> =>
          client.listPeerAsnsBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "peer_asns_delete",
      description: "Deletes an existing peer ASN with the specified name under the given subscription.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "PeerAsns_Delete",
      inputSchema: peerAsnKeySchema,
      handler: (input) =>
        run(peerAsnKeySchema, input, async (parsed): Promise<null> => {
          await client.deletePeerAsn(parsed.subscriptionId, parsed.peerAsnName);
          return null;
        }),
    },
    {
      name: "peer_asns_get",
      description: "Gets the peer ASN with the specified name under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "PeerAsns_Get",
      inputSchema: peerAsnKeySchema,
      handler: (input) =>
        run(peerAsnKeySchema, input, async (parsed): Promise<PeerAsn> =>
          client.getPeerAsn(parsed.subscriptionId, parsed.peerAsnName)
        ),
    },
    {
      name: "peer_asns_create_or_update",
      description:
        "Creates a new peer ASN or updates an existing peer ASN with the specified name under the given subscription.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "PeerAsns_CreateOrUpdate",
      inputSchema: createPeerAsnSchema,
      handler: (input) =>
        run(createPeerAsnSchema, input, async (parsed): Promise<PeerAsn> =>
          client.createOrUpdatePeerAsn(parsed.subscriptionId, parsed.peerAsnName, parsed.body)
        ),
    },
    {
      name: "peering_locations_list",
      description: "Lists all of the available peering locations for the specified kind of peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations",
      operationId: "PeeringLocations_List",
      inputSchema: peeringLocationsSchema,
      handler: (input) =>
        run(peeringLocationsSchema, input, async (parsed): Promise<PeeringLocationListResult> =>
          client.listPeeringLocations(parsed.subscriptionId, {
            kind: parsed.kind,
            directPeeringType: parsed.directPeeringType,
          })
        ),
    },
    {
      name: "peering_service_locations_list",
      description: "Lists all of the available locations for peering service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceLocations",
      operationId: "PeeringServiceLocations_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<PeeringServiceLocationListResult> =>
          client.listPeeringServiceLocations(parsed.subscriptionId)
        ),
    },
    {
      name: "peering_service_providers_list",
      description: "Lists all of the available peering service providers for the specified kind of peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceProviders",
      operationId: "PeeringServiceProviders_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<PeeringServiceProviderListResult> =>
          client.listPeeringServiceProviders(parsed.subscriptionId)
        ),
    },
    {
      name: "peering_services_list_by_subscription",
      description: "Lists all of the peering services under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServices",
      operationId: "PeeringServices_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<PeeringServiceListResult> =>
          client.listPeeringServicesBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "peerings_list_by_subscription",
      description: "Lists all of the peerings under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings",
      operationId: "Peerings_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<PeeringListResult> =>
          client.listPeeringsBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "peering_services_list_by_resource_group",
      description: "Lists all of the peering services under the given subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices",
      operationId: "PeeringServices_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<PeeringServiceListResult> =>
          client.listPeeringServicesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "peering_services_delete",
      description:
        "Deletes an existing peering service with the specified name under the given subscription and resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      operationId: "PeeringServices_Delete",
      inputSchema: peeringServiceKeySchema,
      handler: (input) =>
        run(peeringServiceKeySchema, input, async (parsed): Promise<null> => {
          await client.deletePeeringService(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.peeringServiceName
          );
          return null;
        }),
    },
    {
      name: "peering_services_get",
      description:
        "Gets an existing peering service with the specified name under the given subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      operationId: "PeeringServices_Get",
      inputSchema: peeringServiceKeySchema,
      handler: (input) =>
        run(peeringServiceKeySchema, input, async (parsed): Promise<PeeringService> =>
          client.getPeeringService(parsed.subscriptionId, parsed.resourceGroupName, parsed.peeringServiceName)
        ),
    },
    {
      name: "peering_services_update",
      description:
        "Updates tags for a peering service with the specified name under the given subscription and resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      operationId: "PeeringServices_Update",
      inputSchema: updatePeeringServiceSchema,
      handler: (input) =>
        run(updatePeeringServiceSchema, input, async (parsed): Promise<PeeringService> =>
          client.updatePeeringService(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.peeringServiceName,
            parsed.body
          )
        ),
    },
    {
      name: "peering_services_create_or_update",
      description:
        "Creates a new peering service or updates an existing peering with the specified name under the given subscription and resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      operationId: "PeeringServices_CreateOrUpdate",
      inputSchema: createPeeringServiceSchema,
      handler: (input) =>
        run(createPeeringServiceSchema, input, async (parsed): Promise<PeeringService> =>
          client.createOrUpdatePeeringService(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.peeringServiceName,
            parsed.body
          )
        ),
    },
    {
      name: "prefixes_list_by_peering_service",
      description: "Lists all prefixes under the given subscription, resource group and peering service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes",
      operationId: "Prefixes_ListByPeeringService",
      inputSchema: prefixesListSchema,
      handler: (input) =>
        run(prefixesListSchema, input, async (parsed): Promise<PeeringServicePrefixListResult> =>
          client.listPrefixesByPeeringService(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.peeringServiceName,
            { "$expand": parsed.expand }
          )
        ),
    },
    {
      name: "prefixes_delete",
      description:
        "Deletes an existing prefix with the specified name under the given subscription, resource group and peering service.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
      operationId: "Prefixes_Delete",
      inputSchema: prefixKeySchema,
      handler: (input) =>
        run(prefixKeySchema, input, async (parsed): Promise<null> => {
          await client.deletePrefix(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.peeringServiceName,
            parsed.prefixName
          );
          return null;
        }),
    },
    {
      name: "prefixes_get",
      description:
        "Gets an existing prefix with the specified name under the given subscription, resource group and peering service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
      operationId: "Prefixes_Get",
      inputSchema: getPrefixSchema,
      handler: (input) =>
        run(getPrefixSchema, input, async (parsed): Promise<PeeringServicePrefix> =>
          client.getPrefix(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.peeringServiceName,
            parsed.prefixName,
            { "$expand": parsed.expand }
          )
        ),
    },
    {
      name: "prefixes_create_or_update",
      description:
        "Creates a new prefix with the specified name under the given subscription, resource group and peering service.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
      operationId: "Prefixes_CreateOrUpdate",
      inputSchema: createPrefixSchema,
      handler: (input) =>
        run(createPrefixSchema, input, async (parsed): Promise<PeeringServicePrefix> =>
          client.createOrUpdatePrefix(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.peeringServiceName,
            parsed.prefixName,
            parsed.body
          )
        ),
    },
    {
      name: "peerings_list_by_resource_group",
      description: "Lists all of the peerings under the given subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings",
      operationId: "Peerings_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<PeeringListResult> =>
          client.listPeeringsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "peerings_delete",
      description:
        "Deletes an existing peering with the specified name under the given subscription and resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_Delete",
      inputSchema: peeringKeySchema,
      handler: (input) =>
        run(peeringKeySchema, input, async (parsed): Promise<null> => {
          await client.deletePeering(parsed.subscriptionId, parsed.resourceGroupName, parsed.peeringName);
          return null;
        }),
    },
    {
      name: "peerings_get",
      description:
        "Gets an existing peering with the specified name under the given subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_Get",
      inputSchema: peeringKeySchema,
      handler: (input) =>
        run(peeringKeySchema, input, async (parsed): Promise<Peering> =>
          client.getPeering(parsed.subscriptionId, parsed.resourceGroupName, parsed.peeringName)
        ),
    },
    {
      name: "peerings_update",
      description:
        "Updates tags for a peering with the specified name under the given subscription and resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_Update",
      inputSchema: updatePeeringSchema,
      handler: (input) =>
        run(updatePeeringSchema, input, async (parsed): Promise<Peering> =>
          client.updatePeering(parsed.subscriptionId, parsed.resourceGroupName, parsed.peeringName, parsed.body)
        ),
    },
    {
      name: "peerings_create_or_update",
      description:
        "Creates a new peering or updates an existing peering with the specified name under the given subscription and resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_CreateOrUpdate",
      inputSchema: createPeeringSchema,
      handler: (input) =>
        run(createPeeringSchema, input, async (parsed): Promise<Peering> =>
          client.createOrUpdatePeering(parsed.subscriptionId, parsed.resourceGroupName, parsed.peeringName, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PeeringClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${sanitizeErrorMessage(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PeeringClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PeeringClient());
