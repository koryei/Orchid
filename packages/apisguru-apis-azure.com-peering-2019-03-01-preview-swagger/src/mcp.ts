import { z } from "zod";
import {
  ApiError,
  CONNECTION_STATES,
  OrchidClient,
  PEERING_KINDS,
  PROVISIONING_STATES,
  SESSION_STATES,
  SKU_FAMILIES,
  SKU_NAMES,
  SKU_SIZES,
  SKU_TIERS,
  VALIDATION_STATES,
  type ClientOptions,
  type OperationListResult,
  type PeerAsn,
  type PeerAsnListResult,
  type Peering,
  type PeeringListResult,
  type PeeringLocationListResult,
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

/** One semantic tool summary as returned by `listTools()`. */
export interface McpToolInfo<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Schema;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> extends McpToolInfo<Schema> {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Peering Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolInfo[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-peering-2019-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("api-version query parameter, defaults to 2019-03-01-preview");

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client default");

const resourceGroupName = z.string().min(1).describe("Name of the Azure resource group");
const peeringName = z.string().min(1).describe("Name of the peering resource");
const peerAsnName = z.string().min(1).describe("Name of the peer ASN resource");
const kindEnum = z.enum(PEERING_KINDS);

const bgpSessionSchema = z
  .object({
    maxPrefixesAdvertisedV4: z.number().int().optional().describe("Max prefixes advertised over IPv4"),
    maxPrefixesAdvertisedV6: z.number().int().optional().describe("Max prefixes advertised over IPv6"),
    md5AuthenticationKey: z.string().optional().describe("MD5 authentication key of the session"),
    peerSessionIPv4Address: z.string().optional().describe("IPv4 session address on the peer's end"),
    peerSessionIPv6Address: z.string().optional().describe("IPv6 session address on the peer's end"),
    sessionPrefixV4: z.string().optional().describe("IPv4 prefix containing both ends' addresses"),
    sessionPrefixV6: z.string().optional().describe("IPv6 prefix containing both ends' addresses"),
    sessionStateV4: z.enum(SESSION_STATES).optional(),
    sessionStateV6: z.enum(SESSION_STATES).optional(),
  })
  .strict()
  .describe("The properties that define a BGP session");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Identifier of the referenced resource") })
  .strict()
  .describe("The sub resource");

const directConnectionSchema = z
  .object({
    bandwidthInMbps: z.number().int().optional().describe("Bandwidth of the connection"),
    bgpSession: bgpSessionSchema.optional(),
    connectionState: z.enum(CONNECTION_STATES).optional(),
    peeringDBFacilityId: z.number().int().optional().describe("PeeringDB.com id of the facility"),
    provisionedBandwidthInMbps: z.number().int().optional().describe("Actually provisioned bandwidth"),
  })
  .strict()
  .describe("The properties that define a direct connection");

const exchangeConnectionSchema = z
  .object({
    bgpSession: bgpSessionSchema.optional(),
    connectionState: z.enum(CONNECTION_STATES).optional(),
    peeringDBFacilityId: z.number().int().optional().describe("PeeringDB.com id of the facility"),
  })
  .strict()
  .describe("The properties that define an exchange connection");

const peeringPropertiesSchema = z
  .object({
    direct: z
      .object({
        connections: z.array(directConnectionSchema).optional(),
        peerAsn: subResourceSchema.optional(),
        useForPeeringService: z.boolean().optional(),
      })
      .strict()
      .optional()
      .describe("The properties that define a direct peering"),
    exchange: z
      .object({
        connections: z.array(exchangeConnectionSchema).optional(),
        peerAsn: subResourceSchema.optional(),
      })
      .strict()
      .optional()
      .describe("The properties that define an exchange peering"),
    peeringLocation: z.string().optional().describe("The location of the peering"),
    provisioningState: z.enum(PROVISIONING_STATES).optional(),
  })
  .strict()
  .describe("The properties that define connectivity to the Microsoft Cloud Edge");

const peeringSkuSchema = z
  .object({
    family: z.enum(SKU_FAMILIES).optional(),
    name: z.enum(SKU_NAMES).optional(),
    size: z.enum(SKU_SIZES).optional(),
    tier: z.enum(SKU_TIERS).optional(),
  })
  .strict()
  .describe("The SKU that defines the tier and kind of the peering");

const peeringSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    kind: kindEnum.describe("The kind of the peering"),
    location: z.string().min(1).describe("The location of the resource"),
    properties: peeringPropertiesSchema.optional(),
    sku: peeringSkuSchema.describe("The SKU of the peering"),
    tags: z.record(z.string()).optional().describe("The resource tags"),
  })
  .strict()
  .describe("Peering is a logical representation of a set of connections to the Microsoft Cloud Edge");

const peerAsnPropertiesSchema = z
  .object({
    peerAsn: z.number().int().optional().describe("The Autonomous System Number of the peer"),
    peerContactInfo: z
      .object({
        emails: z.array(z.string()).optional(),
        phone: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
    peerName: z.string().optional().describe("The name of the peer"),
    validationState: z.enum(VALIDATION_STATES).optional(),
  })
  .strict()
  .describe("The properties that define a peer's ASN");

const peerAsnSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: peerAsnPropertiesSchema.optional(),
  })
  .strict()
  .describe("The essential information related to the peer's ASN");

const resourceTagsSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Tags, a dictionary of ARM tag descriptors"),
  })
  .strict()
  .describe("The resource tags");

const operationsListSchema = z.object({ apiVersion }).strict();

const legacyPeeringsListSchema = z
  .object({
    subscriptionId,
    peeringLocation: z.string().min(1).describe("The location of the peering"),
    kind: kindEnum.describe("The kind of the peering"),
    apiVersion,
  })
  .strict();

