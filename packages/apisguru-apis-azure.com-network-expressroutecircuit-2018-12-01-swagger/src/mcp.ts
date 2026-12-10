import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const PROVIDERS = "/providers/Microsoft.Network";
const ALL_CIRCUITS = `${SUBSCRIPTIONS}${PROVIDERS}/expressRouteCircuits`;
const SERVICE_PROVIDERS = `${SUBSCRIPTIONS}${PROVIDERS}/expressRouteServiceProviders`;
const CIRCUITS = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}${PROVIDERS}/expressRouteCircuits`;
const CIRCUIT = `${CIRCUITS}/{circuitName}`;
const AUTHORIZATIONS = `${CIRCUIT}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationName}`;
const PEERINGS = `${CIRCUIT}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;
const CONNECTIONS = `${PEERING}/connections`;
const CONNECTION = `${CONNECTIONS}/{connectionName}`;
const PEER_CONNECTIONS = `${PEERING}/peerConnections`;
const PEER_CONNECTION = `${PEER_CONNECTIONS}/{connectionName}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const circuitName = z.string().min(1).describe("The name of the express route circuit.");
const authorizationName = z.string().min(1).describe("The name of the authorization.");
const peeringName = z.string().min(1).describe("The name of the peering.");
const connectionName = z.string().min(1).describe("The name of the express route circuit connection.");
const devicePath = z.string().min(1).describe("The path of the device.");
const body = z
  .record(z.string(), z.unknown())
  .describe("Azure resource payload sent as the JSON request body.");

type ParamShape = Record<string, z.ZodTypeAny>;

interface ToolSeed {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly description: string;
  readonly params: ParamShape;
  readonly hasBody?: boolean;
}

const SUB: ParamShape = { subscriptionId };
const GROUP: ParamShape = { subscriptionId, resourceGroupName };
const CIRCUIT_PARAMS: ParamShape = { subscriptionId, resourceGroupName, circuitName };
const AUTH_PARAMS: ParamShape = { ...CIRCUIT_PARAMS, authorizationName };
const PEERING_PARAMS: ParamShape = { ...CIRCUIT_PARAMS, peeringName };
const CONNECTION_PARAMS: ParamShape = { ...PEERING_PARAMS, connectionName };
const DEVICE_PARAMS: ParamShape = { ...PEERING_PARAMS, devicePath };

const TOOL_SEEDS: readonly ToolSeed[] = [
  {
    method: "GET",
    path: ALL_CIRCUITS,
    operationId: "ExpressRouteCircuits_ListAll",
    description: "Gets all the express route circuits in a subscription.",
    params: SUB,
  },
  {
    method: "GET",
    path: SERVICE_PROVIDERS,
    operationId: "ExpressRouteServiceProviders_List",
    description: "Gets all the available express route service providers.",
    params: SUB,
  },
  {
    method: "GET",
    path: CIRCUITS,
    operationId: "ExpressRouteCircuits_List",
    description: "Gets all the express route circuits in a resource group.",
    params: GROUP,
  },
  {
    method: "DELETE",
    path: CIRCUIT,
    operationId: "ExpressRouteCircuits_Delete",
    description: "Deletes the specified express route circuit.",
    params: CIRCUIT_PARAMS,
  },
  {
    method: "GET",
    path: CIRCUIT,
    operationId: "ExpressRouteCircuits_Get",
    description: "Gets information about the specified express route circuit.",
    params: CIRCUIT_PARAMS,
  },
  {
    method: "PATCH",
    path: CIRCUIT,
    operationId: "ExpressRouteCircuits_UpdateTags",
    description: "Updates an express route circuit tags.",
    params: CIRCUIT_PARAMS,
    hasBody: true,
  },
  {
    method: "PUT",
    path: CIRCUIT,
    operationId: "ExpressRouteCircuits_CreateOrUpdate",
    description: "Creates or updates an express route circuit.",
    params: CIRCUIT_PARAMS,
    hasBody: true,
  },
  {
    method: "GET",
    path: AUTHORIZATIONS,
    operationId: "ExpressRouteCircuitAuthorizations_List",
    description: "Gets all authorizations in an express route circuit.",
    params: CIRCUIT_PARAMS,
  },
  {
    method: "DELETE",
    path: AUTHORIZATION,
    operationId: "ExpressRouteCircuitAuthorizations_Delete",
    description: "Deletes the specified authorization from the specified express route circuit.",
    params: AUTH_PARAMS,
  },
  {
    method: "GET",
    path: AUTHORIZATION,
    operationId: "ExpressRouteCircuitAuthorizations_Get",
    description: "Gets the specified authorization from the specified express route circuit.",
    params: AUTH_PARAMS,
  },
  {
    method: "PUT",
    path: AUTHORIZATION,
    operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
    description: "Creates or updates an authorization in the specified express route circuit.",
    params: AUTH_PARAMS,
    hasBody: true,
  },
  {
    method: "GET",
    path: PEERINGS,
    operationId: "ExpressRouteCircuitPeerings_List",
    description: "Gets all peerings in a specified express route circuit.",
    params: CIRCUIT_PARAMS,
  },
  {
    method: "DELETE",
    path: PEERING,
    operationId: "ExpressRouteCircuitPeerings_Delete",
    description: "Deletes the specified peering from the specified express route circuit.",
    params: PEERING_PARAMS,
  },
  {
    method: "GET",
    path: PEERING,
    operationId: "ExpressRouteCircuitPeerings_Get",
    description: "Gets the specified peering for the express route circuit.",
    params: PEERING_PARAMS,
  },
  {
    method: "PUT",
    path: PEERING,
    operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
    description: "Creates or updates a peering in the specified express route circuits.",
    params: PEERING_PARAMS,
    hasBody: true,
  },
  {
    method: "POST",
    path: `${PEERING}/arpTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListArpTable",
    description: "Gets the currently advertised ARP table associated with the express route circuit.",
    params: DEVICE_PARAMS,
  },
  {
    method: "GET",
    path: CONNECTIONS,
    operationId: "ExpressRouteCircuitConnections_List",
    description: "Gets all global reach connections associated with a private peering in a circuit.",
    params: PEERING_PARAMS,
  },
  {
    method: "DELETE",
    path: CONNECTION,
    operationId: "ExpressRouteCircuitConnections_Delete",
    description: "Deletes the specified Express Route Circuit Connection from the express route circuit.",
    params: CONNECTION_PARAMS,
  },
  {
    method: "GET",
    path: CONNECTION,
    operationId: "ExpressRouteCircuitConnections_Get",
    description: "Gets the specified Express Route Circuit Connection from the express route circuit.",
    params: CONNECTION_PARAMS,
  },
  {
    method: "PUT",
    path: CONNECTION,
    operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
    description: "Creates or updates a Express Route Circuit Connection in the express route circuits.",
    params: CONNECTION_PARAMS,
    hasBody: true,
  },
  {
    method: "GET",
    path: PEER_CONNECTIONS,
    operationId: "PeerExpressRouteCircuitConnections_List",
    description: "Gets all global reach peer connections associated with a private peering.",
    params: PEERING_PARAMS,
  },
  {
    method: "GET",
    path: PEER_CONNECTION,
    operationId: "PeerExpressRouteCircuitConnections_Get",
    description: "Gets the specified Peer Express Route Circuit Connection from the circuit.",
    params: CONNECTION_PARAMS,
  },
  {
    method: "POST",
    path: `${PEERING}/routeTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTable",
    description: "Gets the currently advertised routes table associated with the express route circuit.",
    params: DEVICE_PARAMS,
  },
  {
    method: "POST",
    path: `${PEERING}/routeTablesSummary/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
    description: "Gets the currently advertised routes table summary associated with the circuit.",
    params: DEVICE_PARAMS,
  },
  {
    method: "GET",
    path: `${PEERING}/stats`,
    operationId: "ExpressRouteCircuits_GetPeeringStats",
    description: "Gets all stats from an express route circuit in a resource group.",
    params: PEERING_PARAMS,
  },
  {
    method: "GET",
    path: `${CIRCUIT}/stats`,
    operationId: "ExpressRouteCircuits_GetStats",
    description: "Gets all the stats from an express route circuit in a resource group.",
    params: CIRCUIT_PARAMS,
  },
];

/** Convert an Azure operation id into a stable snake_case MCP tool name. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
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

function buildTool(client: OrchidClient, seed: ToolSeed): McpTool {
  const shape: ParamShape = seed.hasBody ? { ...seed.params, body } : { ...seed.params };
  const inputSchema = z.object(shape).strict();
  return {
    name: toolName(seed.operationId),
    description: seed.description,
    method: seed.method,
    path: seed.path,
    operationId: seed.operationId,
    inputSchema,
    handler: (input: unknown) =>
      run(inputSchema, input, async (parsed): Promise<unknown> => {
        const pathParams: Record<string, string> = {};
        for (const key of Object.keys(seed.params)) {
          const value = parsed[key];
          if (typeof value === "string") {
            pathParams[key] = value;
          }
        }
        const payload = seed.hasBody ? parsed["body"] : undefined;
        return client.request(seed.method, seed.path, pathParams, payload === undefined ? {} : { body: payload });
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_SEEDS.map((seed) => buildTool(client, seed));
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
