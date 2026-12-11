import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationListResult,
  type ClientOptions,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitAuthorization,
  type ExpressRouteCircuitConnection,
  type ExpressRouteCircuitListResult,
  type ExpressRouteCircuitPeering,
  type ExpressRouteCircuitPeeringListResult,
  type ExpressRouteCircuitStats,
  type ExpressRouteCircuitsArpTableListResult,
  type ExpressRouteCircuitsRoutesTableListResult,
  type ExpressRouteCircuitsRoutesTableSummaryListResult,
  type ExpressRouteServiceProviderListResult,
} from "./client";
import {
  MAX_JSON_DEPTH,
  MAX_PATH_SEGMENT_LENGTH,
  assertSafePathSegment,
  findUnsafeJson,
  redactSecrets,
} from "./security";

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

/** Semantic MCP server exposing every operation of the ExpressRoute Circuit RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const NETWORK = `${GROUP}/providers/Microsoft.Network`;
const CIRCUIT = `${NETWORK}/expressRouteCircuits/{circuitName}`;
const AUTHORIZATION = `${CIRCUIT}/authorizations/{authorizationName}`;
const PEERING = `${CIRCUIT}/peerings/{peeringName}`;
const CONNECTION = `${PEERING}/connections/{connectionName}`;
const ARP_TABLE = `${PEERING}/arpTables/{devicePath}`;
const ROUTES_TABLE = `${PEERING}/routeTables/{devicePath}`;
const ROUTES_TABLE_SUMMARY = `${PEERING}/routeTablesSummary/{devicePath}`;

/**
 * Bounded path-parameter string.
 *
 * Linear-time `refine` checks only (no backtracking regex), so hostile input can
 * never trigger catastrophic backtracking, and the traversal/control-character
 * guard is shared with the SDK client.
 */
function pathParam(label: string, description: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_PATH_SEGMENT_LENGTH)
    .refine(
      (value) => {
        try {
          assertSafePathSegment(value, label);
          return true;
        } catch {
          return false;
        }
      },
      {
        message: `Invalid ${label} (dot segments, encoded separators and control characters are rejected)`,
      }
    )
    .describe(description);
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), { message: "Invalid apiVersion" })
  .optional()
  .describe("Client API version query parameter, e.g. 2018-07-01");

const subscriptionIdSchema = pathParam(
  "subscriptionId",
  "Subscription credentials that uniquely identify the Microsoft Azure subscription"
);

const resourceGroupNameSchema = pathParam("resourceGroupName", "The name of the resource group");

const circuitNameSchema = pathParam("circuitName", "The name of the express route circuit");

const authorizationNameSchema = pathParam("authorizationName", "The name of the authorization");

const peeringNameSchema = pathParam("peeringName", "The name of the peering");

const connectionNameSchema = pathParam(
  "connectionName",
  "The name of the express route circuit connection"
);

const devicePathSchema = pathParam("devicePath", "The path of the device");

/**
 * Request body schema: an object with bounded depth, node count and string
 * length, rejecting prototype-polluting keys. Validation walks the payload
 * iteratively so a deeply nested or oversized payload fails fast instead of
 * exhausting the stack.
 */