const peerAsnsListSchema = z.object({ subscriptionId, apiVersion }).strict();

const peerAsnNameSchema = z.object({ subscriptionId, peerAsnName, apiVersion }).strict();

const peerAsnsCreateOrUpdateSchema = z
  .object({ subscriptionId, peerAsnName, body: peerAsnSchema, apiVersion })
  .strict();

const peeringLocationsListSchema = z
  .object({
    subscriptionId,
    kind: kindEnum.describe("The kind of the peering"),
    apiVersion,
  })
  .strict();

const peeringsListBySubscriptionSchema = z.object({ subscriptionId, apiVersion }).strict();

const peeringsListByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const peeringNameSchema = z.object({ subscriptionId, resourceGroupName, peeringName, apiVersion }).strict();

const peeringsUpdateSchema = z
  .object({ subscriptionId, resourceGroupName, peeringName, body: resourceTagsSchema, apiVersion })
  .strict();

const peeringsCreateOrUpdateSchema = z
  .object({ subscriptionId, resourceGroupName, peeringName, body: peeringSchema, apiVersion })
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "List all of the available API operations for peering resources.",
      method: "GET",
      path: "/providers/Microsoft.Peering/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> => client.operationsList(parsed)),
    },
    {
      name: "legacy_peerings_list",
      description: "List all of the legacy peerings under a subscription matching a peering location and kind.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings",
      operationId: "LegacyPeerings_List",
      inputSchema: legacyPeeringsListSchema,
      handler: (input) =>
        run(
          legacyPeeringsListSchema,
          input,
          async (parsed): Promise<PeeringListResult> => client.legacyPeeringsList(parsed)
        ),
    },
    {
      name: "peer_asns_list_by_subscription",
      description: "List all of the peer ASNs under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns",
      operationId: "PeerAsns_ListBySubscription",
      inputSchema: peerAsnsListSchema,
      handler: (input) =>
        run(
          peerAsnsListSchema,
          input,
          async (parsed): Promise<PeerAsnListResult> => client.peerAsnsListBySubscription(parsed)
        ),
    },
    {
      name: "peer_asns_delete",
      description: "Delete an existing peer ASN with the specified name under the given subscription.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "PeerAsns_Delete",
      inputSchema: peerAsnNameSchema,
      handler: (input) => run(peerAsnNameSchema, input, async (parsed): Promise<void> => client.peerAsnsDelete(parsed)),
    },
    {
      name: "peer_asns_get",
      description: "Get the peer ASN with the specified name under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "PeerAsns_Get",
      inputSchema: peerAsnNameSchema,
      handler: (input) => run(peerAsnNameSchema, input, async (parsed): Promise<PeerAsn> => client.peerAsnsGet(parsed)),
    },
    {
      name: "peer_asns_create_or_update",
      description: "Create a new peer ASN or update an existing peer ASN with the specified name.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      operationId: "PeerAsns_CreateOrUpdate",
      inputSchema: peerAsnsCreateOrUpdateSchema,
      handler: (input) =>
        run(
          peerAsnsCreateOrUpdateSchema,
          input,
          async (parsed): Promise<PeerAsn> => client.peerAsnsCreateOrUpdate(parsed)
        ),
    },
    {
      name: "peering_locations_list",
      description: "List all of the available peering locations for the specified kind of peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations",
      operationId: "PeeringLocations_List",
      inputSchema: peeringLocationsListSchema,
      handler: (input) =>
        run(
          peeringLocationsListSchema,
          input,
          async (parsed): Promise<PeeringLocationListResult> => client.peeringLocationsList(parsed)
        ),
    },
    {
      name: "peerings_list_by_subscription",
      description: "List all of the peerings under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings",
      operationId: "Peerings_ListBySubscription",
      inputSchema: peeringsListBySubscriptionSchema,
      handler: (input) =>
        run(
          peeringsListBySubscriptionSchema,
          input,
          async (parsed): Promise<PeeringListResult> => client.peeringsListBySubscription(parsed)
        ),
    },
    {
      name: "peerings_list_by_resource_group",
      description: "List all of the peerings under the given subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings",
      operationId: "Peerings_ListByResourceGroup",
      inputSchema: peeringsListByResourceGroupSchema,
      handler: (input) =>
        run(
          peeringsListByResourceGroupSchema,
          input,
          async (parsed): Promise<PeeringListResult> => client.peeringsListByResourceGroup(parsed)
        ),
    },
    {
      name: "peerings_delete",
      description: "Delete an existing peering with the specified name under the given subscription and resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_Delete",
      inputSchema: peeringNameSchema,
      handler: (input) => run(peeringNameSchema, input, async (parsed): Promise<void> => client.peeringsDelete(parsed)),
    },
    {
      name: "peerings_get",
      description: "Get an existing peering with the specified name under the given subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_Get",
      inputSchema: peeringNameSchema,
      handler: (input) => run(peeringNameSchema, input, async (parsed): Promise<Peering> => client.peeringsGet(parsed)),
    },
    {
      name: "peerings_update",
      description: "Update tags for a peering with the specified name under the given subscription and resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_Update",
      inputSchema: peeringsUpdateSchema,
      handler: (input) =>
        run(peeringsUpdateSchema, input, async (parsed): Promise<Peering> => client.peeringsUpdate(parsed)),
    },
    {
      name: "peerings_create_or_update",
      description: "Create a new peering or update an existing peering with the specified name.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      operationId: "Peerings_CreateOrUpdate",
      inputSchema: peeringsCreateOrUpdateSchema,
      handler: (input) =>
        run(
          peeringsCreateOrUpdateSchema,
          input,
          async (parsed): Promise<Peering> => client.peeringsCreateOrUpdate(parsed)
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
