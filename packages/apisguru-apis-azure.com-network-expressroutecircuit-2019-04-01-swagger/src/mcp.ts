import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitAuthorization,
  type ExpressRouteCircuitConnection,
  type ExpressRouteCircuitPeering,
  type ExpressRouteCircuitStats,
  type ExpressRouteServiceProvider,
  type ListResult,
  type PeerExpressRouteCircuitConnection,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the ExpressRouteCircuit API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the subscription configured on the client");

const rgFields = {
  subscriptionId,
  resourceGroupName: z.string().min(1).describe("Name of the Azure resource group"),
};
const circuitFields = {
  ...rgFields,
  circuitName: z.string().min(1).describe("Name of the express route circuit"),
};
const peeringFields = {
  ...circuitFields,
  peeringName: z.string().min(1).describe("Name of the express route circuit peering"),
};
const connectionFields = {
  ...peeringFields,
  connectionName: z.string().min(1).describe("Name of the express route circuit connection"),
};
const deviceFields = {
  ...peeringFields,
  devicePath: z.string().min(1).describe("Device path identifier used by the diagnostic call"),
};

const subscriptionSchema = z.object({ subscriptionId }).strict();
const rgSchema = z.object(rgFields).strict();
const circuitSchema = z.object(circuitFields).strict();
const authorizationSchema = z
  .object({ ...circuitFields, authorizationName: z.string().min(1).describe("Name of the authorization") })
  .strict();
const peeringSchema = z.object(peeringFields).strict();
const connectionSchema = z.object(connectionFields).strict();
const deviceSchema = z.object(deviceFields).strict();
const tagsSchema = z
  .object({
    ...circuitFields,
    tags: z.record(z.string()).optional().describe("Resource tags to merge onto the circuit"),
  })
  .strict();

