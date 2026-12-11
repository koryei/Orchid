import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationListResult,
  type CircuitParams,
  type ClientOptions,
  type ConnectionParams,
  type DevicePathParams,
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
  type PeerConnectionParams,
  type PeerExpressRouteCircuitConnection,
  type PeerExpressRouteCircuitConnectionListResult,
  type PeeringParams,
  type ResourceGroupParams,
  type SubscriptionParams,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const MAX_INPUT_DEPTH = 64;
const MAX_INPUT_NODES = 200_000;
const MAX_INPUT_STRING = 1_000_000;

const CIRCUITS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const CIRCUIT = `${CIRCUITS}/{circuitName}`;
const AUTHORIZATIONS = `${CIRCUIT}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationName}`;
const PEERINGS = `${CIRCUIT}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;
const CONNECTIONS = `${PEERING}/connections`;
const CONNECTION = `${CONNECTIONS}/{connectionName}`;
const PEER_CONNECTIONS = `${PEERING}/peerConnections`;
const PEER_CONNECTION = `${PEER_CONNECTIONS}/{connectionName}`;
const ARP_TABLE = `${PEERING}/arpTables/{devicePath}`;
const ROUTE_TABLE = `${PEERING}/routeTables/{devicePath}`;
const ROUTE_TABLE_SUMMARY = `${PEERING}/routeTablesSummary/{devicePath}`;
const PEERING_STATS = `${PEERING}/stats`;
const CIRCUIT_STATS = `${CIRCUIT}/stats`;

const apiVersionField = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01");

const subscriptionIdField = z
  .string()
  .min(1)
  .max(512)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameField = z.string().min(1).max(512).describe("The name of the resource group");

const circuitNameField = z.string().min(1).max(512).describe("The name of the express route circuit");

const authorizationNameField = z.string().min(1).max(512).describe("The name of the authorization");

const peeringNameField = z.string().min(1).max(512).describe("The name of the peering");

const connectionNameField = z
  .string()
  .min(1)
  .max(512)
  .describe("The name of the express route circuit connection");

const devicePathField = z.string().min(1).max(512).describe("The path of the device");

const subscriptionInput = z
  .object({ subscriptionId: subscriptionIdField, apiVersion: apiVersionField })
  .strict();

const resourceGroupInput = subscriptionInput
  .extend({ resourceGroupName: resourceGroupNameField })
  .strict();

const circuitInput = resourceGroupInput.extend({ circuitName: circuitNameField }).strict();

const authorizationInput = circuitInput.extend({ authorizationName: authorizationNameField }).strict();

const peeringInput = circuitInput.extend({ peeringName: peeringNameField }).strict();

const connectionInput = peeringInput.extend({ connectionName: connectionNameField }).strict();

const devicePathInput = peeringInput.extend({ devicePath: devicePathField }).strict();

const tagsBody = z
  .object({ tags: z.record(z.string().max(4096)).optional().describe("Resource tags") })
  .strict()
  .describe("Tags object for patch operations");

const circuitBody = z
  .object({
    id: z.string().max(4096).optional(),
    location: z.string().max(512).optional(),
    tags: z.record(z.string().max(4096)).optional(),
    sku: z
      .object({
        family: z.enum(["UnlimitedData", "MeteredData"]).optional(),
        name: z.string().max(512).optional(),
        tier: z.enum(["Standard", "Premium", "Basic", "Local"]).optional(),
      })
      .strict()
      .optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update express route circuit operation");

const authorizationBody = z
  .object({
    id: z.string().max(4096).optional(),
    name: z.string().max(512).optional(),
    properties: z
      .object({
        authorizationKey: z.string().max(4096).optional(),
        authorizationUseStatus: z.enum(["Available", "InUse"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update authorization operation");

const peeringBody = z
  .object({
    id: z.string().max(4096).optional(),
    name: z.string().max(512).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update peering operation");

const connectionBody = z
  .object({
    id: z.string().max(4096).optional(),
    name: z.string().max(512).optional(),
    properties: z
      .object({
        addressPrefix: z.string().max(512).optional(),
        authorizationKey: z.string().max(4096).optional(),
        expressRouteCircuitPeering: z.object({ id: z.string().max(4096).optional() }).strict().optional(),
        peerExpressRouteCircuitPeering: z.object({ id: z.string().max(4096).optional() }).strict().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update circuit connection operation");

const circuitWithBody = circuitInput.extend({ body: circuitBody }).strict();
const circuitWithTags = circuitInput.extend({ body: tagsBody }).strict();
const authorizationWithBody = authorizationInput.extend({ body: authorizationBody }).strict();
const peeringWithBody = peeringInput.extend({ body: peeringBody }).strict();
const connectionWithBody = connectionInput.extend({ body: connectionBody }).strict();

/**
 * Iteratively bound the raw tool input before Zod walks it, so hostile
 * deep-nesting or oversized payloads cannot exhaust the stack or memory.
 */
function inspectInput(input: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return "Input exceeds the maximum node count";
    }
    if (entry.depth > MAX_INPUT_DEPTH) {
      return "Input exceeds the maximum nesting depth";
    }
    const value = entry.value;
    if (typeof value === "string" && value.length > MAX_INPUT_STRING) {
      return "Input string exceeds the maximum length";
    }
    if (value !== null && typeof value === "object") {
      if (Array.isArray(value)) {
        for (const item of value) {
          stack.push({ value: item, depth: entry.depth + 1 });
        }
      } else {
        const record = value as Record<string, unknown>;
        for (const key of Object.keys(record)) {
          stack.push({ value: record[key], depth: entry.depth + 1 });
        }
      }
    }
  }
  return null;
}

/** Remove credentials from free-form error text before it leaves the server. */
function redactSecrets(text: string): string {
  return text
    .replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [redacted]")
    .replace(
      /("(?:authorizationKey|sharedKey|serviceKey|accessToken|authResourceGuid|clientSecret)"\s*:\s*")[^"]*"/gi,
      '$1[redacted]"'
    );
}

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
    return {
      content: [{ type: "text", text: redactSecrets(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return {
    content: [{ type: "text", text: redactSecrets(text) }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const problem = inspectInput(input);
  if (problem !== null) {
    return { content: [{ type: "text", text: `Invalid input: ${problem}` }], isError: true };
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "express_route_circuits_list_all",
      description:
        "Gets all the express route circuits in a subscription. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: subscriptionInput,
      handler: (input) =>
        run(
          subscriptionInput,
          input,
          async (parsed): Promise<ExpressRouteCircuitListResult> =>
            client.expressRouteCircuitsListAll({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            } as SubscriptionParams)
        ),
    },
    {
      name: "express_route_service_providers_list",
      description:
        "Gets all the available express route service providers. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: subscriptionInput,
      handler: (input) =>
        run(
          subscriptionInput,
          input,
          async (parsed): Promise<ExpressRouteServiceProviderListResult> =>
            client.expressRouteServiceProvidersList({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "express_route_circuits_list",
      description: `Gets all the express route circuits in a resource group. GET ${CIRCUITS}`,
      method: "GET",
      path: CIRCUITS,
      operationId: "ExpressRouteCircuits_List",
      inputSchema: resourceGroupInput,
      handler: (input) =>
        run(
          resourceGroupInput,
          input,
          async (parsed): Promise<ExpressRouteCircuitListResult> =>
            client.expressRouteCircuitsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            } as ResourceGroupParams)
        ),
    },
    {
      name: "express_route_circuits_get",
      description: `Gets information about the specified express route circuit. GET ${CIRCUIT}`,
      method: "GET",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: circuitInput,
      handler: (input) =>
        run(
          circuitInput,
          input,
          async (parsed): Promise<ExpressRouteCircuit> =>
            client.expressRouteCircuitsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              apiVersion: parsed.apiVersion,
            } as CircuitParams)
        ),
    },
    {
      name: "express_route_circuits_create_or_update",
      description: `Creates or updates an express route circuit. PUT ${CIRCUIT}`,
      method: "PUT",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: circuitWithBody,
      handler: (input) =>
        run(
          circuitWithBody,
          input,
          async (parsed): Promise<ExpressRouteCircuit> =>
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
      name: "express_route_circuits_update_tags",
      description: `Updates an express route circuit tags. PATCH ${CIRCUIT}`,
      method: "PATCH",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_UpdateTags",
      inputSchema: circuitWithTags,
      handler: (input) =>
        run(
          circuitWithTags,
          input,
          async (parsed): Promise<ExpressRouteCircuit> =>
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
      name: "express_route_circuits_delete",
      description: `Deletes the specified express route circuit. DELETE ${CIRCUIT}`,
      method: "DELETE",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: circuitInput,
      handler: (input) =>
        run(
          circuitInput,
          input,
          async (parsed): Promise<undefined> =>
            client.expressRouteCircuitsDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "express_route_circuit_authorizations_list",
      description: `Gets all authorizations in an express route circuit. GET ${AUTHORIZATIONS}`,
      method: "GET",
      path: AUTHORIZATIONS,
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: circuitInput,
      handler: (input) =>
        run(
          circuitInput,
          input,
          async (parsed): Promise<AuthorizationListResult> =>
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
      description: `Gets the specified authorization from the specified express route circuit. GET ${AUTHORIZATION}`,
      method: "GET",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: authorizationInput,
      handler: (input) =>
        run(
          authorizationInput,
          input,
          async (parsed): Promise<ExpressRouteCircuitAuthorization> =>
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
      description: `Creates or updates an authorization in the specified express route circuit. PUT ${AUTHORIZATION}`,
      method: "PUT",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: authorizationWithBody,
      handler: (input) =>
        run(
          authorizationWithBody,
          input,
          async (parsed): Promise<ExpressRouteCircuitAuthorization> =>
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
      name: "express_route_circuit_authorizations_delete",
      description: `Deletes the specified authorization from the specified express route circuit. DELETE ${AUTHORIZATION}`,
      method: "DELETE",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: authorizationInput,
      handler: (input) =>
        run(
          authorizationInput,
          input,
          async (parsed): Promise<undefined> =>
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
      name: "express_route_circuit_peerings_list",
      description: `Gets all peerings in a specified express route circuit. GET ${PEERINGS}`,
      method: "GET",
      path: PEERINGS,
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: circuitInput,
      handler: (input) =>
        run(
          circuitInput,
          input,
          async (parsed): Promise<ExpressRouteCircuitPeeringListResult> =>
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
      description: `Gets the specified peering for the express route circuit. GET ${PEERING}`,
      method: "GET",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: peeringInput,
      handler: (input) =>
        run(
          peeringInput,
          input,
          async (parsed): Promise<ExpressRouteCircuitPeering> =>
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
      description: `Creates or updates a peering in the specified express route circuits. PUT ${PEERING}`,
      method: "PUT",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: peeringWithBody,
      handler: (input) =>
        run(
          peeringWithBody,
          input,
          async (parsed): Promise<ExpressRouteCircuitPeering> =>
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
      name: "express_route_circuit_peerings_delete",
      description: `Deletes the specified peering from the specified express route circuit. DELETE ${PEERING}`,
      method: "DELETE",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: peeringInput,
      handler: (input) =>
        run(
          peeringInput,
          input,
          async (parsed): Promise<undefined> =>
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
      name: "express_route_circuits_list_arp_table",
      description: `Gets the currently advertised ARP table associated with the express route circuit. POST ${ARP_TABLE}`,
      method: "POST",
      path: ARP_TABLE,
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: devicePathInput,
      handler: (input) =>
        run(
          devicePathInput,
          input,
          async (parsed): Promise<ExpressRouteCircuitsArpTableListResult> =>
            client.expressRouteCircuitsListArpTable({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
              devicePath: parsed.devicePath,
              apiVersion: parsed.apiVersion,
            } as DevicePathParams)
        ),
    },
    {
      name: "express_route_circuits_list_routes_table",
      description: `Gets the currently advertised routes table associated with the express route circuit. POST ${ROUTE_TABLE}`,
      method: "POST",
      path: ROUTE_TABLE,
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: devicePathInput,
      handler: (input) =>
        run(
          devicePathInput,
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
      description: `Gets the currently advertised routes table summary. POST ${ROUTE_TABLE_SUMMARY}`,
      method: "POST",
      path: ROUTE_TABLE_SUMMARY,
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: devicePathInput,
      handler: (input) =>
        run(
          devicePathInput,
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
      description: `Gets all stats from an express route circuit peering. GET ${PEERING_STATS}`,
      method: "GET",
      path: PEERING_STATS,
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: peeringInput,
      handler: (input) =>
        run(
          peeringInput,
          input,
          async (parsed): Promise<ExpressRouteCircuitStats> =>
            client.expressRouteCircuitsGetPeeringStats({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
              apiVersion: parsed.apiVersion,
            } as PeeringParams)
        ),
    },
    {
      name: "express_route_circuits_get_stats",
      description: `Gets all the stats from an express route circuit. GET ${CIRCUIT_STATS}`,
      method: "GET",
      path: CIRCUIT_STATS,
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: circuitInput,
      handler: (input) =>
        run(
          circuitInput,
          input,
          async (parsed): Promise<ExpressRouteCircuitStats> =>
            client.expressRouteCircuitsGetStats({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "express_route_circuit_connections_list",
      description: `Gets all global reach connections associated with a private peering. GET ${CONNECTIONS}`,
      method: "GET",
      path: CONNECTIONS,
      operationId: "ExpressRouteCircuitConnections_List",
      inputSchema: peeringInput,
      handler: (input) =>
        run(
          peeringInput,
          input,
          async (parsed): Promise<ExpressRouteCircuitConnectionListResult> =>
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
      name: "express_route_circuit_connections_get",
      description: `Gets the specified Express Route Circuit Connection. GET ${CONNECTION}`,
      method: "GET",
      path: CONNECTION,
      operationId: "ExpressRouteCircuitConnections_Get",
      inputSchema: connectionInput,
      handler: (input) =>
        run(
          connectionInput,
          input,
          async (parsed): Promise<ExpressRouteCircuitConnection> =>
            client.expressRouteCircuitConnectionsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
              connectionName: parsed.connectionName,
              apiVersion: parsed.apiVersion,
            } as ConnectionParams)
        ),
    },
    {
      name: "express_route_circuit_connections_create_or_update",
      description: `Creates or updates a Express Route Circuit Connection. PUT ${CONNECTION}`,
      method: "PUT",
      path: CONNECTION,
      operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
      inputSchema: connectionWithBody,
      handler: (input) =>
        run(
          connectionWithBody,
          input,
          async (parsed): Promise<ExpressRouteCircuitConnection> =>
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
      name: "express_route_circuit_connections_delete",
      description: `Deletes the specified Express Route Circuit Connection. DELETE ${CONNECTION}`,
      method: "DELETE",
      path: CONNECTION,
      operationId: "ExpressRouteCircuitConnections_Delete",
      inputSchema: connectionInput,
      handler: (input) =>
        run(
          connectionInput,
          input,
          async (parsed): Promise<undefined> =>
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
      name: "peer_express_route_circuit_connections_list",
      description: `Gets all global reach peer connections associated with a private peering. GET ${PEER_CONNECTIONS}`,
      method: "GET",
      path: PEER_CONNECTIONS,
      operationId: "PeerExpressRouteCircuitConnections_List",
      inputSchema: peeringInput,
      handler: (input) =>
        run(
          peeringInput,
          input,
          async (parsed): Promise<PeerExpressRouteCircuitConnectionListResult> =>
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
      description: `Gets the specified Peer Express Route Circuit Connection. GET ${PEER_CONNECTION}`,
      method: "GET",
      path: PEER_CONNECTION,
      operationId: "PeerExpressRouteCircuitConnections_Get",
      inputSchema: connectionInput,
      handler: (input) =>
        run(
          connectionInput,
          input,
          async (parsed): Promise<PeerExpressRouteCircuitConnection> =>
            client.peerExpressRouteCircuitConnectionsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
              connectionName: parsed.connectionName,
              apiVersion: parsed.apiVersion,
            } as PeerConnectionParams)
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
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
