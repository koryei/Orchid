import { z } from "zod";
import { MAX_JSON_DEPTH, assertSafeJsonValue, assertSafeParam, redactSecrets } from "./security";
import {
  ApiError,
  OrchidClient,
  type AuthorizationListResult,
  type ClientOptions,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitAuthorization,
  type ExpressRouteCircuitConnection,
  type ExpressRouteCircuitConnectionListResult,
  type ExpressRouteCircuitListResult,
  type ExpressRouteCircuitPeering,
  type ExpressRouteCircuitPeeringListResult,
  type ExpressRouteCircuitStats,
  type ExpressRouteCircuitsArpTableListResult,
  type ExpressRouteCircuitsRoutesTableListResult,
  type ExpressRouteCircuitsRoutesTableSummaryListResult,
  type ExpressRouteServiceProviderListResult,
  type PeerExpressRouteCircuitConnection,
  type PeerExpressRouteCircuitConnectionListResult,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the ExpressRouteCircuit RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const CIRCUITS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits";
const PROVIDERS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders";
const RG_CIRCUITS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const CIRCUIT_PATH = `${RG_CIRCUITS_PATH}/{circuitName}`;
const AUTHORIZATIONS_PATH = `${CIRCUIT_PATH}/authorizations`;
const AUTHORIZATION_PATH = `${AUTHORIZATIONS_PATH}/{authorizationName}`;
const PEERINGS_PATH = `${CIRCUIT_PATH}/peerings`;
const PEERING_PATH = `${PEERINGS_PATH}/{peeringName}`;
const CONNECTIONS_PATH = `${PEERING_PATH}/connections`;
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{connectionName}`;
const PEER_CONNECTIONS_PATH = `${PEERING_PATH}/peerConnections`;
const PEER_CONNECTION_PATH = `${PEER_CONNECTIONS_PATH}/{connectionName}`;

function isSafeParam(field: string, value: string): boolean {
  try {
    assertSafeParam(field, value);
    return true;
  } catch {
    return false;
  }
}

/** A single path segment: rejects traversal, encoded separators and control characters. */
const pathSegment = (field: string, description: string): z.ZodTypeAny =>
  z
    .string()
    .min(1)
    .max(512)
    .refine((value: string) => isSafeParam(field, value), { message: `Unsafe value for ${field}` })
    .describe(description);

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((value: string) => isSafeParam("apiVersion", value), { message: "Unsafe value for apiVersion" })
  .optional()
  .describe("Client API version query parameter, e.g. 2019-06-01");

const subscriptionIdSchema = pathSegment(
  "subscriptionId",
  "Subscription credentials that uniquely identify the Microsoft Azure subscription"
);

const resourceGroupNameSchema = pathSegment("resourceGroupName", "The name of the resource group");
const circuitNameSchema = pathSegment("circuitName", "The name of the express route circuit");
const authorizationNameSchema = pathSegment("authorizationName", "The name of the authorization");
const peeringNameSchema = pathSegment("peeringName", "The name of the peering");
const connectionNameSchema = pathSegment("connectionName", "The name of the express route circuit connection");
const devicePathSchema = pathSegment("devicePath", "The path of the device");

/** Bounded, prototype-safe JSON object schema (depth and node limits enforced). */
const jsonObjectSchema = z
  .preprocess((raw: unknown) => {
    assertSafeJsonValue(raw);
    return raw;
  }, z.record(z.string(), z.unknown()))
  .describe(`JSON payload, max depth ${MAX_JSON_DEPTH}`);

const tagsBodySchema = z
  .object({ tags: z.record(z.string(), z.string()).optional() })
  .strict()
  .describe("Tags object for patch operations");

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();
const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const circuitSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const circuitBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    apiVersion: apiVersionSchema,
    body: jsonObjectSchema.describe("ExpressRouteCircuit resource payload"),
  })
  .strict();
const circuitTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    apiVersion: apiVersionSchema,
    body: tagsBodySchema,
  })
  .strict();
const authorizationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    authorizationName: authorizationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const authorizationBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    authorizationName: authorizationNameSchema,
    apiVersion: apiVersionSchema,
    body: jsonObjectSchema.describe("ExpressRouteCircuitAuthorization resource payload"),
  })
  .strict();
const peeringSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const peeringBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
    body: jsonObjectSchema.describe("ExpressRouteCircuitPeering resource payload"),
  })
  .strict();
const devicePathSchemaObj = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    devicePath: devicePathSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const connectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    connectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const connectionBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    connectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
    body: jsonObjectSchema.describe("ExpressRouteCircuitConnection resource payload"),
  })
  .strict();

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
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw, []);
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
    assertSafeJsonValue(input);
  } catch (error) {
    return errorResult(error);
  }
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
      name: "express_route_circuits_list_all",
      description: "Gets all the express route circuits in a subscription.",
      method: "GET",
      path: CIRCUITS_PATH,
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.expressRouteCircuitsListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_service_providers_list",
      description: "Gets all the available express route service providers.",
      method: "GET",
      path: PROVIDERS_PATH,
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<ExpressRouteServiceProviderListResult> =>
          client.expressRouteServiceProvidersList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuits_list",
      description: "Gets all the express route circuits in a resource group.",
      method: "GET",
      path: RG_CIRCUITS_PATH,
      operationId: "ExpressRouteCircuits_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.expressRouteCircuitsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuits_delete",
      description: "Deletes the specified express route circuit.",
      method: "DELETE",
      path: CIRCUIT_PATH,
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, (parsed): Promise<undefined> =>
          client.expressRouteCircuitsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuits_get",
      description: "Gets information about the specified express route circuit.",
      method: "GET",
      path: CIRCUIT_PATH,
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, (parsed): Promise<ExpressRouteCircuit> =>
          client.expressRouteCircuitsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuits_update_tags",
      description: "Updates an express route circuit tags.",
      method: "PATCH",
      path: CIRCUIT_PATH,
      operationId: "ExpressRouteCircuits_UpdateTags",
      inputSchema: circuitTagsSchema,
      handler: (input) =>
        run(circuitTagsSchema, input, (parsed): Promise<ExpressRouteCircuit> =>
          client.expressRouteCircuitsUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as TagsObject
          )
        ),
    },
    {
      name: "express_route_circuits_create_or_update",
      description: "Creates or updates an express route circuit.",
      method: "PUT",
      path: CIRCUIT_PATH,
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: circuitBodySchema,
      handler: (input) =>
        run(circuitBodySchema, input, (parsed): Promise<ExpressRouteCircuit> =>
          client.expressRouteCircuitsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ExpressRouteCircuit
          )
        ),
    },
    {
      name: "express_route_circuit_authorizations_list",
      description: "Gets all authorizations in an express route circuit.",
      method: "GET",
      path: AUTHORIZATIONS_PATH,
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, (parsed): Promise<AuthorizationListResult> =>
          client.expressRouteCircuitAuthorizationsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuit_authorizations_delete",
      description: "Deletes the specified authorization from the specified express route circuit.",
      method: "DELETE",
      path: AUTHORIZATION_PATH,
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: authorizationSchema,
      handler: (input) =>
        run(authorizationSchema, input, (parsed): Promise<undefined> =>
          client.expressRouteCircuitAuthorizationsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            authorizationName: parsed.authorizationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuit_authorizations_get",
      description: "Gets the specified authorization from the specified express route circuit.",
      method: "GET",
      path: AUTHORIZATION_PATH,
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: authorizationSchema,
      handler: (input) =>
        run(authorizationSchema, input, (parsed): Promise<ExpressRouteCircuitAuthorization> =>
          client.expressRouteCircuitAuthorizationsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            authorizationName: parsed.authorizationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuit_authorizations_create_or_update",
      description: "Creates or updates an authorization in the specified express route circuit.",
      method: "PUT",
      path: AUTHORIZATION_PATH,
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: authorizationBodySchema,
      handler: (input) =>
        run(authorizationBodySchema, input, (parsed): Promise<ExpressRouteCircuitAuthorization> =>
          client.expressRouteCircuitAuthorizationsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              authorizationName: parsed.authorizationName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ExpressRouteCircuitAuthorization
          )
        ),
    },
    {
      name: "express_route_circuit_peerings_list",
      description: "Gets all peerings in a specified express route circuit.",
      method: "GET",
      path: PEERINGS_PATH,
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, (parsed): Promise<ExpressRouteCircuitPeeringListResult> =>
          client.expressRouteCircuitPeeringsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuit_peerings_delete",
      description: "Deletes the specified peering from the specified express route circuit.",
      method: "DELETE",
      path: PEERING_PATH,
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, (parsed): Promise<undefined> =>
          client.expressRouteCircuitPeeringsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuit_peerings_get",
      description: "Gets the specified peering for the express route circuit.",
      method: "GET",
      path: PEERING_PATH,
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, (parsed): Promise<ExpressRouteCircuitPeering> =>
          client.expressRouteCircuitPeeringsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuit_peerings_create_or_update",
      description: "Creates or updates a peering in the specified express route circuits.",
      method: "PUT",
      path: PEERING_PATH,
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: peeringBodySchema,
      handler: (input) =>
        run(peeringBodySchema, input, (parsed): Promise<ExpressRouteCircuitPeering> =>
          client.expressRouteCircuitPeeringsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ExpressRouteCircuitPeering
          )
        ),
    },
    {
      name: "express_route_circuits_list_arp_table",
      description: "Gets the currently advertised ARP table associated with the express route circuit.",
      method: "POST",
      path: `${PEERING_PATH}/arpTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: devicePathSchemaObj,
      handler: (input) =>
        run(devicePathSchemaObj, input, (parsed): Promise<ExpressRouteCircuitsArpTableListResult> =>
          client.expressRouteCircuitsListArpTable({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            devicePath: parsed.devicePath,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuit_connections_list",
      description: "Gets all global reach connections associated with a private peering in a circuit.",
      method: "GET",
      path: CONNECTIONS_PATH,
      operationId: "ExpressRouteCircuitConnections_List",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, (parsed): Promise<ExpressRouteCircuitConnectionListResult> =>
          client.expressRouteCircuitConnectionsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuit_connections_delete",
      description: "Deletes the specified Express Route Circuit Connection from the express route circuit.",
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteCircuitConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, (parsed): Promise<undefined> =>
          client.expressRouteCircuitConnectionsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuit_connections_get",
      description: "Gets the specified Express Route Circuit Connection from the express route circuit.",
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteCircuitConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, (parsed): Promise<ExpressRouteCircuitConnection> =>
          client.expressRouteCircuitConnectionsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuit_connections_create_or_update",
      description: "Creates or updates a Express Route Circuit Connection in the express route circuits.",
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
      inputSchema: connectionBodySchema,
      handler: (input) =>
        run(connectionBodySchema, input, (parsed): Promise<ExpressRouteCircuitConnection> =>
          client.expressRouteCircuitConnectionsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
              connectionName: parsed.connectionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ExpressRouteCircuitConnection
          )
        ),
    },
    {
      name: "peer_express_route_circuit_connections_list",
      description: "Gets all global reach peer connections associated with a private peering in a circuit.",
      method: "GET",
      path: PEER_CONNECTIONS_PATH,
      operationId: "PeerExpressRouteCircuitConnections_List",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, (parsed): Promise<PeerExpressRouteCircuitConnectionListResult> =>
          client.peerExpressRouteCircuitConnectionsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "peer_express_route_circuit_connections_get",
      description: "Gets the specified Peer Express Route Circuit Connection from the express route circuit.",
      method: "GET",
      path: PEER_CONNECTION_PATH,
      operationId: "PeerExpressRouteCircuitConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, (parsed): Promise<PeerExpressRouteCircuitConnection> =>
          client.peerExpressRouteCircuitConnectionsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuits_list_routes_table",
      description: "Gets the currently advertised routes table associated with the express route circuit.",
      method: "POST",
      path: `${PEERING_PATH}/routeTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: devicePathSchemaObj,
      handler: (input) =>
        run(devicePathSchemaObj, input, (parsed): Promise<ExpressRouteCircuitsRoutesTableListResult> =>
          client.expressRouteCircuitsListRoutesTable({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            devicePath: parsed.devicePath,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuits_list_routes_table_summary",
      description: "Gets the currently advertised routes table summary associated with the circuit.",
      method: "POST",
      path: `${PEERING_PATH}/routeTablesSummary/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: devicePathSchemaObj,
      handler: (input) =>
        run(devicePathSchemaObj, input, (parsed): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> =>
          client.expressRouteCircuitsListRoutesTableSummary({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            devicePath: parsed.devicePath,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuits_get_peering_stats",
      description: "Gets all stats from an express route circuit peering in a resource group.",
      method: "GET",
      path: `${PEERING_PATH}/stats`,
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, (parsed): Promise<ExpressRouteCircuitStats> =>
          client.expressRouteCircuitsGetPeeringStats({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuits_get_stats",
      description: "Gets all the stats from an express route circuit in a resource group.",
      method: "GET",
      path: `${CIRCUIT_PATH}/stats`,
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, (parsed): Promise<ExpressRouteCircuitStats> =>
          client.expressRouteCircuitsGetStats({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            apiVersion: parsed.apiVersion,
          })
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

export type { ClientOptions };