const bodySchema = z
  .record(z.unknown())
  .superRefine((value, ctx) => {
    const problem = findUnsafeJson(value);
    if (problem !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unsafe body: ${problem}` });
    }
  })
  .describe(
    `Request body resource payload as defined by the OpenAPI document (max depth ${MAX_JSON_DEPTH})`
  );

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const groupSchema = subscriptionSchema
  .extend({ resourceGroupName: resourceGroupNameSchema })
  .strict();

const circuitSchema = groupSchema.extend({ circuitName: circuitNameSchema }).strict();

const authorizationSchema = circuitSchema
  .extend({ authorizationName: authorizationNameSchema })
  .strict();

const peeringSchema = circuitSchema.extend({ peeringName: peeringNameSchema }).strict();

const connectionSchema = peeringSchema
  .extend({ connectionName: connectionNameSchema })
  .strict();

const devicePathParamsSchema = peeringSchema
  .extend({ devicePath: devicePathSchema })
  .strict();

const circuitBodySchema = circuitSchema.extend({ body: bodySchema }).strict();
const authorizationBodySchema = authorizationSchema.extend({ body: bodySchema }).strict();
const peeringBodySchema = peeringSchema.extend({ body: bodySchema }).strict();
const connectionBodySchema = connectionSchema.extend({ body: bodySchema }).strict();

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
    const detail = error.issues.map(
      (issue) => `${issue.path.join(".") || "input"}: ${issue.message}`
    );
    return {
      content: [{ type: "text", text: redactSecrets(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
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

function asCircuit(value: Record<string, unknown>): ExpressRouteCircuit {
  return value as unknown as ExpressRouteCircuit;
}

function asAuthorization(value: Record<string, unknown>): ExpressRouteCircuitAuthorization {
  return value as unknown as ExpressRouteCircuitAuthorization;
}

function asPeering(value: Record<string, unknown>): ExpressRouteCircuitPeering {
  return value as unknown as ExpressRouteCircuitPeering;
}

function asConnection(value: Record<string, unknown>): ExpressRouteCircuitConnection {
  return value as unknown as ExpressRouteCircuitConnection;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "express_route_circuits_list_all",
      description:
        "Gets all the express route circuits in a subscription from GET " +
        `${SUBSCRIPTION}/providers/Microsoft.Network/expressRouteCircuits.`,
      method: "GET",
      path: `${SUBSCRIPTION}/providers/Microsoft.Network/expressRouteCircuits`,
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.expressRouteCircuitsListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_service_providers_list",
      description:
        "Gets all the available express route service providers from GET " +
        `${SUBSCRIPTION}/providers/Microsoft.Network/expressRouteServiceProviders.`,
      method: "GET",
      path: `${SUBSCRIPTION}/providers/Microsoft.Network/expressRouteServiceProviders`,
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ExpressRouteServiceProviderListResult> =>
          client.expressRouteServiceProvidersList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuits_list",
      description:
        "Gets all the express route circuits in a resource group from GET " +
        `${NETWORK}/expressRouteCircuits.`,
      method: "GET",
      path: `${NETWORK}/expressRouteCircuits`,
      operationId: "ExpressRouteCircuits_List",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.expressRouteCircuitsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuits_get",
      description: `Gets information about the specified express route circuit from GET ${CIRCUIT}.`,
      method: "GET",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, async (parsed): Promise<ExpressRouteCircuit> =>
          client.expressRouteCircuitsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuits_create_or_update",
      description: `Creates or updates an express route circuit from PUT ${CIRCUIT}.`,
      method: "PUT",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: circuitBodySchema,
      handler: (input) =>
        run(circuitBodySchema, input, async (parsed): Promise<ExpressRouteCircuit> =>
          client.expressRouteCircuitsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            apiVersion: parsed.apiVersion,
            body: asCircuit(parsed.body),
          })
        ),
    },
    {
      name: "express_route_circuits_update_tags",
      description: `Updates an express route circuit tags from PATCH ${CIRCUIT}.`,
      method: "PATCH",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_UpdateTags",
      inputSchema: circuitBodySchema,
      handler: (input) =>
        run(circuitBodySchema, input, async (parsed): Promise<ExpressRouteCircuit> =>
          client.expressRouteCircuitsUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            apiVersion: parsed.apiVersion,
            body: asCircuit(parsed.body),
          })
        ),
    },
    {
      name: "express_route_circuits_delete",
      description: `Deletes the specified express route circuit from DELETE ${CIRCUIT}.`,
      method: "DELETE",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, async (parsed): Promise<void> => {
          await client.expressRouteCircuitsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "express_route_circuit_authorizations_list",
      description: `Gets all authorizations in an express route circuit from GET ${CIRCUIT}/authorizations.`,
      method: "GET",
      path: `${CIRCUIT}/authorizations`,
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, async (parsed): Promise<AuthorizationListResult> =>
          client.expressRouteCircuitAuthorizationsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuit_authorizations_get",
      description: `Gets the specified authorization from the specified express route circuit from GET ${AUTHORIZATION}.`,
      method: "GET",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: authorizationSchema,
      handler: (input) =>
        run(authorizationSchema, input, async (parsed): Promise<ExpressRouteCircuitAuthorization> =>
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
      description: `Creates or updates an authorization in the specified express route circuit from PUT ${AUTHORIZATION}.`,
      method: "PUT",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: authorizationBodySchema,
      handler: (input) =>
        run(
          authorizationBodySchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitAuthorization> =>
            client.expressRouteCircuitAuthorizationsCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              authorizationName: parsed.authorizationName,
              apiVersion: parsed.apiVersion,
              body: asAuthorization(parsed.body),
            })
        ),
    },
    {
      name: "express_route_circuit_authorizations_delete",
      description: `Deletes the specified authorization from the specified express route circuit from DELETE ${AUTHORIZATION}.`,
      method: "DELETE",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: authorizationSchema,
      handler: (input) =>
        run(authorizationSchema, input, async (parsed): Promise<void> => {
          await client.expressRouteCircuitAuthorizationsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            authorizationName: parsed.authorizationName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "express_route_circuit_peerings_list",
      description: `Gets all peerings in a specified express route circuit from GET ${CIRCUIT}/peerings.`,
      method: "GET",
      path: `${CIRCUIT}/peerings`,
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, async (parsed): Promise<ExpressRouteCircuitPeeringListResult> =>
          client.expressRouteCircuitPeeringsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuit_peerings_get",
      description: `Gets the specified peering for the express route circuit from GET ${PEERING}.`,
      method: "GET",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<ExpressRouteCircuitPeering> =>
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
      description: `Creates or updates a peering in the specified express route circuit from PUT ${PEERING}.`,
      method: "PUT",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: peeringBodySchema,
      handler: (input) =>
        run(peeringBodySchema, input, async (parsed): Promise<ExpressRouteCircuitPeering> =>
          client.expressRouteCircuitPeeringsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            apiVersion: parsed.apiVersion,
            body: asPeering(parsed.body),
          })
        ),
    },
    {
      name: "express_route_circuit_peerings_delete",
      description: `Deletes the specified peering from the specified express route circuit from DELETE ${PEERING}.`,
      method: "DELETE",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<void> => {
          await client.expressRouteCircuitPeeringsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "express_route_circuits_list_arp_table",
      description:
        "Gets the currently advertised ARP table associated with the express route circuit " +
        `in a resource group from POST ${ARP_TABLE}.`,
      method: "POST",
      path: ARP_TABLE,
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: devicePathParamsSchema,
      handler: (input) =>
        run(devicePathParamsSchema, input, async (parsed): Promise<ExpressRouteCircuitsArpTableListResult> =>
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
      name: "express_route_circuits_list_routes_table",
      description:
        "Gets the currently advertised routes table associated with the express route circuit " +
        `in a resource group from POST ${ROUTES_TABLE}.`,
      method: "POST",
      path: ROUTES_TABLE,
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: devicePathParamsSchema,
      handler: (input) =>
        run(
          devicePathParamsSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitsRoutesTableListResult> =>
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
      description:
        "Gets the currently advertised routes table summary associated with the express route " +
        `circuit in a resource group from POST ${ROUTES_TABLE_SUMMARY}.`,
      method: "POST",
      path: ROUTES_TABLE_SUMMARY,
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: devicePathParamsSchema,
      handler: (input) =>
        run(
          devicePathParamsSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> =>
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
      description: `Gets all stats from an express route circuit peering from GET ${PEERING}/stats.`,
      method: "GET",
      path: `${PEERING}/stats`,
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<ExpressRouteCircuitStats> =>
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
      description: `Gets all the stats from an express route circuit in a resource group from GET ${CIRCUIT}/stats.`,
      method: "GET",
      path: `${CIRCUIT}/stats`,
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, async (parsed): Promise<ExpressRouteCircuitStats> =>
          client.expressRouteCircuitsGetStats({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuit_connections_get",
      description: `Gets the specified Express Route Circuit Connection from GET ${CONNECTION}.`,
      method: "GET",
      path: CONNECTION,
      operationId: "ExpressRouteCircuitConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<ExpressRouteCircuitConnection> =>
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
      description: `Creates or updates an Express Route Circuit Connection from PUT ${CONNECTION}.`,
      method: "PUT",
      path: CONNECTION,
      operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
      inputSchema: connectionBodySchema,
      handler: (input) =>
        run(connectionBodySchema, input, async (parsed): Promise<ExpressRouteCircuitConnection> =>
          client.expressRouteCircuitConnectionsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
            body: asConnection(parsed.body),
          })
        ),
    },
    {
      name: "express_route_circuit_connections_delete",
      description: `Deletes the specified Express Route Circuit Connection from DELETE ${CONNECTION}.`,
      method: "DELETE",
      path: CONNECTION,
      operationId: "ExpressRouteCircuitConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<void> => {
          await client.expressRouteCircuitConnectionsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            circuitName: parsed.circuitName,
            peeringName: parsed.peeringName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
          });
        }),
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
