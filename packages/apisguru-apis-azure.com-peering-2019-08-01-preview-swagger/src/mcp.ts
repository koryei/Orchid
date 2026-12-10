import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type CheckServiceProviderAvailabilityInput,
  type Peering,
  type PeeringKind,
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

const subscriptionId = z
  .string()
  .min(1)
  .describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const peeringServiceName = z.string().min(1).describe("The name of the peering service.");
const prefixName = z.string().min(1).describe("The name of the peering service prefix.");
const peeringName = z.string().min(1).describe("The name of the peering.");
const peerAsnName = z.string().min(1).describe("The peer ASN name.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("The client API version, defaults to 2019-08-01-preview.");
const peeringKind = z.enum(["Direct", "Exchange"]).describe("The kind of the peering.");
const tags = z.record(z.string()).describe("The resource tags.");

const tagsBody = z
  .object({ tags: tags.optional() })
  .strict()
  .describe("The resource tags payload.");

const peerAsnBody = z
  .object({
    properties: z
      .object({
        peerAsn: z.number().int().describe("The Autonomous System Number (ASN) of the peer."),
        peerName: z.string().describe("The name of the peer."),
        peerContactInfo: z
          .object({
            emails: z.array(z.string()).optional(),
            phone: z.array(z.string()).optional(),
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
    name: z.string().optional(),
    family: z.string().optional(),
    size: z.string().optional(),
    tier: z.string().optional(),
  })
  .strict();

const peeringBody = z
  .object({
    location: z.string().min(1).describe("The location of the resource."),
    kind: peeringKind,
    sku: peeringSku.describe("The SKU that defines the tier and kind of the peering."),
    tags: tags.optional(),
    properties: z
      .object({
        peeringLocation: z.string().optional(),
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
    location: z.string().min(1).describe("The location of the resource."),
    tags: tags.optional(),
    properties: z
      .object({
        peeringServiceLocation: z.string().optional(),
        peeringServiceProvider: z.string().optional(),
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
        prefix: z.string().min(1).describe("Valid route prefix."),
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

const emptySchema = z.object({}).strict().describe("This operation takes no parameters.");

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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available API operations for peering resources.",
      ...endpoint("Operations_List"),
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listOperations()),
    },
    {
      name: "check_service_provider_availability",
      description:
        "Checks if the peering service provider is present within 1000 miles of the customer's location.",
      ...endpoint("CheckServiceProviderAvailability"),
      operationId: "CheckServiceProviderAvailability",
      inputSchema: z
        .object({
          subscriptionId,
          peeringServiceLocation: z.string().optional(),
          peeringServiceProvider: z.string().optional(),
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              peeringServiceLocation: z.string().optional(),
              peeringServiceProvider: z.string().optional(),
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<string> => {
            const payload: CheckServiceProviderAvailabilityInput = {
              peeringServiceLocation: parsed.peeringServiceLocation,
              peeringServiceProvider: parsed.peeringServiceProvider,
            };
            return client.checkServiceProviderAvailability(parsed.subscriptionId, payload, {
              apiVersion: parsed.apiVersion,
            });
          }
        ),
    },
    {
      name: "legacy_peerings_list",
      description:
        "Lists all of the legacy peerings under the given subscription matching the specified kind and location.",
      ...endpoint("LegacyPeerings_List"),
      operationId: "LegacyPeerings_List",
      inputSchema: z
        .object({
          subscriptionId,
          peeringLocation: z.string().min(1).describe("The location of the peering."),
          kind: peeringKind,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              peeringLocation: z.string().min(1),
              kind: peeringKind,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed) =>
            client.listLegacyPeerings(
              parsed.subscriptionId,
              { peeringLocation: parsed.peeringLocation, kind: parsed.kind as PeeringKind },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "peer_asns_list_by_subscription",
      description: "Lists all of the peer ASNs under the given subscription.",
      ...endpoint("PeerAsns_ListBySubscription"),
      operationId: "PeerAsns_ListBySubscription",
      inputSchema: z.object({ subscriptionId, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, apiVersion }).strict(),
          input,
          async (parsed) => client.listPeerAsns(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "peer_asns_get",
      description: "Gets the peer ASN with the specified name under the given subscription.",
      ...endpoint("PeerAsns_Get"),
      operationId: "PeerAsns_Get",
      inputSchema: z.object({ subscriptionId, peerAsnName, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, peerAsnName, apiVersion }).strict(),
          input,
          async (parsed) =>
            client.getPeerAsn(parsed.subscriptionId, parsed.peerAsnName, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "peer_asns_create_or_update",
      description:
        "Creates a new peer ASN or updates an existing peer ASN with the specified name under the given subscription.",
      ...endpoint("PeerAsns_CreateOrUpdate"),
      operationId: "PeerAsns_CreateOrUpdate",
      inputSchema: z
        .object({ subscriptionId, peerAsnName, peerAsn: peerAsnBody, apiVersion })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, peerAsnName, peerAsn: peerAsnBody, apiVersion }).strict(),
          input,
          async (parsed) =>
            client.createOrUpdatePeerAsn(
              parsed.subscriptionId,
              parsed.peerAsnName,
              parsed.peerAsn as PeerAsn,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "peer_asns_delete",
      description:
        "Deletes an existing peer ASN with the specified name under the given subscription.",
      ...endpoint("PeerAsns_Delete"),
      operationId: "PeerAsns_Delete",
      inputSchema: z.object({ subscriptionId, peerAsnName, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, peerAsnName, apiVersion }).strict(),
          input,
          async (parsed) => {
            await client.deletePeerAsn(parsed.subscriptionId, parsed.peerAsnName, {
              apiVersion: parsed.apiVersion,
            });
            return { deleted: true, peerAsnName: parsed.peerAsnName };
          }
        ),
    },
    {
      name: "peering_locations_list",
      description: "Lists all of the available peering locations for the specified kind of peering.",
      ...endpoint("PeeringLocations_List"),
      operationId: "PeeringLocations_List",
      inputSchema: z
        .object({
          subscriptionId,
          kind: peeringKind,
          directPeeringType: z.enum(["Edge", "Transit", "Cdn", "Internal"]).optional(),
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              kind: peeringKind,
              directPeeringType: z.enum(["Edge", "Transit", "Cdn", "Internal"]).optional(),
              apiVersion,
            })
            .strict(),
          input,
          async (parsed) =>
            client.listPeeringLocations(
              parsed.subscriptionId,
              { kind: parsed.kind as PeeringKind, directPeeringType: parsed.directPeeringType },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "peering_service_locations_list",
      description:
        "Lists all of the available peering service locations for the specified kind of peering.",
      ...endpoint("PeeringServiceLocations_List"),
      operationId: "PeeringServiceLocations_List",
      inputSchema: z.object({ subscriptionId, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, apiVersion }).strict(),
          input,
          async (parsed) =>
            client.listPeeringServiceLocations(parsed.subscriptionId, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "peering_service_providers_list",
      description:
        "Lists all of the available peering service locations for the specified kind of peering.",
      ...endpoint("PeeringServiceProviders_List"),
      operationId: "PeeringServiceProviders_List",
      inputSchema: z.object({ subscriptionId, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, apiVersion }).strict(),
          input,
          async (parsed) =>
            client.listPeeringServiceProviders(parsed.subscriptionId, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "peering_services_list_by_subscription",
      description: "Lists all of the peering services under the given subscription.",
      ...endpoint("PeeringServices_ListBySubscription"),
      operationId: "PeeringServices_ListBySubscription",
      inputSchema: z.object({ subscriptionId, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, apiVersion }).strict(),
          input,
          async (parsed) =>
            client.listPeeringServices(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "peerings_list_by_subscription",
      description: "Lists all of the peerings under the given subscription.",
      ...endpoint("Peerings_ListBySubscription"),
      operationId: "Peerings_ListBySubscription",
      inputSchema: z.object({ subscriptionId, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, apiVersion }).strict(),
          input,
          async (parsed) => client.listPeerings(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "peering_services_list_by_resource_group",
      description:
        "Lists all of the peering services under the given subscription and resource group.",
      ...endpoint("PeeringServices_ListByResourceGroup"),
      operationId: "PeeringServices_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, apiVersion }).strict(),
          input,
          async (parsed) =>
            client.listPeeringServicesByResourceGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "peering_services_get",
      description:
        "Gets an existing peering service with the specified name under the given subscription and resource group.",
      ...endpoint("PeeringServices_Get"),
      operationId: "PeeringServices_Get",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, peeringServiceName, apiVersion })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, peeringServiceName, apiVersion }).strict(),
          input,
          async (parsed) =>
            client.getPeeringService(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.peeringServiceName,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "peering_services_create_or_update",
      description:
        "Creates a new peering service or updates an existing peering with the specified name under the given subscription and resource group.",
      ...endpoint("PeeringServices_CreateOrUpdate"),
      operationId: "PeeringServices_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          peeringServiceName,
          peeringService: peeringServiceBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              peeringServiceName,
              peeringService: peeringServiceBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed) =>
            client.createOrUpdatePeeringService(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.peeringServiceName,
              parsed.peeringService as PeeringService,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "peering_services_update",
      description:
        "Updates tags for a peering service with the specified name under the given subscription and resource group.",
      ...endpoint("PeeringServices_Update"),
      operationId: "PeeringServices_Update",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          peeringServiceName,
          resourceTags: tagsBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              peeringServiceName,
              resourceTags: tagsBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed) =>
            client.updatePeeringService(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.peeringServiceName,
              parsed.resourceTags as ResourceTags,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "peering_services_delete",
      description:
        "Deletes an existing peering service with the specified name under the given subscription and resource group.",
      ...endpoint("PeeringServices_Delete"),
      operationId: "PeeringServices_Delete",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, peeringServiceName, apiVersion })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, peeringServiceName, apiVersion }).strict(),
          input,
          async (parsed) => {
            await client.deletePeeringService(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.peeringServiceName,
              { apiVersion: parsed.apiVersion }
            );
            return { deleted: true, peeringServiceName: parsed.peeringServiceName };
          }
        ),
    },
    {
      name: "prefixes_list_by_peering_service",
      description: "Lists the peerings prefix in the resource group.",
      ...endpoint("Prefixes_ListByPeeringService"),
      operationId: "Prefixes_ListByPeeringService",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, peeringServiceName, apiVersion })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, peeringServiceName, apiVersion }).strict(),
          input,
          async (parsed) =>
            client.listPrefixes(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.peeringServiceName,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "peering_service_prefixes_get",
      description: "Gets the peering service prefix.",
      ...endpoint("PeeringServicePrefixes_Get"),
      operationId: "PeeringServicePrefixes_Get",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          peeringServiceName,
          prefixName,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              peeringServiceName,
              prefixName,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed) =>
            client.getPrefix(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.peeringServiceName,
              parsed.prefixName,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "peering_service_prefixes_create_or_update",
      description: "Creates or updates the peering prefix.",
      ...endpoint("PeeringServicePrefixes_CreateOrUpdate"),
      operationId: "PeeringServicePrefixes_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          peeringServiceName,
          prefixName,
          prefix: prefixBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              peeringServiceName,
              prefixName,
              prefix: prefixBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed) =>
            client.createOrUpdatePrefix(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.peeringServiceName,
              parsed.prefixName,
              parsed.prefix as PeeringServicePrefix,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "peering_service_prefixes_delete",
      description: "Removes the peering prefix.",
      ...endpoint("PeeringServicePrefixes_Delete"),
      operationId: "PeeringServicePrefixes_Delete",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          peeringServiceName,
          prefixName,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              peeringServiceName,
              prefixName,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed) => {
            await client.deletePrefix(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.peeringServiceName,
              parsed.prefixName,
              { apiVersion: parsed.apiVersion }
            );
            return { deleted: true, prefixName: parsed.prefixName };
          }
        ),
    },
    {
      name: "peerings_list_by_resource_group",
      description: "Lists all of the peerings under the given subscription and resource group.",
      ...endpoint("Peerings_ListByResourceGroup"),
      operationId: "Peerings_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, apiVersion }).strict(),
          input,
          async (parsed) =>
            client.listPeeringsByResourceGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "peerings_get",
      description:
        "Gets an existing peering with the specified name under the given subscription and resource group.",
      ...endpoint("Peerings_Get"),
      operationId: "Peerings_Get",
      inputSchema: z.object({ subscriptionId, resourceGroupName, peeringName, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, peeringName, apiVersion }).strict(),
          input,
          async (parsed) =>
            client.getPeering(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.peeringName,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "peerings_create_or_update",
      description:
        "Creates a new peering or updates an existing peering with the specified name under the given subscription and resource group.",
      ...endpoint("Peerings_CreateOrUpdate"),
      operationId: "Peerings_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          peeringName,
          peering: peeringBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              peeringName,
              peering: peeringBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed) =>
            client.createOrUpdatePeering(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.peeringName,
              parsed.peering as Peering,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "peerings_update",
      description:
        "Updates tags for a peering with the specified name under the given subscription and resource group.",
      ...endpoint("Peerings_Update"),
      operationId: "Peerings_Update",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          peeringName,
          resourceTags: tagsBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              peeringName,
              resourceTags: tagsBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed) =>
            client.updatePeering(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.peeringName,
              parsed.resourceTags as ResourceTags,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "peerings_delete",
      description:
        "Deletes an existing peering with the specified name under the given subscription and resource group.",
      ...endpoint("Peerings_Delete"),
      operationId: "Peerings_Delete",
      inputSchema: z.object({ subscriptionId, resourceGroupName, peeringName, apiVersion }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, peeringName, apiVersion }).strict(),
          input,
          async (parsed) => {
            await client.deletePeering(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.peeringName,
              { apiVersion: parsed.apiVersion }
            );
            return { deleted: true, peeringName: parsed.peeringName };
          }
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
