import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type Peering,
  type PeeringKind,
  type PeeringService,
  type PeeringServicePrefix,
  type PeerAsn,
  type ResourceTags,
} from "./client";
import { guardInput, scrubSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Peering API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-peering-2019-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_INPUT_STRING = 256;

/** Bounded string schema: every untrusted string is length-capped (ReDoS/DoS guard). */
function bounded(label: string, max: number = MAX_INPUT_STRING): z.ZodString {
  return z.string().min(1).max(max).describe(label);
}

const subscriptionId = bounded("The Azure subscription ID.");
const resourceGroupName = bounded("The name of the resource group.");
const peeringServiceName = bounded("The name of the peering service.");
const prefixName = bounded("The name of the peering service prefix.");
const peeringName = bounded("The name of the peering.");
const peerAsnName = bounded("The peer ASN name.");
const apiVersion = z
  .string()
  .min(1)
  .max(32)
  .optional()
  .describe("The client API version, defaults to 2019-08-01-preview.");
const peeringKind = z.enum(["Direct", "Exchange"]).describe("The kind of the peering.");
const tags = z.record(bounded("The tag value.")).describe("The resource tags.");

const tagsBody = z
  .object({ tags: tags.optional() })
  .strict()
  .describe("The resource tags payload.");

const peerAsnBody = z
  .object({
    properties: z
      .object({
        peerAsn: z.number().int().describe("The Autonomous System Number (ASN) of the peer."),
        peerName: bounded("The name of the peer."),
        peerContactInfo: z
          .object({
            emails: z.array(bounded("An email address.")).max(32).optional(),
            phone: z.array(bounded("A phone number.")).max(32).optional(),
          })
          .strict()
          .optional(),
        validationState: z.enum(["None", "Pending", "Approved", "Failed"]).optional(),
      })
      .strict()
      .describe("The properties that define a peer's ASN."),
  })
  .strict()
  .describe("The peer ASN resource.");

const peeringSku = z
  .object({
    name: bounded("The SKU name.").optional(),
    family: bounded("The SKU family.").optional(),
    size: bounded("The SKU size.").optional(),
    tier: bounded("The SKU tier.").optional(),
  })
  .strict();

const peeringBody = z
  .object({
    location: bounded("The location of the resource."),
    kind: peeringKind,
    sku: peeringSku.describe("The SKU that defines the tier and kind of the peering."),
    tags: tags.optional(),
    properties: z
      .object({
        peeringLocation: bounded("The peering location.").optional(),
        direct: z.record(z.unknown()).optional(),
        exchange: z.record(z.unknown()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The peering resource.");

const peeringServiceBody = z
  .object({
    location: bounded("The location of the resource."),
    tags: tags.optional(),
    properties: z
      .object({
        peeringServiceLocation: bounded("The peering service location.").optional(),
        peeringServiceProvider: bounded("The peering service provider.").optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The peering service resource.");

const prefixBody = z
  .object({
    properties: z
      .object({
        prefix: bounded("Valid route prefix."),
        learnedType: z.enum(["None", "ViaPartner", "ViaSession"]).optional(),
        prefixValidationState: z
          .enum(["None", "Invalid", "Verified", "Failed", "Pending", "Unknown"])
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The peering service prefix resource.");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = scrubSecrets(raw).slice(0, 512);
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
    parsed = schema.parse(guardInput(input));
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

type ParsedInput = Readonly<Record<string, unknown>>;

function text(value: unknown): string {
  return typeof value === "string" ? value : String(value ?? "");
}

function maybeText(value: unknown): string | undefined {
  return value === undefined ? undefined : text(value);
}

function marker(key: string, value: unknown): Record<string, unknown> {
  return { deleted: true, [key]: value };
}

interface ToolRow {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly shape: z.ZodRawShape;
  readonly execute: (client: OrchidClient, input: ParsedInput) => Promise<unknown>;
}

const subscriptionShape = { subscriptionId, apiVersion };
const resourceGroupShape = { subscriptionId, resourceGroupName, apiVersion };
const serviceShape = { subscriptionId, resourceGroupName, peeringServiceName, apiVersion };
const prefixShape = { ...serviceShape, prefixName };
const peeringShape = { subscriptionId, resourceGroupName, peeringName, apiVersion };
const peerAsnShape = { subscriptionId, peerAsnName, apiVersion };

const TOOL_ROWS: readonly ToolRow[] = [
  {
    name: "operations_list",
    description: "Lists all of the available API operations for peering resources.",
    operationId: "Operations_List",
    shape: {},
    execute: (client) => client.listOperations(),
  },
  {
    name: "check_service_provider_availability",
    description:
      "Checks if the peering service provider is present within 1000 miles of the customer's location.",
    operationId: "CheckServiceProviderAvailability",
    shape: {
      subscriptionId,
      peeringServiceLocation: bounded("The peering service location.").optional(),
      peeringServiceProvider: bounded("The peering service provider.").optional(),
      apiVersion,
    },
    execute: (client, input) =>
      client.checkServiceProviderAvailability(
        text(input.subscriptionId),
        {
          peeringServiceLocation: maybeText(input.peeringServiceLocation),
          peeringServiceProvider: maybeText(input.peeringServiceProvider),
        },
        { apiVersion: maybeText(input.apiVersion) }
      ),
  },
  {
    name: "legacy_peerings_list",
    description:
      "Lists all of the legacy peerings under the given subscription matching the specified kind and location.",
    operationId: "LegacyPeerings_List",
    shape: {
      subscriptionId,
      peeringLocation: bounded("The location of the peering."),
      kind: peeringKind,
      apiVersion,
    },
    execute: (client, input) =>
      client.listLegacyPeerings(
        text(input.subscriptionId),
        { peeringLocation: text(input.peeringLocation), kind: input.kind as PeeringKind },
        { apiVersion: maybeText(input.apiVersion) }
      ),
  },
  {
    name: "peer_asns_list_by_subscription",
    description: "Lists all of the peer ASNs under the given subscription.",
    operationId: "PeerAsns_ListBySubscription",
    shape: subscriptionShape,
    execute: (client, input) =>
      client.listPeerAsns(text(input.subscriptionId), { apiVersion: maybeText(input.apiVersion) }),
  },
  {
    name: "peer_asns_get",
    description: "Gets the peer ASN with the specified name under the given subscription.",
    operationId: "PeerAsns_Get",
    shape: peerAsnShape,
    execute: (client, input) =>
      client.getPeerAsn(text(input.subscriptionId), text(input.peerAsnName), {
        apiVersion: maybeText(input.apiVersion),
      }),
  },
  {
    name: "peer_asns_create_or_update",
    description:
      "Creates a new peer ASN or updates an existing peer ASN with the specified name under the given subscription.",
    operationId: "PeerAsns_CreateOrUpdate",
    shape: { subscriptionId, peerAsnName, peerAsn: peerAsnBody, apiVersion },
    execute: (client, input) =>
      client.createOrUpdatePeerAsn(
        text(input.subscriptionId),
        text(input.peerAsnName),
        input.peerAsn as unknown as PeerAsn,
        { apiVersion: maybeText(input.apiVersion) }
      ),
  },
  {
    name: "peer_asns_delete",
    description: "Deletes an existing peer ASN with the specified name under the given subscription.",
    operationId: "PeerAsns_Delete",
    shape: peerAsnShape,
    execute: async (client, input) => {
      await client.deletePeerAsn(text(input.subscriptionId), text(input.peerAsnName), {
        apiVersion: maybeText(input.apiVersion),
      });
      return marker("peerAsnName", input.peerAsnName);
    },
  },
  {
    name: "peering_locations_list",
    description: "Lists all of the available peering locations for the specified kind of peering.",
    operationId: "PeeringLocations_List",
    shape: {
      subscriptionId,
      kind: peeringKind,
      directPeeringType: z.enum(["Edge", "Transit", "Cdn", "Internal"]).optional(),
      apiVersion,
    },
    execute: (client, input) =>
      client.listPeeringLocations(
        text(input.subscriptionId),
        {
          kind: input.kind as PeeringKind,
          directPeeringType: input.directPeeringType as "Edge" | "Transit" | "Cdn" | "Internal" | undefined,
        },
        { apiVersion: maybeText(input.apiVersion) }
      ),
  },
  {
    name: "peering_service_locations_list",
    description:
      "Lists all of the available peering service locations for the specified kind of peering.",
    operationId: "PeeringServiceLocations_List",
    shape: subscriptionShape,
    execute: (client, input) =>
      client.listPeeringServiceLocations(text(input.subscriptionId), {
        apiVersion: maybeText(input.apiVersion),
      }),
  },
  {
    name: "peering_service_providers_list",
    description:
      "Lists all of the available peering service locations for the specified kind of peering.",
    operationId: "PeeringServiceProviders_List",
    shape: subscriptionShape,
    execute: (client, input) =>
      client.listPeeringServiceProviders(text(input.subscriptionId), {
        apiVersion: maybeText(input.apiVersion),
      }),
  },
  {
    name: "peering_services_list_by_subscription",
    description: "Lists all of the peering services under the given subscription.",
    operationId: "PeeringServices_ListBySubscription",
    shape: subscriptionShape,
    execute: (client, input) =>
      client.listPeeringServices(text(input.subscriptionId), {
        apiVersion: maybeText(input.apiVersion),
      }),
  },
  {
    name: "peerings_list_by_subscription",
    description: "Lists all of the peerings under the given subscription.",
    operationId: "Peerings_ListBySubscription",
    shape: subscriptionShape,
    execute: (client, input) =>
      client.listPeerings(text(input.subscriptionId), { apiVersion: maybeText(input.apiVersion) }),
  },
  {
    name: "peering_services_list_by_resource_group",
    description: "Lists all of the peering services under the given subscription and resource group.",
    operationId: "PeeringServices_ListByResourceGroup",
    shape: resourceGroupShape,
    execute: (client, input) =>
      client.listPeeringServicesByResourceGroup(
        text(input.subscriptionId),
        text(input.resourceGroupName),
        { apiVersion: maybeText(input.apiVersion) }
      ),
  },
  {
    name: "peering_services_get",
    description:
      "Gets an existing peering service with the specified name under the given subscription and resource group.",
    operationId: "PeeringServices_Get",
    shape: serviceShape,
    execute: (client, input) =>
      client.getPeeringService(
        text(input.subscriptionId),
        text(input.resourceGroupName),
        text(input.peeringServiceName),
        { apiVersion: maybeText(input.apiVersion) }
      ),
  },
  {
    name: "peering_services_create_or_update",
    description:
      "Creates a new peering service or updates an existing peering with the specified name under the given subscription and resource group.",
    operationId: "PeeringServices_CreateOrUpdate",
    shape: {
      subscriptionId,
      resourceGroupName,
      peeringServiceName,
      peeringService: peeringServiceBody,
      apiVersion,
    },
    execute: (client, input) =>
      client.createOrUpdatePeeringService(
        text(input.subscriptionId),
        text(input.resourceGroupName),
        text(input.peeringServiceName),
        input.peeringService as unknown as PeeringService,
        { apiVersion: maybeText(input.apiVersion) }
      ),
  },
  {
    name: "peering_services_update",
    description:
      "Updates tags for a peering service with the specified name under the given subscription and resource group.",
    operationId: "PeeringServices_Update",
    shape: { subscriptionId, resourceGroupName, peeringServiceName, resourceTags: tagsBody, apiVersion },
    execute: (client, input) =>
      client.updatePeeringService(
        text(input.subscriptionId),
        text(input.resourceGroupName),
        text(input.peeringServiceName),
        input.resourceTags as ResourceTags,
        { apiVersion: maybeText(input.apiVersion) }
      ),
  },
  {
    name: "peering_services_delete",
    description:
      "Deletes an existing peering service with the specified name under the given subscription and resource group.",
    operationId: "PeeringServices_Delete",
    shape: serviceShape,
    execute: async (client, input) => {
      await client.deletePeeringService(
        text(input.subscriptionId),
        text(input.resourceGroupName),
        text(input.peeringServiceName),
        { apiVersion: maybeText(input.apiVersion) }
      );
      return marker("peeringServiceName", input.peeringServiceName);
    },
  },
  {
    name: "prefixes_list_by_peering_service",
    description: "Lists the peerings prefix in the resource group.",
    operationId: "Prefixes_ListByPeeringService",
    shape: serviceShape,
    execute: (client, input) =>
      client.listPrefixes(
        text(input.subscriptionId),
        text(input.resourceGroupName),
        text(input.peeringServiceName),
        { apiVersion: maybeText(input.apiVersion) }
      ),
  },
  {
    name: "peering_service_prefixes_get",
    description: "Gets the peering service prefix.",
    operationId: "PeeringServicePrefixes_Get",
    shape: prefixShape,
    execute: (client, input) =>
      client.getPrefix(
        text(input.subscriptionId),
        text(input.resourceGroupName),
        text(input.peeringServiceName),
        text(input.prefixName),
        { apiVersion: maybeText(input.apiVersion) }
      ),
  },
  {
    name: "peering_service_prefixes_create_or_update",
    description: "Creates or updates the peering prefix.",
    operationId: "PeeringServicePrefixes_CreateOrUpdate",
    shape: {
      subscriptionId,
      resourceGroupName,
      peeringServiceName,
      prefixName,
      prefix: prefixBody,
      apiVersion,
    },
    execute: (client, input) =>
      client.createOrUpdatePrefix(
        text(input.subscriptionId),
        text(input.resourceGroupName),
        text(input.peeringServiceName),
        text(input.prefixName),
        input.prefix as unknown as PeeringServicePrefix,
        { apiVersion: maybeText(input.apiVersion) }
      ),
  },
  {
    name: "peering_service_prefixes_delete",
    description: "Removes the peering prefix.",
    operationId: "PeeringServicePrefixes_Delete",
    shape: prefixShape,
    execute: async (client, input) => {
      await client.deletePrefix(
        text(input.subscriptionId),
        text(input.resourceGroupName),
        text(input.peeringServiceName),
        text(input.prefixName),
        { apiVersion: maybeText(input.apiVersion) }
      );
      return marker("prefixName", input.prefixName);
    },
  },
  {
    name: "peerings_list_by_resource_group",
    description: "Lists all of the peerings under the given subscription and resource group.",
    operationId: "Peerings_ListByResourceGroup",
    shape: resourceGroupShape,
    execute: (client, input) =>
      client.listPeeringsByResourceGroup(text(input.subscriptionId), text(input.resourceGroupName), {
        apiVersion: maybeText(input.apiVersion),
      }),
  },
  {
    name: "peerings_get",
    description:
      "Gets an existing peering with the specified name under the given subscription and resource group.",
    operationId: "Peerings_Get",
    shape: peeringShape,
    execute: (client, input) =>
      client.getPeering(
        text(input.subscriptionId),
        text(input.resourceGroupName),
        text(input.peeringName),
        { apiVersion: maybeText(input.apiVersion) }
      ),
  },
  {
    name: "peerings_create_or_update",
    description:
      "Creates a new peering or updates an existing peering with the specified name under the given subscription and resource group.",
    operationId: "Peerings_CreateOrUpdate",
    shape: { subscriptionId, resourceGroupName, peeringName, peering: peeringBody, apiVersion },
    execute: (client, input) =>
      client.createOrUpdatePeering(
        text(input.subscriptionId),
        text(input.resourceGroupName),
        text(input.peeringName),
        input.peering as unknown as Peering,
        { apiVersion: maybeText(input.apiVersion) }
      ),
  },
  {
    name: "peerings_update",
    description:
      "Updates tags for a peering with the specified name under the given subscription and resource group.",
    operationId: "Peerings_Update",
    shape: { subscriptionId, resourceGroupName, peeringName, resourceTags: tagsBody, apiVersion },
    execute: (client, input) =>
      client.updatePeering(
        text(input.subscriptionId),
        text(input.resourceGroupName),
        text(input.peeringName),
        input.resourceTags as ResourceTags,
        { apiVersion: maybeText(input.apiVersion) }
      ),
  },
  {
    name: "peerings_delete",
    description:
      "Deletes an existing peering with the specified name under the given subscription and resource group.",
    operationId: "Peerings_Delete",
    shape: peeringShape,
    execute: async (client, input) => {
      await client.deletePeering(
        text(input.subscriptionId),
        text(input.resourceGroupName),
        text(input.peeringName),
        { apiVersion: maybeText(input.apiVersion) }
      );
      return marker("peeringName", input.peeringName);
    },
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_ROWS.map((row) => {
    const schema = z.object(row.shape).strict();
    const route = endpoint(row.operationId);
    return {
      name: row.name,
      description: row.description,
      method: route.method,
      path: route.path,
      operationId: row.operationId,
      inputSchema: schema,
      handler: (input: unknown) =>
        run(schema, input, (parsed) => row.execute(client, parsed as ParsedInput)),
    };
  });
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
