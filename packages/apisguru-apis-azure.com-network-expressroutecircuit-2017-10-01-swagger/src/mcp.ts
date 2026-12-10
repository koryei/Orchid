import { z } from "zod";
import { ApiError, OrchidClient, PATHS, type ClientOptions, type RequestOptions } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscription = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription");

const resourceGroup = z.string().min(1).describe("The name of the resource group");
const circuitName = z.string().min(1).describe("The name of the express route circuit");
const authorizationName = z.string().min(1).describe("The name of the authorization");
const peeringName = z.string().min(1).describe("The name of the peering");
const devicePath = z.string().min(1).describe("The path of the device");
const body = z
  .record(z.string(), z.unknown())
  .describe("JSON request body matching the OpenAPI schema of the operation");

const listAllSchema = z.object({ subscription }).strict();
const serviceProvidersSchema = z.object({ subscription }).strict();
const listByResourceGroupSchema = z.object({ resourceGroup, subscription }).strict();
const circuitOnlySchema = z.object({ resourceGroup, circuitName, subscription }).strict();
const circuitBodySchema = z.object({ resourceGroup, circuitName, body, subscription }).strict();
const authorizationsListSchema = z.object({ resourceGroup, circuitName, subscription }).strict();
const authorizationOnlySchema = z
  .object({ resourceGroup, circuitName, authorizationName, subscription })
  .strict();
const authorizationBodySchema = z
  .object({ resourceGroup, circuitName, authorizationName, body, subscription })
  .strict();
const peeringsListSchema = z.object({ resourceGroup, circuitName, subscription }).strict();
const peeringOnlySchema = z.object({ resourceGroup, circuitName, peeringName, subscription }).strict();
const peeringBodySchema = z.object({ resourceGroup, circuitName, peeringName, body, subscription }).strict();
const deviceSchema = z.object({ resourceGroup, circuitName, peeringName, devicePath, subscription }).strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

