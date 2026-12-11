import { z } from "zod";
import {
  ApiError,
  PeeringClient,
  assertSafeJson,
  redactSecrets,
  type CheckServiceProviderAvailabilityInput,
  type CheckServiceProviderAvailabilityResult,
  type ClientOptions,
  type JsonObject,
  type ListResult,
  type Peering,
  type PeeringService,
  type PeeringServicePrefix,
  type PeerAsn,
  type ResourceTags,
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

const SERVER_NAME = "apisguru-apis-azure.com-peering-2019-07-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const RP = "/providers/Microsoft.Peering";
const OPERATIONS_PATH = `${RP}/operations`;
const AVAILABILITY_PATH = `${SUB}${RP}/CheckServiceProviderAvailability`;
const LEGACY_PATH = `${SUB}${RP}/legacyPeerings`;
const PEER_ASNS_PATH = `${SUB}${RP}/peerAsns`;
const PEER_ASN_PATH = `${PEER_ASNS_PATH}/{peerAsnName}`;
const LOCATIONS_PATH = `${SUB}${RP}/peeringLocations`;
const SERVICE_LOCATIONS_PATH = `${SUB}${RP}/peeringServiceLocations`;
const SERVICE_PROVIDERS_PATH = `${SUB}${RP}/peeringServiceProviders`;
const SERVICES_PATH = `${SUB}${RP}/peeringServices`;
const PEERINGS_PATH = `${SUB}${RP}/peerings`;
const RG_SERVICES_PATH = `${RG}${RP}/peeringServices`;
const RG_SERVICE_PATH = `${RG_SERVICES_PATH}/{peeringServiceName}`;
const PREFIXES_PATH = `${RG_SERVICE_PATH}/prefixes`;
const PREFIX_PATH = `${PREFIXES_PATH}/{prefixName}`;
const RG_PEERINGS_PATH = `${RG}${RP}/peerings`;
const RG_PEERING_PATH = `${RG_PEERINGS_PATH}/{peeringName}`;

/** Plain ARM resource names: no dots-dots, slashes, percent-encoding or controls. */
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** API versions are short, dash separated tokens. */
const SAFE_VERSION = /^[0-9A-Za-z][0-9A-Za-z-]*$/;

/** Bounded, traversal-free path parameter schema. */
function nameSchema(label: string, maxLength = 90): z.ZodString {
  return z
    .string()
    .min(1)
    .max(maxLength)
    .regex(SAFE_NAME, `${label} must be a plain resource name`)
    .describe(`The ${label}`);
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(SAFE_VERSION, "apiVersion must be a plain version token")
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(SAFE_NAME, "subscriptionId must be a plain subscription identifier")
  .describe("The Azure subscription ID that uniquely identifies the subscription");

const resourceGroupNameSchema = nameSchema("name of the Azure resource group");

const subscriptionFields = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const resourceGroupFields = {
  ...subscriptionFields,
  resourceGroupName: resourceGroupNameSchema,
};

const peeringServiceFields = {
  ...resourceGroupFields,
  peeringServiceName: nameSchema("name of the peering service"),
};

const prefixFields = {
  ...peeringServiceFields,
  prefixName: nameSchema("name of the peering service prefix"),
};

const peeringFields = {
  ...resourceGroupFields,
  peeringName: nameSchema("name of the peering"),
};

/** Reject polluting keys, deep nesting and oversized payloads before use. */
function safeJson(value: unknown): boolean {
  try {
    assertSafeJson(value);
    return true;
  } catch {
    return false;
  }
}

const jsonObjectSchema = z
  .record(z.string(), z.unknown())
  .refine(safeJson, { message: "Payload rejected: unsafe, deeply nested or oversized JSON" })
  .describe("Arbitrary JSON object payload");

const tagsSchema = z
  .object({
    tags: z
      .record(z.string().max(128), z.string().max(256))
      .optional()
      .describe("The resource tags"),
  })
  .strict()
  .refine(safeJson, { message: "Payload rejected: unsafe, deeply nested or oversized JSON" })
  .describe("The resource tags request body");

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const availabilitySchema = z
  .object({
    ...subscriptionFields,
    body: z
      .object({
        peeringServiceLocation: z.string().max(256).optional().describe("The PeeringServiceLocation of the customer"),
        peeringServiceProvider: z.string().max(256).optional().describe("The MAPS provider name"),
      })
      .strict()
      .describe("The CheckServiceProviderAvailabilityInput"),
  })
  .strict();

const legacyListSchema = z
  .object({
    ...subscriptionFields,
    peeringLocation: z.string().min(1).max(256).describe("The location of the peering"),
    kind: z.enum(["Direct", "Exchange"]).describe("The kind of the peering"),
  })
  .strict();

const subscriptionOnlySchema = z.object({ ...subscriptionFields }).strict();

const peerAsnNameFields = {
  ...subscriptionFields,
  peerAsnName: nameSchema("peer ASN name"),
};

const peerAsnReadSchema = z.object({ ...peerAsnNameFields }).strict();
const peerAsnWriteSchema = z.object({ ...peerAsnNameFields, body: jsonObjectSchema }).strict();

const locationsListSchema = z
  .object({
    ...subscriptionFields,
    kind: z.enum(["Direct", "Exchange"]).describe("The kind of the peering"),
  })
  .strict();

const resourceGroupOnlySchema = z.object({ ...resourceGroupFields }).strict();
const peeringServiceReadSchema = z.object({ ...peeringServiceFields }).strict();
const peeringServiceUpdateSchema = z.object({ ...peeringServiceFields, body: tagsSchema }).strict();
const peeringServiceWriteSchema = z.object({ ...peeringServiceFields, body: jsonObjectSchema }).strict();

const prefixReadSchema = z.object({ ...prefixFields }).strict();
const prefixWriteSchema = z.object({ ...prefixFields, body: jsonObjectSchema }).strict();

const peeringReadSchema = z.object({ ...peeringFields }).strict();
const peeringUpdateSchema = z.object({ ...peeringFields, body: tagsSchema }).strict();
const peeringWriteSchema = z.object({ ...peeringFields, body: jsonObjectSchema }).strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  let text: string;
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    text = `Invalid input: ${detail.join("; ")}`;
  } else {
    const message = error instanceof Error ? error.message : "Unknown error";
    const status = error instanceof ApiError ? error.status : 0;
    text = status > 0 ? `${status}: ${message}` : message;
  }
  return { content: [{ type: "text", text: redactSecrets(text) }], isError: true };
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

type SubscriptionInput = z.infer<typeof subscriptionOnlySchema>;
type ResourceGroupInput = z.infer<typeof resourceGroupOnlySchema>;
type PrefixInput = z.infer<typeof prefixReadSchema>;
type PeeringInput = z.infer<typeof peeringReadSchema>;
type JsonPayload = z.infer<typeof jsonObjectSchema>;

function toPeering(body: JsonPayload): Peering {
  return body as Peering;
}

function toPeeringService(body: JsonPayload): PeeringService {
  return body as PeeringService;
}

function toPrefix(body: JsonPayload): PeeringServicePrefix {
  return body as PeeringServicePrefix;
}

function toPeerAsn(body: JsonPayload): PeerAsn {
  return body as PeerAsn;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PeeringClient): readonly McpTool[] {
  const sub = (p: SubscriptionInput | ResourceGroupInput): string => p.subscriptionId;
  return [
    {
      name: "operations_list",
      description: "Lists all of the available API operations for peering resources.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, (p): Promise<ListResult<JsonObject>> =>
          client.operationsList({ apiVersion: p.apiVersion })
        ),
    },
    {
      name: "check_service_provider_availability",
      description:
        "Checks if the peering service provider is present within 1000 distance of the customer's location.",
      method: "POST",
      path: AVAILABILITY_PATH,
      operationId: "CheckServiceProviderAvailability",
      inputSchema: availabilitySchema,
      handler: (input) =>
        run(availabilitySchema, input, (p): Promise<CheckServiceProviderAvailabilityResult> =>
          client.checkServiceProviderAvailability({
            subscriptionId: p.subscriptionId,
            apiVersion: p.apiVersion,
            body: p.body as CheckServiceProviderAvailabilityInput,
          })
        ),
    },
    {
      name: "legacy_peerings_list",
      description:
        "Lists all of the legacy peerings under the given subscription matching the specified kind and location.",
      method: "GET",
      path: LEGACY_PATH,
      operationId: "LegacyPeerings_List",
      inputSchema: legacyListSchema,
      handler: (input) =>
        run(legacyListSchema, input, (p): Promise<ListResult<Peering>> =>
          client.legacyPeeringsList({
            subscriptionId: p.subscriptionId,
            peeringLocation: p.peeringLocation,
            kind: p.kind,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "peer_asns_list_by_subscription",
      description: "Lists all of the peer ASNs under the given subscription.",
      method: "GET",
      path: PEER_ASNS_PATH,
      operationId: "PeerAsns_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, (p): Promise<ListResult<PeerAsn>> =>
          client.peerAsnsListBySubscription({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "peer_asns_delete",
      description: "Deletes an existing peer ASN with the specified name under the given subscription.",
      method: "DELETE",
      path: PEER_ASN_PATH,
      operationId: "PeerAsns_Delete",
      inputSchema: peerAsnReadSchema,
      handler: (input) =>
        run(peerAsnReadSchema, input, async (p): Promise<void> =>
          client.peerAsnsDelete({
            subscriptionId: p.subscriptionId,
            peerAsnName: p.peerAsnName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "peer_asns_get",
      description: "Gets the peer ASN with the specified name under the given subscription.",
      method: "GET",
      path: PEER_ASN_PATH,
      operationId: "PeerAsns_Get",
      inputSchema: peerAsnReadSchema,
      handler: (input) =>
        run(peerAsnReadSchema, input, (p): Promise<PeerAsn> =>
          client.peerAsnsGet({
            subscriptionId: p.subscriptionId,
            peerAsnName: p.peerAsnName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "peer_asns_create_or_update",
      description:
        "Creates a new peer ASN or updates an existing peer ASN with the specified name under the subscription.",
      method: "PUT",
      path: PEER_ASN_PATH,
      operationId: "PeerAsns_CreateOrUpdate",
      inputSchema: peerAsnWriteSchema,
      handler: (input) =>
        run(peerAsnWriteSchema, input, (p): Promise<PeerAsn> =>
          client.peerAsnsCreateOrUpdate({
            subscriptionId: p.subscriptionId,
            peerAsnName: p.peerAsnName,
            apiVersion: p.apiVersion,
            body: toPeerAsn(p.body),
          })
        ),
    },
    {
      name: "peering_locations_list",
      description: "Lists all of the available peering locations for the specified kind of peering.",
      method: "GET",
      path: LOCATIONS_PATH,
      operationId: "PeeringLocations_List",
      inputSchema: locationsListSchema,
      handler: (input) =>
        run(locationsListSchema, input, (p): Promise<ListResult<JsonObject>> =>
          client.peeringLocationsList({
            subscriptionId: p.subscriptionId,
            kind: p.kind,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "peering_service_locations_list",
      description: "Lists all of the available peering service locations.",
      method: "GET",
      path: SERVICE_LOCATIONS_PATH,
      operationId: "PeeringServiceLocations_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, (p): Promise<ListResult<JsonObject>> =>
          client.peeringServiceLocationsList({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "peering_service_providers_list",
      description: "Lists all of the available peering service providers.",
      method: "GET",
      path: SERVICE_PROVIDERS_PATH,
      operationId: "PeeringServiceProviders_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, (p): Promise<ListResult<JsonObject>> =>
          client.peeringServiceProvidersList({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "peering_services_list_by_subscription",
      description: "Lists all of the peering services under the given subscription.",
      method: "GET",
      path: SERVICES_PATH,
      operationId: "PeeringServices_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, (p): Promise<ListResult<PeeringService>> =>
          client.peeringServicesListBySubscription({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "peerings_list_by_subscription",
      description: "Lists all of the peerings under the given subscription.",
      method: "GET",
      path: PEERINGS_PATH,
      operationId: "Peerings_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, (p): Promise<ListResult<Peering>> =>
          client.peeringsListBySubscription({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "peering_services_list_by_resource_group",
      description: "Lists all of the peering services under the given subscription and resource group.",
      method: "GET",
      path: RG_SERVICES_PATH,
      operationId: "PeeringServices_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, (p): Promise<ListResult<PeeringService>> =>
          client.peeringServicesListByResourceGroup({
            subscriptionId: sub(p),
            resourceGroupName: p.resourceGroupName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "peering_services_delete",
      description: "Deletes an existing peering service with the specified name under the resource group.",
      method: "DELETE",
      path: RG_SERVICE_PATH,
      operationId: "PeeringServices_Delete",
      inputSchema: peeringServiceReadSchema,
      handler: (input) =>
        run(peeringServiceReadSchema, input, async (p): Promise<void> =>
          client.peeringServicesDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            peeringServiceName: p.peeringServiceName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "peering_services_get",
      description: "Gets an existing peering service with the specified name under the resource group.",
      method: "GET",
      path: RG_SERVICE_PATH,
      operationId: "PeeringServices_Get",
      inputSchema: peeringServiceReadSchema,
      handler: (input) =>
        run(peeringServiceReadSchema, input, (p): Promise<PeeringService> =>
          client.peeringServicesGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            peeringServiceName: p.peeringServiceName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "peering_services_update",
      description: "Updates tags for a peering service with the specified name under the resource group.",
      method: "PATCH",
      path: RG_SERVICE_PATH,
      operationId: "PeeringServices_Update",
      inputSchema: peeringServiceUpdateSchema,
      handler: (input) =>
        run(peeringServiceUpdateSchema, input, (p): Promise<PeeringService> =>
          client.peeringServicesUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            peeringServiceName: p.peeringServiceName,
            apiVersion: p.apiVersion,
            body: p.body as ResourceTags,
          })
        ),
    },
    {
      name: "peering_services_create_or_update",
      description: "Creates a new peering service or updates an existing one under the resource group.",
      method: "PUT",
      path: RG_SERVICE_PATH,
      operationId: "PeeringServices_CreateOrUpdate",
      inputSchema: peeringServiceWriteSchema,
      handler: (input) =>
        run(peeringServiceWriteSchema, input, (p): Promise<PeeringService> =>
          client.peeringServicesCreateOrUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            peeringServiceName: p.peeringServiceName,
            apiVersion: p.apiVersion,
            body: toPeeringService(p.body),
          })
        ),
    },
    {
      name: "prefixes_list_by_peering_service",
      description: "Lists the peering prefixes in the resource group for the peering service.",
      method: "GET",
      path: PREFIXES_PATH,
      operationId: "Prefixes_ListByPeeringService",
      inputSchema: peeringServiceReadSchema,
      handler: (input) =>
        run(peeringServiceReadSchema, input, (p): Promise<ListResult<PeeringServicePrefix>> =>
          client.prefixesListByPeeringService({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            peeringServiceName: p.peeringServiceName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "peering_service_prefixes_delete",
      description: "Removes the peering service prefix.",
      method: "DELETE",
      path: PREFIX_PATH,
      operationId: "PeeringServicePrefixes_Delete",
      inputSchema: prefixReadSchema,
      handler: (input) =>
        run(prefixReadSchema, input, async (p): Promise<void> =>
          client.peeringServicePrefixesDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            peeringServiceName: p.peeringServiceName,
            prefixName: p.prefixName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "peering_service_prefixes_get",
      description: "Gets the peering service prefix.",
      method: "GET",
      path: PREFIX_PATH,
      operationId: "PeeringServicePrefixes_Get",
      inputSchema: prefixReadSchema,
      handler: (input) =>
        run(prefixReadSchema, input, (p: PrefixInput): Promise<PeeringServicePrefix> =>
          client.peeringServicePrefixesGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            peeringServiceName: p.peeringServiceName,
            prefixName: p.prefixName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "peering_service_prefixes_create_or_update",
      description: "Creates or updates the peering service prefix.",
      method: "PUT",
      path: PREFIX_PATH,
      operationId: "PeeringServicePrefixes_CreateOrUpdate",
      inputSchema: prefixWriteSchema,
      handler: (input) =>
        run(prefixWriteSchema, input, (p): Promise<PeeringServicePrefix> =>
          client.peeringServicePrefixesCreateOrUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            peeringServiceName: p.peeringServiceName,
            prefixName: p.prefixName,
            apiVersion: p.apiVersion,
            body: toPrefix(p.body),
          })
        ),
    },
    {
      name: "peerings_list_by_resource_group",
      description: "Lists all of the peerings under the given subscription and resource group.",
      method: "GET",
      path: RG_PEERINGS_PATH,
      operationId: "Peerings_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, (p): Promise<ListResult<Peering>> =>
          client.peeringsListByResourceGroup({
            subscriptionId: sub(p),
            resourceGroupName: p.resourceGroupName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "peerings_delete",
      description: "Deletes an existing peering with the specified name under the resource group.",
      method: "DELETE",
      path: RG_PEERING_PATH,
      operationId: "Peerings_Delete",
      inputSchema: peeringReadSchema,
      handler: (input) =>
        run(peeringReadSchema, input, async (p): Promise<void> =>
          client.peeringsDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            peeringName: p.peeringName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "peerings_get",
      description: "Gets an existing peering with the specified name under the resource group.",
      method: "GET",
      path: RG_PEERING_PATH,
      operationId: "Peerings_Get",
      inputSchema: peeringReadSchema,
      handler: (input) =>
        run(peeringReadSchema, input, (p: PeeringInput): Promise<Peering> =>
          client.peeringsGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            peeringName: p.peeringName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "peerings_update",
      description: "Updates tags for a peering with the specified name under the resource group.",
      method: "PATCH",
      path: RG_PEERING_PATH,
      operationId: "Peerings_Update",
      inputSchema: peeringUpdateSchema,
      handler: (input) =>
        run(peeringUpdateSchema, input, (p): Promise<Peering> =>
          client.peeringsUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            peeringName: p.peeringName,
            apiVersion: p.apiVersion,
            body: p.body as ResourceTags,
          })
        ),
    },
    {
      name: "peerings_create_or_update",
      description: "Creates a new peering or updates an existing peering under the resource group.",
      method: "PUT",
      path: RG_PEERING_PATH,
      operationId: "Peerings_CreateOrUpdate",
      inputSchema: peeringWriteSchema,
      handler: (input) =>
        run(peeringWriteSchema, input, (p): Promise<Peering> =>
          client.peeringsCreateOrUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            peeringName: p.peeringName,
            apiVersion: p.apiVersion,
            body: toPeering(p.body),
          })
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PeeringClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PeeringClient());

export type { ClientOptions };
