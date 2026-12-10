import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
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

/** Hard ceilings that keep hostile tool input from exhausting the process. */
const MAX_INPUT_DEPTH = 16;
const MAX_INPUT_NODES = 5000;
const MAX_INPUT_STRING = 4096;
const MAX_INPUT_ARRAY = 512;
const MAX_INPUT_KEYS = 256;
const MAX_ERROR_TEXT = 512;
const MAX_NAME = 128;
const MAX_TEXT = 1024;
const MAX_TAGS = 64;
const MAX_CONNECTIONS = 32;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** A short identifier (resource, peering, prefix, ASN name...). */
const nameText = (description: string): z.ZodString => z.string().min(1).max(MAX_NAME).describe(description);
/** Free-form API text (location, provider, prefix, expand...). */
const freeText = (description: string): z.ZodString => z.string().max(MAX_TEXT).describe(description);

const subscriptionId = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .optional()
  .describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = nameText("The Azure resource group name");
const peeringName = nameText("The name of the peering");
const peeringServiceName = nameText("The name of the peering service");
const prefixName = nameText("The name of the peering service prefix");
const peerAsnName = nameText("The peer ASN name");
const registeredAsnName = nameText("The name of the registered ASN");
const registeredPrefixName = nameText("The name of the registered prefix");
const expand = freeText("The properties to be expanded").optional();

function boundedRecord(valueSchema: z.ZodString, max: number): z.ZodType<Record<string, string>> {
  return z
    .record(valueSchema)
    .refine((record) => Object.keys(record).length <= max, `At most ${max} entries are allowed`)
    .refine((record) => Object.keys(record).every((key) => !FORBIDDEN_KEYS.has(key)), "Illegal record key");
}

const armResource = {
  id: freeText("Resource id").optional(),
  name: freeText("Resource name").optional(),
  type: freeText("Resource type").optional(),
};
const contactDetail = z
  .object({
    email: freeText("The e-mail address of the contact").optional(),
    phone: freeText("The phone number of the contact").optional(),
    role: z.enum(["Noc", "Policy", "Technical", "Service", "Other"]).optional(),
  })
  .strict();