const resourceBody = z
  .object({
    location: z.string().optional().describe("Azure region of the resource"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z.record(z.unknown()).optional().describe("Resource-specific properties"),
    sku: z.record(z.unknown()).optional().describe("SKU of the express route circuit"),
  })
  .strict();

const nestedResourceBody = z
  .object({
    properties: z.record(z.unknown()).optional().describe("Resource-specific properties"),
  })
  .strict();

const circuitBodySchema = z.object({ ...circuitFields, body: resourceBody.optional() }).strict();
const authorizationBodySchema = z
  .object({ ...circuitFields, authorizationName: z.string().min(1), body: nestedResourceBody.optional() })
  .strict();
const peeringBodySchema = z.object({ ...peeringFields, body: nestedResourceBody.optional() }).strict();
const connectionBodySchema = z.object({ ...connectionFields, body: nestedResourceBody.optional() }).strict();

function endpointOf(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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

/** Bind a Zod-validated MCP tool to one SDK client and one OpenAPI operation. */
function defineTool<S extends z.ZodTypeAny>(
  client: OrchidClient,
  operationId: string,
  name: string,
  description: string,
  inputSchema: S,
  execute: (c: OrchidClient, input: z.output<S>) => Promise<unknown>
): McpTool<S> {
  const endpoint = endpointOf(operationId);
  return {
    name,
    description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(`Invalid input: ${parsed.error.message}`));
      }
      try {
        return textResult(await execute(client, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tool = <S extends z.ZodTypeAny>(
    operationId: string,
    name: string,
    description: string,
    inputSchema: S,
    execute: (c: OrchidClient, input: z.output<S>) => Promise<unknown>
  ): McpTool<S> => defineTool(client, operationId, name, description, inputSchema, execute);

  return [
    tool(
      "ExpressRouteCircuits_ListAll",
      "express_route_circuits_list_all",
      "List every express route circuit in the subscription.",
      subscriptionSchema,
      (c, i): Promise<ListResult<ExpressRouteCircuit>> => c.expressRouteCircuitsListAll(i)
    ),
    tool(
      "ExpressRouteServiceProviders_List",
      "express_route_service_providers_list",
      "List the available express route service providers.",
      subscriptionSchema,
      (c, i): Promise<ListResult<ExpressRouteServiceProvider>> => c.expressRouteServiceProvidersList(i)
    ),
    tool(
      "ExpressRouteCircuits_List",
      "express_route_circuits_list",
      "List every express route circuit in a resource group.",
      rgSchema,
      (c, i): Promise<ListResult<ExpressRouteCircuit>> => c.expressRouteCircuitsList(i)
    ),
    tool(
      "ExpressRouteCircuits_Delete",
      "express_route_circuits_delete",
      "Delete an express route circuit.",
      circuitSchema,
      (c, i): Promise<void> => c.expressRouteCircuitsDelete(i)
    ),
    tool(
      "ExpressRouteCircuits_Get",
      "express_route_circuits_get",
      "Get an express route circuit by name.",
      circuitSchema,
      (c, i): Promise<ExpressRouteCircuit> => c.expressRouteCircuitsGet(i)
    ),
    tool(
      "ExpressRouteCircuits_UpdateTags",
      "express_route_circuits_update_tags",
      "Update the tags of an express route circuit.",
      tagsSchema,
      (c, i): Promise<ExpressRouteCircuit> => c.expressRouteCircuitsUpdateTags(i)
    ),
    tool(
      "ExpressRouteCircuits_CreateOrUpdate",
      "express_route_circuits_create_or_update",
      "Create or update an express route circuit.",
      circuitBodySchema,
      (c, i): Promise<ExpressRouteCircuit> => c.expressRouteCircuitsCreateOrUpdate(i, i.body ?? {})
    ),
    tool(
      "ExpressRouteCircuitAuthorizations_List",
      "express_route_circuit_authorizations_list",
      "List all authorizations of an express route circuit.",
      circuitSchema,
      (c, i): Promise<ListResult<ExpressRouteCircuitAuthorization>> =>
        c.expressRouteCircuitAuthorizationsList(i)
    ),
    tool(
      "ExpressRouteCircuitAuthorizations_Delete",
      "express_route_circuit_authorizations_delete",
      "Delete an authorization from an express route circuit.",
      authorizationSchema,
      (c, i): Promise<void> => c.expressRouteCircuitAuthorizationsDelete(i)
    ),
    tool(
      "ExpressRouteCircuitAuthorizations_Get",
      "express_route_circuit_authorizations_get",
      "Get one authorization of an express route circuit.",
      authorizationSchema,
      (c, i): Promise<ExpressRouteCircuitAuthorization> => c.expressRouteCircuitAuthorizationsGet(i)
    ),
    tool(
      "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      "express_route_circuit_authorizations_create_or_update",
      "Create or update an authorization on an express route circuit.",
      authorizationBodySchema,
      (c, i): Promise<ExpressRouteCircuitAuthorization> =>
        c.expressRouteCircuitAuthorizationsCreateOrUpdate(i, i.body ?? {})
    ),
    tool(
      "ExpressRouteCircuitPeerings_List",
      "express_route_circuit_peerings_list",
      "List all peerings of an express route circuit.",
      circuitSchema,
      (c, i): Promise<ListResult<ExpressRouteCircuitPeering>> => c.expressRouteCircuitPeeringsList(i)
    ),
    tool(
      "ExpressRouteCircuitPeerings_Delete",
      "express_route_circuit_peerings_delete",
      "Delete a peering from an express route circuit.",
      peeringSchema,
      (c, i): Promise<void> => c.expressRouteCircuitPeeringsDelete(i)
    ),
    tool(
      "ExpressRouteCircuitPeerings_Get",
      "express_route_circuit_peerings_get",
      "Get one peering of an express route circuit.",
      peeringSchema,
      (c, i): Promise<ExpressRouteCircuitPeering> => c.expressRouteCircuitPeeringsGet(i)
    ),
    tool(
      "ExpressRouteCircuitPeerings_CreateOrUpdate",
      "express_route_circuit_peerings_create_or_update",
      "Create or update a peering on an express route circuit.",
      peeringBodySchema,
      (c, i): Promise<ExpressRouteCircuitPeering> =>
        c.expressRouteCircuitPeeringsCreateOrUpdate(i, i.body ?? {})
    ),
    tool(
      "ExpressRouteCircuits_ListArpTable",
      "express_route_circuits_list_arp_table",
      "Get the advertised ARP table of a peering on an express route circuit.",
      deviceSchema,
      (c, i) => c.expressRouteCircuitsListArpTable(i)
    ),
    tool(
      "ExpressRouteCircuitConnections_List",
      "express_route_circuit_connections_list",
      "List the global reach connections of a peering on an express route circuit.",
      peeringSchema,
      (c, i): Promise<ListResult<ExpressRouteCircuitConnection>> =>
        c.expressRouteCircuitConnectionsList(i)
    ),
    tool(
      "ExpressRouteCircuitConnections_Delete",
      "express_route_circuit_connections_delete",
      "Delete an express route circuit connection.",
      connectionSchema,
      (c, i): Promise<void> => c.expressRouteCircuitConnectionsDelete(i)
    ),
    tool(
      "ExpressRouteCircuitConnections_Get",
      "express_route_circuit_connections_get",
      "Get an express route circuit connection.",
      connectionSchema,
      (c, i): Promise<ExpressRouteCircuitConnection> => c.expressRouteCircuitConnectionsGet(i)
    ),
    tool(
      "ExpressRouteCircuitConnections_CreateOrUpdate",
      "express_route_circuit_connections_create_or_update",
      "Create or update an express route circuit connection.",
      connectionBodySchema,
      (c, i): Promise<ExpressRouteCircuitConnection> =>
        c.expressRouteCircuitConnectionsCreateOrUpdate(i, i.body ?? {})
    ),
    tool(
      "PeerExpressRouteCircuitConnections_List",
      "peer_express_route_circuit_connections_list",
      "List the peer express route circuit connections of a peering.",
      peeringSchema,
      (c, i): Promise<ListResult<PeerExpressRouteCircuitConnection>> =>
        c.peerExpressRouteCircuitConnectionsList(i)
    ),
    tool(
      "PeerExpressRouteCircuitConnections_Get",
      "peer_express_route_circuit_connections_get",
      "Get one peer express route circuit connection.",
      connectionSchema,
      (c, i): Promise<PeerExpressRouteCircuitConnection> =>
        c.peerExpressRouteCircuitConnectionsGet(i)
    ),
    tool(
      "ExpressRouteCircuits_ListRoutesTable",
      "express_route_circuits_list_routes_table",
      "Get the advertised routes table of a peering on an express route circuit.",
      deviceSchema,
      (c, i) => c.expressRouteCircuitsListRoutesTable(i)
    ),
    tool(
      "ExpressRouteCircuits_ListRoutesTableSummary",
      "express_route_circuits_list_routes_table_summary",
      "Get the advertised routes table summary of a peering on an express route circuit.",
      deviceSchema,
      (c, i) => c.expressRouteCircuitsListRoutesTableSummary(i)
    ),
    tool(
      "ExpressRouteCircuits_GetPeeringStats",
      "express_route_circuits_get_peering_stats",
      "Get traffic statistics of a peering on an express route circuit.",
      peeringSchema,
      (c, i): Promise<ExpressRouteCircuitStats> => c.expressRouteCircuitsGetPeeringStats(i)
    ),
    tool(
      "ExpressRouteCircuits_GetStats",
      "express_route_circuits_get_stats",
      "Get traffic statistics of an express route circuit.",
      circuitSchema,
      (c, i): Promise<ExpressRouteCircuitStats> => c.expressRouteCircuitsGetStats(i)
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
