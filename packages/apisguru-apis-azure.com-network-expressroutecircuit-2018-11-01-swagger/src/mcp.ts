import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitAuthorization,
  type ExpressRouteCircuitConnection,
  type ExpressRouteCircuitPeering,
} from "./client";
import { assertSafeJson, isPrototypeKey, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the ExpressRouteCircuit API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Longest accepted path parameter (matches the SDK validator). */
const MAX_PARAM_LENGTH = 256;

/** Longest accepted free-text string inside an MCP input. */
const MAX_TEXT_LENGTH = 65_536;

/** Deepest accepted MCP input structure. */
const MAX_INPUT_DEPTH = 16;

/** Largest accepted number of values inside an MCP input. */
const MAX_INPUT_NODES = 20_000;

/** Largest accepted number of tag entries. */
const MAX_TAGS = 128;

const paramName = (description: string): z.ZodString =>
  z.string().min(1).max(MAX_PARAM_LENGTH).describe(description);

const freeText = z.string().max(MAX_TEXT_LENGTH);

function safeTags(value: Record<string, string> | undefined): boolean {
  if (value === undefined) {
    return true;
  }
  const keys = Object.keys(value);
  return keys.length <= MAX_TAGS && keys.every((key) => !isPrototypeKey(key));
}

const tagsRecord = z
  .record(z.string().max(1024))
  .refine(safeTags, "tags must be bounded and free of prototype keys")
  .optional();

const subscriptionId = paramName("The Azure subscription identifier.");
const resourceGroupName = paramName("The name of the resource group.");
const circuitName = paramName("The name of the express route circuit.");
const authorizationName = paramName("The name of the authorization.");
const peeringName = paramName("The name of the peering.");
const connectionName = paramName("The name of the express route circuit connection.");
const devicePath = paramName("The path of the device.");

const tagsObject = z
  .object({
    tags: tagsRecord.describe("Resource tags."),
  })
  .strict();

const circuitBody = z
  .object({
    id: freeText.optional(),
    name: freeText.optional(),
    type: freeText.optional(),
    location: freeText.optional(),
    etag: freeText.optional(),
    tags: tagsRecord,
    sku: z
      .object({
        name: freeText.optional(),
        tier: z.enum(["Standard", "Premium", "Basic"]).optional(),
        family: z.enum(["UnlimitedData", "MeteredData"]).optional(),
      })
      .strict()
      .optional(),
    properties: z
      .object({
        allowClassicOperations: z.boolean().optional(),
        allowGlobalReach: z.boolean().optional(),
        bandwidthInGbps: z.number().optional(),
        circuitProvisioningState: freeText.optional(),
        gatewayManagerEtag: freeText.optional(),
        serviceProviderNotes: freeText.optional(),
        serviceKey: freeText.optional(),
        serviceProviderProvisioningState: z
          .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
          .optional(),
        serviceProviderProperties: z
          .object({
            bandwidthInMbps: z.number().int().optional(),
            peeringLocation: freeText.optional(),
            serviceProviderName: freeText.optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const authorizationBody = z
  .object({
    id: freeText.optional(),
    name: freeText.optional(),
    properties: z
      .object({
        authorizationKey: freeText.optional(),
        authorizationUseStatus: z.enum(["Available", "InUse"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const peeringBody = z
  .object({
    id: freeText.optional(),
    name: freeText.optional(),
    properties: z
      .object({
        azureASN: z.number().int().optional(),
        gatewayManagerEtag: freeText.optional(),
        peerASN: z.number().int().min(1).max(4294967295).optional(),
        peeringType: z.enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"]).optional(),
        primaryAzurePort: freeText.optional(),
        primaryPeerAddressPrefix: freeText.optional(),
        secondaryAzurePort: freeText.optional(),
        secondaryPeerAddressPrefix: freeText.optional(),
        sharedKey: freeText.optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
        vlanId: z.number().int().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const connectionBody = z
  .object({
    id: freeText.optional(),
    name: freeText.optional(),
    properties: z
      .object({
        addressPrefix: freeText.optional(),
        authorizationKey: freeText.optional(),
        expressRouteCircuitPeering: z.object({ id: freeText.optional() }).strict().optional(),
        peerExpressRouteCircuitPeering: z.object({ id: freeText.optional() }).strict().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertSafeJson(input, { maxDepth: MAX_INPUT_DEPTH, maxNodes: MAX_INPUT_NODES });
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
    return errorResult(new Error(detail));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

const CIRCUIT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}";

const defaultClient = new OrchidClient();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): McpTool[] {
  const tool = <Schema extends z.ZodTypeAny>(
    meta: { name: string; description: string; method: string; path: string; operationId: string },
    inputSchema: Schema,
    execute: (input: z.infer<Schema>, sdk: OrchidClient) => Promise<unknown>
  ): McpTool<Schema> => ({
    ...meta,
    inputSchema,
    handler: (input) => run(inputSchema, input, (parsed) => execute(parsed, client)),
  });

  const circuitScope = z.object({ subscriptionId, resourceGroupName, circuitName }).strict();
  const peeringScope = z.object({ subscriptionId, resourceGroupName, circuitName, peeringName }).strict();
  const connectionScope = z
    .object({ subscriptionId, resourceGroupName, circuitName, peeringName, connectionName })
    .strict();
  const deviceScope = z
    .object({ subscriptionId, resourceGroupName, circuitName, peeringName, devicePath })
    .strict();

  return [
    tool(
      {
        name: "express_route_circuits_list_all",
        description: "Gets all the express route circuits in a subscription.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
        operationId: "ExpressRouteCircuits_ListAll",
      },
      z.object({ subscriptionId }).strict(),
      (p, sdk) => sdk.circuits.listAll(p.subscriptionId)
    ),
    tool(
      {
        name: "express_route_service_providers_list",
        description: "Gets all the available express route service providers.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
        operationId: "ExpressRouteServiceProviders_List",
      },
      z.object({ subscriptionId }).strict(),
      (p, sdk) => sdk.serviceProviders.list(p.subscriptionId)
    ),
    tool(
      {
        name: "express_route_circuits_list",
        description: "Gets all the express route circuits in a resource group.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
        operationId: "ExpressRouteCircuits_List",
      },
      z.object({ subscriptionId, resourceGroupName }).strict(),
      (p, sdk) => sdk.circuits.list(p.subscriptionId, p.resourceGroupName)
    ),
    tool(
      {
        name: "express_route_circuits_delete",
        description: "Deletes the specified express route circuit.",
        method: "DELETE",
        path: CIRCUIT_PATH,
        operationId: "ExpressRouteCircuits_Delete",
      },
      circuitScope,
      (p, sdk) => sdk.circuits.delete(p.subscriptionId, p.resourceGroupName, p.circuitName)
    ),
    tool(
      {
        name: "express_route_circuits_get",
        description: "Gets information about the specified express route circuit.",
        method: "GET",
        path: CIRCUIT_PATH,
        operationId: "ExpressRouteCircuits_Get",
      },
      circuitScope,
      (p, sdk) => sdk.circuits.get(p.subscriptionId, p.resourceGroupName, p.circuitName)
    ),
    tool(
      {
        name: "express_route_circuits_update_tags",
        description: "Updates an express route circuit tags.",
        method: "PATCH",
        path: CIRCUIT_PATH,
        operationId: "ExpressRouteCircuits_UpdateTags",
      },
      z.object({ subscriptionId, resourceGroupName, circuitName, body: tagsObject }).strict(),
      (p, sdk) =>
        sdk.circuits.updateTags(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.body as unknown as ExpressRouteCircuit
        )
    ),
    tool(
      {
        name: "express_route_circuits_create_or_update",
        description: "Creates or updates an express route circuit.",
        method: "PUT",
        path: CIRCUIT_PATH,
        operationId: "ExpressRouteCircuits_CreateOrUpdate",
      },
      z.object({ subscriptionId, resourceGroupName, circuitName, body: circuitBody }).strict(),
      (p, sdk) =>
        sdk.circuits.createOrUpdate(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.body as unknown as ExpressRouteCircuit
        )
    ),
    tool(
      {
        name: "express_route_circuit_authorizations_list",
        description: "Gets all authorizations in an express route circuit.",
        method: "GET",
        path: `${CIRCUIT_PATH}/authorizations`,
        operationId: "ExpressRouteCircuitAuthorizations_List",
      },
      circuitScope,
      (p, sdk) => sdk.authorizations.list(p.subscriptionId, p.resourceGroupName, p.circuitName)
    ),
    tool(
      {
        name: "express_route_circuit_authorizations_delete",
        description: "Deletes the specified authorization from the specified express route circuit.",
        method: "DELETE",
        path: `${CIRCUIT_PATH}/authorizations/{authorizationName}`,
        operationId: "ExpressRouteCircuitAuthorizations_Delete",
      },
      z.object({ subscriptionId, resourceGroupName, circuitName, authorizationName }).strict(),
      (p, sdk) => sdk.authorizations.delete(p.subscriptionId, p.resourceGroupName, p.circuitName, p.authorizationName)
    ),
    tool(
      {
        name: "express_route_circuit_authorizations_get",
        description: "Gets the specified authorization from the specified express route circuit.",
        method: "GET",
        path: `${CIRCUIT_PATH}/authorizations/{authorizationName}`,
        operationId: "ExpressRouteCircuitAuthorizations_Get",
      },
      z.object({ subscriptionId, resourceGroupName, circuitName, authorizationName }).strict(),
      (p, sdk) => sdk.authorizations.get(p.subscriptionId, p.resourceGroupName, p.circuitName, p.authorizationName)
    ),
    tool(
      {
        name: "express_route_circuit_authorizations_create_or_update",
        description: "Creates or updates an authorization in the specified express route circuit.",
        method: "PUT",
        path: `${CIRCUIT_PATH}/authorizations/{authorizationName}`,
        operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      },
      z.object({ subscriptionId, resourceGroupName, circuitName, authorizationName, body: authorizationBody })
        .strict(),
      (p, sdk) =>
        sdk.authorizations.createOrUpdate(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.authorizationName,
          p.body as unknown as ExpressRouteCircuitAuthorization
        )
    ),
    tool(
      {
        name: "express_route_circuit_peerings_list",
        description: "Gets all peerings in a specified express route circuit.",
        method: "GET",
        path: `${CIRCUIT_PATH}/peerings`,
        operationId: "ExpressRouteCircuitPeerings_List",
      },
      circuitScope,
      (p, sdk) => sdk.peerings.list(p.subscriptionId, p.resourceGroupName, p.circuitName)
    ),
    tool(
      {
        name: "express_route_circuit_peerings_delete",
        description: "Deletes the specified peering from the specified express route circuit.",
        method: "DELETE",
        path: `${CIRCUIT_PATH}/peerings/{peeringName}`,
        operationId: "ExpressRouteCircuitPeerings_Delete",
      },
      peeringScope,
      (p, sdk) => sdk.peerings.delete(p.subscriptionId, p.resourceGroupName, p.circuitName, p.peeringName)
    ),
    tool(
      {
        name: "express_route_circuit_peerings_get",
        description: "Gets the specified peering for the express route circuit.",
        method: "GET",
        path: `${CIRCUIT_PATH}/peerings/{peeringName}`,
        operationId: "ExpressRouteCircuitPeerings_Get",
      },
      peeringScope,
      (p, sdk) => sdk.peerings.get(p.subscriptionId, p.resourceGroupName, p.circuitName, p.peeringName)
    ),
    tool(
      {
        name: "express_route_circuit_peerings_create_or_update",
        description: "Creates or updates a peering in the specified express route circuits.",
        method: "PUT",
        path: `${CIRCUIT_PATH}/peerings/{peeringName}`,
        operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      },
      z.object({ subscriptionId, resourceGroupName, circuitName, peeringName, body: peeringBody }).strict(),
      (p, sdk) =>
        sdk.peerings.createOrUpdate(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.peeringName,
          p.body as unknown as ExpressRouteCircuitPeering
        )
    ),
    tool(
      {
        name: "express_route_circuits_list_arp_table",
        description:
          "Gets the currently advertised ARP table associated with the express route circuit in a resource group.",
        method: "POST",
        path: `${CIRCUIT_PATH}/peerings/{peeringName}/arpTables/{devicePath}`,
        operationId: "ExpressRouteCircuits_ListArpTable",
      },
      deviceScope,
      (p, sdk) =>
        sdk.circuits.listArpTable(p.subscriptionId, p.resourceGroupName, p.circuitName, p.peeringName, p.devicePath)
    ),
    tool(
      {
        name: "express_route_circuit_connections_list",
        description: "Gets all global reach connections associated with a private peering in an express route circuit.",
        method: "GET",
        path: `${CIRCUIT_PATH}/peerings/{peeringName}/connections`,
        operationId: "ExpressRouteCircuitConnections_List",
      },
      peeringScope,
      (p, sdk) => sdk.connections.list(p.subscriptionId, p.resourceGroupName, p.circuitName, p.peeringName)
    ),
    tool(
      {
        name: "express_route_circuit_connections_delete",
        description: "Deletes the specified Express Route Circuit Connection from the specified express route circuit.",
        method: "DELETE",
        path: `${CIRCUIT_PATH}/peerings/{peeringName}/connections/{connectionName}`,
        operationId: "ExpressRouteCircuitConnections_Delete",
      },
      connectionScope,
      (p, sdk) =>
        sdk.connections.delete(p.subscriptionId, p.resourceGroupName, p.circuitName, p.peeringName, p.connectionName)
    ),
    tool(
      {
        name: "express_route_circuit_connections_get",
        description: "Gets the specified Express Route Circuit Connection from the specified express route circuit.",
        method: "GET",
        path: `${CIRCUIT_PATH}/peerings/{peeringName}/connections/{connectionName}`,
        operationId: "ExpressRouteCircuitConnections_Get",
      },
      connectionScope,
      (p, sdk) =>
        sdk.connections.get(p.subscriptionId, p.resourceGroupName, p.circuitName, p.peeringName, p.connectionName)
    ),
    tool(
      {
        name: "express_route_circuit_connections_create_or_update",
        description: "Creates or updates a Express Route Circuit Connection in the specified express route circuits.",
        method: "PUT",
        path: `${CIRCUIT_PATH}/peerings/{peeringName}/connections/{connectionName}`,
        operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
      },
      z
        .object({ subscriptionId, resourceGroupName, circuitName, peeringName, connectionName, body: connectionBody })
        .strict(),
      (p, sdk) =>
        sdk.connections.createOrUpdate(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.peeringName,
          p.connectionName,
          p.body as unknown as ExpressRouteCircuitConnection
        )
    ),
    tool(
      {
        name: "express_route_circuits_list_routes_table",
        description:
          "Gets the currently advertised routes table associated with the express route circuit in a resource group.",
        method: "POST",
        path: `${CIRCUIT_PATH}/peerings/{peeringName}/routeTables/{devicePath}`,
        operationId: "ExpressRouteCircuits_ListRoutesTable",
      },
      deviceScope,
      (p, sdk) =>
        sdk.circuits.listRoutesTable(p.subscriptionId, p.resourceGroupName, p.circuitName, p.peeringName, p.devicePath)
    ),
    tool(
      {
        name: "express_route_circuits_list_routes_table_summary",
        description:
          "Gets the currently advertised routes table summary associated with the express route circuit in a resource group.",
        method: "POST",
        path: `${CIRCUIT_PATH}/peerings/{peeringName}/routeTablesSummary/{devicePath}`,
        operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      },
      deviceScope,
      (p, sdk) =>
        sdk.circuits.listRoutesTableSummary(
          p.subscriptionId,
          p.resourceGroupName,
          p.circuitName,
          p.peeringName,
          p.devicePath
        )
    ),
    tool(
      {
        name: "express_route_circuits_get_peering_stats",
        description: "Gets all stats from an express route circuit in a resource group.",
        method: "GET",
        path: `${CIRCUIT_PATH}/peerings/{peeringName}/stats`,
        operationId: "ExpressRouteCircuits_GetPeeringStats",
      },
      peeringScope,
      (p, sdk) => sdk.peerings.getStats(p.subscriptionId, p.resourceGroupName, p.circuitName, p.peeringName)
    ),
    tool(
      {
        name: "express_route_circuits_get_stats",
        description: "Gets all the stats from an express route circuit in a resource group.",
        method: "GET",
        path: `${CIRCUIT_PATH}/stats`,
        operationId: "ExpressRouteCircuits_GetStats",
      },
      circuitScope,
      (p, sdk) => sdk.circuits.getStats(p.subscriptionId, p.resourceGroupName, p.circuitName)
    ),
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
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(defaultClient);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(defaultClient);

export type { ClientOptions };