const peerAsnBody = z
  .object({
    ...armResource,
    properties: z
      .object({
        peerAsn: z.number().int().optional(),
        peerContactDetail: z.array(contactDetail).max(MAX_CONNECTIONS).optional(),
        peerName: freeText("The name of the peer").optional(),
        validationState: z.enum(["None", "Pending", "Approved", "Failed"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
const resourceTags = z
  .object({
    tags: boundedRecord(z.string().max(MAX_TEXT), MAX_TAGS)
      .optional()
      .describe("Gets or sets the tags, a dictionary of descriptors arm object"),
  })
  .strict();
const peeringServiceBody = z
  .object({
    ...armResource,
    location: freeText("The location of the peering service").optional(),
    tags: boundedRecord(z.string().max(MAX_TEXT), MAX_TAGS).optional(),
    sku: z.object({ name: freeText("The SKU name").optional() }).strict().optional(),
    properties: z
      .object({
        peeringServiceLocation: freeText("The location of the peering service").optional(),
        peeringServiceProvider: freeText("The name of the peering service provider").optional(),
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
        peeringServicePrefixKey: freeText("The peering service prefix key").optional(),
        prefix: freeText("The prefix").optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
const bgpSession = z
  .object({
    maxPrefixesAdvertisedV4: z.number().int().optional(),
    maxPrefixesAdvertisedV6: z.number().int().optional(),
    md5AuthenticationKey: freeText("The MD5 authentication key").optional(),
    peerSessionIPv4Address: freeText("The IPv4 address of the peer session").optional(),
    peerSessionIPv6Address: freeText("The IPv6 address of the peer session").optional(),
    sessionPrefixV4: freeText("The IPv4 session prefix").optional(),
    sessionPrefixV6: freeText("The IPv6 session prefix").optional(),
  })
  .strict();
const directConnection = z
  .object({
    bandwidthInMbps: z.number().int().optional(),
    bgpSession: bgpSession.optional(),
    connectionIdentifier: freeText("The connection identifier").optional(),
    peeringDBFacilityId: z.number().int().optional(),
    sessionAddressProvider: z.enum(["Microsoft", "Peer"]).optional(),
    useForPeeringService: z.boolean().optional(),
  })
  .strict();
const exchangeConnection = z
  .object({
    bgpSession: bgpSession.optional(),
    connectionIdentifier: freeText("The connection identifier").optional(),
    peeringDBFacilityId: z.number().int().optional(),
  })
  .strict();
const peeringBody = z
  .object({
    ...armResource,
    sku: z
      .object({
        name: freeText("The SKU name").optional(),
        family: z.enum(["Direct", "Exchange"]).optional(),
        size: z.enum(["Free", "Metered", "Unlimited"]).optional(),
        tier: z.enum(["Basic", "Premium"]).optional(),
      })
      .strict()
      .optional(),
    kind: z.enum(["Direct", "Exchange"]).optional(),
    location: freeText("The location of the peering").optional(),
    tags: boundedRecord(z.string().max(MAX_TEXT), MAX_TAGS).optional(),
    properties: z
      .object({
        direct: z
          .object({
            connections: z.array(directConnection).max(MAX_CONNECTIONS).optional(),
            directPeeringType: z.enum(["Edge", "Transit", "Cdn", "Internal", "Ix", "IxRs"]).optional(),
            peerAsn: z.object({ id: freeText("The peer ASN resource id").optional() }).strict().optional(),
            useForPeeringService: z.boolean().optional(),
          })
          .strict()
          .optional(),
        exchange: z
          .object({
            connections: z.array(exchangeConnection).max(MAX_CONNECTIONS).optional(),
            peerAsn: z.object({ id: freeText("The peer ASN resource id").optional() }).strict().optional(),
          })
          .strict()
          .optional(),
        peeringLocation: freeText("The peering location").optional(),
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
    properties: z.object({ prefix: freeText("The registered prefix").optional() }).strict().optional(),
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
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw).slice(0, MAX_ERROR_TEXT);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/**
 * Iteratively (never recursively) bound the shape of hostile tool input so
 * deeply nested or oversized payloads are rejected before Zod ever walks them.
 */
function inspectInput(input: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return "Input rejected: too many values";
    }
    if (frame.depth > MAX_INPUT_DEPTH) {
      return "Input rejected: nesting too deep";
    }
    const value = frame.value;
    if (typeof value === "string") {
      if (value.length > MAX_INPUT_STRING) {
        return "Input rejected: string too long";
      }
      continue;
    }
    if (value === null || typeof value !== "object") {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length > MAX_INPUT_ARRAY) {
        return "Input rejected: array too long";
      }
      for (const entry of value) {
        stack.push({ value: entry, depth: frame.depth + 1 });
      }
      continue;
    }
    const record: Record<string, unknown> = value as Record<string, unknown>;
    const keys = Object.keys(record);
    if (keys.length > MAX_INPUT_KEYS) {
      return "Input rejected: object has too many keys";
    }
    for (const key of keys) {
      if (FORBIDDEN_KEYS.has(key)) {
        return "Input rejected: illegal key";
      }
      stack.push({ value: record[key], depth: frame.depth + 1 });
    }
  }
  return null;
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const problem = inspectInput(input);
  if (problem !== null) {
    return errorResult(new Error(problem));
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: (input: unknown): Promise<McpToolResult> =>
      run(definition.inputSchema, input, definition.execute),
  };
}

const emptySchema = z.object({}).strict();
const subscriptionSchema = z.object({ subscriptionId }).strict();
const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const peeringKeySchema = z.object({ subscriptionId, resourceGroupName, peeringName }).strict();
const peeringServiceKeySchema = z.object({ subscriptionId, resourceGroupName, peeringServiceName }).strict();
const prefixKeySchema = peeringServiceKeySchema.extend({ prefixName }).strict();
const registeredAsnKeySchema = peeringKeySchema.extend({ registeredAsnName }).strict();
const registeredPrefixKeySchema = peeringKeySchema.extend({ registeredPrefixName }).strict();
const checkAvailabilitySchema = z
  .object({
    subscriptionId,
    body: z
      .object({
        peeringServiceLocation: freeText("The location of the peering service").optional(),
        peeringServiceProvider: freeText("The name of the peering service provider").optional(),
      })
      .strict(),
  })
  .strict();
const legacyPeeringsSchema = z
  .object({
    subscriptionId,
    peeringLocation: nameText("The location of the peering"),
    kind: z.enum(["Direct", "Exchange"]).describe("The kind of the peering"),
    asn: z.number().int().optional().describe("The ASN number associated with a legacy peering"),
  })
  .strict();
const peeringLocationsSchema = z
  .object({
    subscriptionId,
    kind: z.enum(["Direct", "Exchange"]).describe("The kind of the peering"),
    directPeeringType: z.enum(["Edge", "Transit", "Cdn", "Internal", "Ix", "IxRs"]).optional(),
  })
  .strict();
const peeringServiceLocationsSchema = z
  .object({ subscriptionId, country: freeText("The country of interest").optional() })
  .strict();
const prefixKeyExpandSchema = prefixKeySchema.extend({ expand }).strict();
const peeringServiceExpandSchema = peeringServiceKeySchema.extend({ expand }).strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "operations_list",
      description: "Lists all of the available API operations for peering resources.",
      method: "GET",
      path: "/providers/Microsoft.Peering/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      execute: async (): Promise<OperationListResult> => client.listOperations(),
    }),
    defineTool({
      name: "check_service_provider_availability",
      description:
        "Checks if the peering service provider is present within 1000 miles of the customer's location.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/CheckServiceProviderAvailability",
      operationId: "CheckServiceProviderAvailability",
      inputSchema: checkAvailabilitySchema,
      execute: async (parsed): Promise<ServiceProviderAvailability> =>
        client.checkServiceProviderAvailability(
          parsed.body as CheckServiceProviderAvailabilityInput,
          parsed.subscriptionId
        ),
    }),
    defineTool({
      name: "legacy_peerings_list",
      description: "Lists all of the legacy peerings under the subscription matching the given kind and location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings",
      operationId: "LegacyPeerings_List",
      inputSchema: legacyPeeringsSchema,
      execute: async (parsed): Promise<PeeringListResult> =>
        client.listLegacyPeerings({
          peeringLocation: parsed.peeringLocation,
          kind: parsed.kind,
          asn: parsed.asn,
          subscriptionId: parsed.subscriptionId,
        }),
    }),
    defineTool({
      name: "peer_asns_list_by_subscription",
      description: "Lists all of the peer ASNs under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns",
      operationId: "PeerAsns_ListBySubscription",
      inputSchema: subscriptionSchema,
      execute: async (parsed): Promise<PeerAsnListResult> => client.listPeerAsns(parsed.subscriptionId),
    }),
    defineTool({
      name: "peer_asns_delete",
      description: "Deletes an existing peer ASN with the specified name under the given subscription.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "PeerAsns_Delete",
      inputSchema: z.object({ subscriptionId, peerAsnName }).strict(),
      execute: async (parsed): Promise<void> => {
        await client.deletePeerAsn(parsed.peerAsnName, parsed.subscriptionId);
      },
    }),
    defineTool({
      name: "peer_asns_get",
      description: "Gets the peer ASN with the specified name under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "PeerAsns_Get",
      inputSchema: z.object({ subscriptionId, peerAsnName }).strict(),
      execute: async (parsed): Promise<PeerAsn> => client.getPeerAsn(parsed.peerAsnName, parsed.subscriptionId),
    }),
    defineTool({
      name: "peer_asns_create_or_update",
      description:
        "Creates a new peer ASN or updates an existing peer ASN with the specified name under the subscription.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "PeerAsns_CreateOrUpdate",
      inputSchema: z.object({ subscriptionId, peerAsnName, body: peerAsnBody }).strict(),
      execute: async (parsed): Promise<PeerAsn> =>
        client.createOrUpdatePeerAsn(parsed.peerAsnName, parsed.body as PeerAsn, parsed.subscriptionId),
    }),
    defineTool({
      name: "peering_locations_list",
      description: "Lists all of the available peering locations for the specified kind of peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations",
      operationId: "PeeringLocations_List",
      inputSchema: peeringLocationsSchema,
      execute: async (parsed): Promise<PeeringLocationListResult> =>
        client.listPeeringLocations({
          kind: parsed.kind,
          directPeeringType: parsed.directPeeringType,
          subscriptionId: parsed.subscriptionId,
        }),
    }),
    defineTool({
      name: "peering_service_countries_list",
      description: "Lists all of the available countries for peering service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceCountries",
      operationId: "PeeringServiceCountries_List",
      inputSchema: subscriptionSchema,
      execute: async (parsed): Promise<PeeringServiceCountryListResult> =>
        client.listPeeringServiceCountries(parsed.subscriptionId),
    }),
    defineTool({
      name: "peering_service_locations_list",
      description: "Lists all of the available locations for peering service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceLocations",
      operationId: "PeeringServiceLocations_List",
      inputSchema: peeringServiceLocationsSchema,
      execute: async (parsed): Promise<PeeringServiceLocationListResult> =>
        client.listPeeringServiceLocations({ country: parsed.country, subscriptionId: parsed.subscriptionId }),
    }),
    defineTool({
      name: "peering_service_providers_list",
      description: "Lists all of the available peering service providers.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceProviders",
      operationId: "PeeringServiceProviders_List",
      inputSchema: subscriptionSchema,
      execute: async (parsed): Promise<PeeringServiceProviderListResult> =>
        client.listPeeringServiceProviders(parsed.subscriptionId),
    }),
    defineTool({
      name: "peering_services_list_by_subscription",
      description: "Lists all of the peering services under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServices",
      operationId: "PeeringServices_ListBySubscription",
      inputSchema: subscriptionSchema,
      execute: async (parsed): Promise<PeeringServiceListResult> =>
        client.listPeeringServices(parsed.subscriptionId),
    }),
    defineTool({
      name: "peerings_list_by_subscription",
      description: "Lists all of the peerings under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings",
      operationId: "Peerings_ListBySubscription",
      inputSchema: subscriptionSchema,
      execute: async (parsed): Promise<PeeringListResult> =>
        client.listPeeringsBySubscription(parsed.subscriptionId),
    }),
    defineTool({
      name: "peering_services_list_by_resource_group",
      description: "Lists all of the peering services under the given subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices",
      operationId: "PeeringServices_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      execute: async (parsed): Promise<PeeringServiceListResult> =>
        client.listPeeringServicesByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId),
    }),
    defineTool({
      name: "peering_services_delete",
      description: "Deletes an existing peering service with the specified name under the given resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      operationId: "PeeringServices_Delete",
      inputSchema: peeringServiceKeySchema,
      execute: async (parsed): Promise<void> => {
        await client.deletePeeringService(
          parsed.resourceGroupName,
          parsed.peeringServiceName,
          parsed.subscriptionId
        );
      },
    }),
    defineTool({
      name: "peering_services_get",
      description: "Gets an existing peering service with the specified name under the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      operationId: "PeeringServices_Get",
      inputSchema: peeringServiceKeySchema,
      execute: async (parsed): Promise<PeeringService> =>
        client.getPeeringService(parsed.resourceGroupName, parsed.peeringServiceName, parsed.subscriptionId),
    }),
    defineTool({
      name: "peering_services_update",
      description: "Updates tags for a peering service with the specified name under the given resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      operationId: "PeeringServices_Update",
      inputSchema: peeringServiceKeySchema.extend({ body: resourceTags }).strict(),
      execute: async (parsed): Promise<PeeringService> =>
        client.updatePeeringService(
          parsed.resourceGroupName,
          parsed.peeringServiceName,
          parsed.body as ResourceTags,
          parsed.subscriptionId
        ),
    }),
    defineTool({
      name: "peering_services_create_or_update",
      description: "Creates a new peering service or updates an existing one under the given resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
      operationId: "PeeringServices_CreateOrUpdate",
      inputSchema: peeringServiceKeySchema.extend({ body: peeringServiceBody }).strict(),
      execute: async (parsed): Promise<PeeringService> =>
        client.createOrUpdatePeeringService(
          parsed.resourceGroupName,
          parsed.peeringServiceName,
          parsed.body as PeeringService,
          parsed.subscriptionId
        ),
    }),
    defineTool({
      name: "prefixes_list_by_peering_service",
      description: "Lists all prefixes under the given subscription, resource group and peering service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes",
      operationId: "Prefixes_ListByPeeringService",
      inputSchema: peeringServiceExpandSchema,
      execute: async (parsed): Promise<PeeringServicePrefixListResult> =>
        client.listPrefixesByPeeringService(parsed.resourceGroupName, parsed.peeringServiceName, {
          expand: parsed.expand,
          subscriptionId: parsed.subscriptionId,
        }),
    }),
    defineTool({
      name: "prefixes_delete",
      description: "Deletes an existing prefix under the given subscription, resource group and peering service.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
      operationId: "Prefixes_Delete",
      inputSchema: prefixKeySchema,
      execute: async (parsed): Promise<void> => {
        await client.deletePrefix(
          parsed.resourceGroupName,
          parsed.peeringServiceName,
          parsed.prefixName,
          parsed.subscriptionId
        );
      },
    }),
    defineTool({
      name: "prefixes_get",
      description: "Gets an existing prefix under the given subscription, resource group and peering service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
      operationId: "Prefixes_Get",
      inputSchema: prefixKeyExpandSchema,
      execute: async (parsed): Promise<PeeringServicePrefix> =>
        client.getPrefix(parsed.resourceGroupName, parsed.peeringServiceName, parsed.prefixName, {
          expand: parsed.expand,
          subscriptionId: parsed.subscriptionId,
        }),
    }),
    defineTool({
      name: "prefixes_create_or_update",
      description: "Creates a new prefix under the given subscription, resource group and peering service.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
      operationId: "Prefixes_CreateOrUpdate",
      inputSchema: prefixKeySchema.extend({ body: prefixBody }).strict(),
      execute: async (parsed): Promise<PeeringServicePrefix> =>
        client.createOrUpdatePrefix(
          parsed.resourceGroupName,
          parsed.peeringServiceName,
          parsed.prefixName,
          parsed.body as PeeringServicePrefix,
          parsed.subscriptionId
        ),
    }),
    defineTool({
      name: "peerings_list_by_resource_group",
      description: "Lists all of the peerings under the given subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings",
      operationId: "Peerings_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      execute: async (parsed): Promise<PeeringListResult> =>
        client.listPeeringsByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId),
    }),
    defineTool({
      name: "peerings_delete",
      description: "Deletes an existing peering with the specified name under the given resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_Delete",
      inputSchema: peeringKeySchema,
      execute: async (parsed): Promise<void> => {
        await client.deletePeering(parsed.resourceGroupName, parsed.peeringName, parsed.subscriptionId);
      },
    }),
    defineTool({
      name: "peerings_get",
      description: "Gets an existing peering with the specified name under the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_Get",
      inputSchema: peeringKeySchema,
      execute: async (parsed): Promise<Peering> =>
        client.getPeering(parsed.resourceGroupName, parsed.peeringName, parsed.subscriptionId),
    }),
    defineTool({
      name: "peerings_update",
      description: "Updates tags for a peering with the specified name under the given resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_Update",
      inputSchema: peeringKeySchema.extend({ body: resourceTags }).strict(),
      execute: async (parsed): Promise<Peering> =>
        client.updatePeering(
          parsed.resourceGroupName,
          parsed.peeringName,
          parsed.body as ResourceTags,
          parsed.subscriptionId
        ),
    }),
    defineTool({
      name: "peerings_create_or_update",
      description: "Creates a new peering or updates an existing one under the given resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_CreateOrUpdate",
      inputSchema: peeringKeySchema.extend({ body: peeringBody }).strict(),
      execute: async (parsed): Promise<Peering> =>
        client.createOrUpdatePeering(
          parsed.resourceGroupName,
          parsed.peeringName,
          parsed.body as Peering,
          parsed.subscriptionId
        ),
    }),
    defineTool({
      name: "registered_asns_list_by_peering",
      description: "Lists all registered ASNs under the given subscription, resource group and peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns",
      operationId: "RegisteredAsns_ListByPeering",
      inputSchema: peeringKeySchema,
      execute: async (parsed): Promise<PeeringRegisteredAsnListResult> =>
        client.listRegisteredAsnsByPeering(parsed.resourceGroupName, parsed.peeringName, parsed.subscriptionId),
    }),
    defineTool({
      name: "registered_asns_delete",
      description: "Deletes an existing registered ASN under the given subscription, resource group and peering.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns/{registeredAsnName}",
      operationId: "RegisteredAsns_Delete",
      inputSchema: registeredAsnKeySchema,
      execute: async (parsed): Promise<void> => {
        await client.deleteRegisteredAsn(
          parsed.resourceGroupName,
          parsed.peeringName,
          parsed.registeredAsnName,
          parsed.subscriptionId
        );
      },
    }),
    defineTool({
      name: "registered_asns_get",
      description: "Gets an existing registered ASN under the given subscription, resource group and peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns/{registeredAsnName}",
      operationId: "RegisteredAsns_Get",
      inputSchema: registeredAsnKeySchema,
      execute: async (parsed): Promise<PeeringRegisteredAsn> =>
        client.getRegisteredAsn(
          parsed.resourceGroupName,
          parsed.peeringName,
          parsed.registeredAsnName,
          parsed.subscriptionId
        ),
    }),
    defineTool({
      name: "registered_asns_create_or_update",
      description: "Creates a new registered ASN under the given subscription, resource group and peering.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredAsns/{registeredAsnName}",
      operationId: "RegisteredAsns_CreateOrUpdate",
      inputSchema: registeredAsnKeySchema.extend({ body: registeredAsnBody }).strict(),
      execute: async (parsed): Promise<PeeringRegisteredAsn> =>
        client.createOrUpdateRegisteredAsn(
          parsed.resourceGroupName,
          parsed.peeringName,
          parsed.registeredAsnName,
          parsed.body as PeeringRegisteredAsn,
          parsed.subscriptionId
        ),
    }),
    defineTool({
      name: "registered_prefixes_list_by_peering",
      description: "Lists all registered prefixes under the given subscription, resource group and peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes",
      operationId: "RegisteredPrefixes_ListByPeering",
      inputSchema: peeringKeySchema,
      execute: async (parsed): Promise<PeeringRegisteredPrefixListResult> =>
        client.listRegisteredPrefixesByPeering(
          parsed.resourceGroupName,
          parsed.peeringName,
          parsed.subscriptionId
        ),
    }),
    defineTool({
      name: "registered_prefixes_delete",
      description: "Deletes an existing registered prefix under the given subscription, resource group and peering.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes/{registeredPrefixName}",
      operationId: "RegisteredPrefixes_Delete",
      inputSchema: registeredPrefixKeySchema,
      execute: async (parsed): Promise<void> => {
        await client.deleteRegisteredPrefix(
          parsed.resourceGroupName,
          parsed.peeringName,
          parsed.registeredPrefixName,
          parsed.subscriptionId
        );
      },
    }),
    defineTool({
      name: "registered_prefixes_get",
      description: "Gets an existing registered prefix under the given subscription, resource group and peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes/{registeredPrefixName}",
      operationId: "RegisteredPrefixes_Get",
      inputSchema: registeredPrefixKeySchema,
      execute: async (parsed): Promise<PeeringRegisteredPrefix> =>
        client.getRegisteredPrefix(
          parsed.resourceGroupName,
          parsed.peeringName,
          parsed.registeredPrefixName,
          parsed.subscriptionId
        ),
    }),
    defineTool({
      name: "registered_prefixes_create_or_update",
      description: "Creates a new registered prefix under the given subscription, resource group and peering.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes/{registeredPrefixName}",
      operationId: "RegisteredPrefixes_CreateOrUpdate",
      inputSchema: registeredPrefixKeySchema.extend({ body: registeredPrefixBody }).strict(),
      execute: async (parsed): Promise<PeeringRegisteredPrefix> =>
        client.createOrUpdateRegisteredPrefix(
          parsed.resourceGroupName,
          parsed.peeringName,
          parsed.registeredPrefixName,
          parsed.body as PeeringRegisteredPrefix,
          parsed.subscriptionId
        ),
    }),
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
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