function callOptions(parsed: { subscription?: string }): RequestOptions {
  return parsed.subscription === undefined ? {} : { subscriptionId: parsed.subscription };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "express_route_circuits_list_all",
      description: "Gets all the express route circuits in a subscription from GET on the circuits collection.",
      method: "GET",
      path: PATHS.circuitsAll,
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: listAllSchema,
      handler: (input) => run(listAllSchema, input, (p) => client.listAll(callOptions(p))),
    },
    {
      name: "express_route_service_providers_list",
      description: "Gets all the available express route service providers.",
      method: "GET",
      path: PATHS.serviceProviders,
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: serviceProvidersSchema,
      handler: (input) => run(serviceProvidersSchema, input, (p) => client.listServiceProviders(callOptions(p))),
    },
    {
      name: "express_route_circuits_list",
      description: "Gets all the express route circuits in a resource group.",
      method: "GET",
      path: PATHS.circuits,
      operationId: "ExpressRouteCircuits_List",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, (p) => client.listByResourceGroup(p.resourceGroup, callOptions(p))),
    },
    {
      name: "express_route_circuits_delete",
      description: "Deletes the specified express route circuit.",
      method: "DELETE",
      path: PATHS.circuit,
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: circuitOnlySchema,
      handler: (input) =>
        run(circuitOnlySchema, input, (p) =>
          client.deleteCircuit(p.resourceGroup, p.circuitName, callOptions(p))
        ),
    },
    {
      name: "express_route_circuits_get",
      description: "Gets information about the specified express route circuit.",
      method: "GET",
      path: PATHS.circuit,
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: circuitOnlySchema,
      handler: (input) =>
        run(circuitOnlySchema, input, (p) => client.getCircuit(p.resourceGroup, p.circuitName, callOptions(p))),
    },
    {
      name: "express_route_circuits_update_tags",
      description: "Updates an express route circuit tags.",
      method: "PATCH",
      path: PATHS.circuit,
      operationId: "ExpressRouteCircuits_UpdateTags",
      inputSchema: circuitBodySchema,
      handler: (input) =>
        run(circuitBodySchema, input, (p) =>
          client.updateCircuitTags(p.resourceGroup, p.circuitName, p.body, callOptions(p))
        ),
    },
    {
      name: "express_route_circuits_create_or_update",
      description: "Creates or updates an express route circuit.",
      method: "PUT",
      path: PATHS.circuit,
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: circuitBodySchema,
      handler: (input) =>
        run(circuitBodySchema, input, (p) =>
          client.createOrUpdateCircuit(p.resourceGroup, p.circuitName, p.body, callOptions(p))
        ),
    },
    {
      name: "express_route_circuit_authorizations_list",
      description: "Gets all authorizations in an express route circuit.",
      method: "GET",
      path: PATHS.authorizations,
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: authorizationsListSchema,
      handler: (input) =>
        run(authorizationsListSchema, input, (p) =>
          client.listAuthorizations(p.resourceGroup, p.circuitName, callOptions(p))
        ),
    },
    {
      name: "express_route_circuit_authorizations_delete",
      description: "Deletes the specified authorization from the specified express route circuit.",
      method: "DELETE",
      path: PATHS.authorization,
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: authorizationOnlySchema,
      handler: (input) =>
        run(authorizationOnlySchema, input, (p) =>
          client.deleteAuthorization(p.resourceGroup, p.circuitName, p.authorizationName, callOptions(p))
        ),
    },
    {
      name: "express_route_circuit_authorizations_get",
      description: "Gets the specified authorization from the specified express route circuit.",
      method: "GET",
      path: PATHS.authorization,
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: authorizationOnlySchema,
      handler: (input) =>
        run(authorizationOnlySchema, input, (p) =>
          client.getAuthorization(p.resourceGroup, p.circuitName, p.authorizationName, callOptions(p))
        ),
    },
    {
      name: "express_route_circuit_authorizations_create_or_update",
      description: "Creates or updates an authorization in the specified express route circuit.",
      method: "PUT",
      path: PATHS.authorization,
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: authorizationBodySchema,
      handler: (input) =>
        run(authorizationBodySchema, input, (p) =>
          client.createOrUpdateAuthorization(
            p.resourceGroup,
            p.circuitName,
            p.authorizationName,
            p.body,
            callOptions(p)
          )
        ),
    },
    {
      name: "express_route_circuit_peerings_list",
      description: "Gets all peerings in a specified express route circuit.",
      method: "GET",
      path: PATHS.peerings,
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: peeringsListSchema,
      handler: (input) =>
        run(peeringsListSchema, input, (p) => client.listPeerings(p.resourceGroup, p.circuitName, callOptions(p))),
    },
    {
      name: "express_route_circuit_peerings_delete",
      description: "Deletes the specified peering from the specified express route circuit.",
      method: "DELETE",
      path: PATHS.peering,
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: peeringOnlySchema,
      handler: (input) =>
        run(peeringOnlySchema, input, (p) =>
          client.deletePeering(p.resourceGroup, p.circuitName, p.peeringName, callOptions(p))
        ),
    },
    {
      name: "express_route_circuit_peerings_get",
      description: "Gets the specified peering from the specified express route circuit.",
      method: "GET",
      path: PATHS.peering,
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: peeringOnlySchema,
      handler: (input) =>
        run(peeringOnlySchema, input, (p) => client.getPeering(p.resourceGroup, p.circuitName, p.peeringName, callOptions(p))),
    },
    {
      name: "express_route_circuit_peerings_create_or_update",
      description: "Creates or updates a peering in the specified express route circuit.",
      method: "PUT",
      path: PATHS.peering,
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: peeringBodySchema,
      handler: (input) =>
        run(peeringBodySchema, input, (p) =>
          client.createOrUpdatePeering(p.resourceGroup, p.circuitName, p.peeringName, p.body, callOptions(p))
        ),
    },
    {
      name: "express_route_circuits_list_arp_table",
      description: "Gets the currently advertised ARP table associated with the express route circuit.",
      method: "POST",
      path: `${PATHS.peering}/arpTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: deviceSchema,
      handler: (input) =>
        run(deviceSchema, input, (p) =>
          client.listArpTable(p.resourceGroup, p.circuitName, p.peeringName, p.devicePath, callOptions(p))
        ),
    },
    {
      name: "express_route_circuits_list_routes_table",
      description: "Gets the currently advertised routes table associated with the express route circuit.",
      method: "POST",
      path: `${PATHS.peering}/routeTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: deviceSchema,
      handler: (input) =>
        run(deviceSchema, input, (p) =>
          client.listRoutesTable(p.resourceGroup, p.circuitName, p.peeringName, p.devicePath, callOptions(p))
        ),
    },
    {
      name: "express_route_circuits_list_routes_table_summary",
      description: "Gets the currently advertised routes table summary associated with the express route circuit.",
      method: "POST",
      path: `${PATHS.peering}/routeTablesSummary/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: deviceSchema,
      handler: (input) =>
        run(deviceSchema, input, (p) =>
          client.listRoutesTableSummary(p.resourceGroup, p.circuitName, p.peeringName, p.devicePath, callOptions(p))
        ),
    },
    {
      name: "express_route_circuits_get_peering_stats",
      description: "Gets all stats from an express route circuit peering in a resource group.",
      method: "GET",
      path: `${PATHS.peering}/stats`,
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: peeringOnlySchema,
      handler: (input) =>
        run(peeringOnlySchema, input, (p) =>
          client.getPeeringStats(p.resourceGroup, p.circuitName, p.peeringName, callOptions(p))
        ),
    },
    {
      name: "express_route_circuits_get_stats",
      description: "Gets all the stats from an express route circuit in a resource group.",
      method: "GET",
      path: `${PATHS.circuit}/stats`,
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: circuitOnlySchema,
      handler: (input) =>
        run(circuitOnlySchema, input, (p) => client.getStats(p.resourceGroup, p.circuitName, callOptions(p))),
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

export type { ClientOptions };
