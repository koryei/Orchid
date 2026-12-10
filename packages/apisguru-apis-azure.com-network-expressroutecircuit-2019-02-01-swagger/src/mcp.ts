import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationListResult,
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

/** Semantic MCP server exposing every operation of the ExpressRoute circuit API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const CIRCUIT = `${RG}/{circuitName}`;
const AUTH = `${CIRCUIT}/authorizations/{authorizationName}`;
const PEERING = `${CIRCUIT}/peerings/{peeringName}`;
const CONNECTION = `${PEERING}/connections/{connectionName}`;

const subscriptionId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-02-01)");

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const circuitName = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The name of the express route circuit");

const peeringName = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The name of the peering, e.g. AzurePrivatePeering");

const authorizationName = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The name of the authorization");

const connectionName = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The name of the express route circuit connection");

const devicePath = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The path of the device, e.g. primary");

const tags = z.record(z.string()).describe("Resource tags");

const subResource = z.object({ id: z.string().optional() }).strict();

const circuitBody = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: tags.optional(),
    etag: z.string().optional(),
    sku: z
      .object({
        name: z.string().optional(),
        tier: z.enum(["Standard", "Premium", "Basic", "Local"]).optional(),
        family: z.enum(["UnlimitedData", "MeteredData"]).optional(),
      })
      .strict()
      .optional(),
    properties: z
      .object({
        allowClassicOperations: z.boolean().optional(),
        circuitProvisioningState: z.string().optional(),
        serviceProviderProvisioningState: z
          .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
          .optional(),
        serviceProviderProperties: z
          .object({
            serviceProviderName: z.string().optional(),
            peeringLocation: z.string().optional(),
            bandwidthInMbps: z.number().int().optional(),
          })
          .strict()
          .optional(),
        serviceKey: z.string().optional(),
        serviceProviderNotes: z.string().optional(),
        provisioningState: z.string().optional(),
        gatewayManagerEtag: z.string().optional(),
        bandwidthInGbps: z.number().optional(),
        expressRoutePort: subResource.optional(),
        stag: z.number().int().optional(),
        globalReachEnabled: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const authorizationBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        authorizationKey: z.string().optional(),
        authorizationUseStatus: z.enum(["Available", "InUse"]).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const peeringBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        peeringType: z.enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"]).optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
        azureASN: z.number().int().optional(),
        peerASN: z.number().int().min(1).max(4294967295).optional(),
        primaryPeerAddressPrefix: z.string().optional(),
        secondaryPeerAddressPrefix: z.string().optional(),
        primaryAzurePort: z.string().optional(),
        secondaryAzurePort: z.string().optional(),
        sharedKey: z.string().optional(),
        vlanId: z.number().int().optional(),
        provisioningState: z.string().optional(),
        gatewayManagerEtag: z.string().optional(),
        lastModifiedBy: z.string().optional(),
        routeFilter: subResource.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const connectionBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        expressRouteCircuitPeering: subResource.optional(),
        peerExpressRouteCircuitPeering: subResource.optional(),
        addressPrefix: z.string().optional(),
        authorizationKey: z.string().optional(),
        circuitConnectionStatus: z.enum(["Connected", "Connecting", "Disconnected"]).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionOnly = z.object({ subscriptionId, apiVersion }).strict();

const resourceGroupOnly = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const circuitInput = z.object({ subscriptionId, resourceGroupName, circuitName, apiVersion }).strict();

const peeringInput = z
  .object({ subscriptionId, resourceGroupName, circuitName, peeringName, apiVersion })
  .strict();

const deviceInput = z
  .object({ subscriptionId, resourceGroupName, circuitName, peeringName, devicePath, apiVersion })
  .strict();

const connectionInput = z
  .object({ subscriptionId, resourceGroupName, circuitName, peeringName, connectionName, apiVersion })
  .strict();

const authorizationInput = z
  .object({ subscriptionId, resourceGroupName, circuitName, authorizationName, apiVersion })
  .strict();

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

function circuitParams(parsed: z.infer<typeof circuitInput>): {
  resourceGroupName: string;
  circuitName: string;
} {
  return { resourceGroupName: parsed.resourceGroupName, circuitName: parsed.circuitName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "express_route_circuits_list_all",
      description: "Gets all the express route circuits in a subscription.",
      method: "GET",
      path: `${SUBSCRIPTION}/expressRouteCircuits`,
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(subscriptionOnly, input, async (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.listAllExpressRouteCircuits({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_service_providers_list",
      description: "Gets all the available express route service providers.",
      method: "GET",
      path: `${SUBSCRIPTION}/expressRouteServiceProviders`,
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(subscriptionOnly, input, async (parsed): Promise<ExpressRouteServiceProviderListResult> =>
          client.listExpressRouteServiceProviders({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_circuits_list",
      description: "Gets all the express route circuits in a resource group.",
      method: "GET",
      path: RG,
      operationId: "ExpressRouteCircuits_List",
      inputSchema: resourceGroupOnly,
      handler: (input) =>
        run(resourceGroupOnly, input, async (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.listExpressRouteCircuitsInResourceGroup(parsed.resourceGroupName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuits_get",
      description: "Gets information about the specified express route circuit.",
      method: "GET",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: circuitInput,
      handler: (input) =>
        run(circuitInput, input, async (parsed): Promise<ExpressRouteCircuit> =>
          client.getExpressRouteCircuit(circuitParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_circuits_create_or_update",
      description: "Creates or updates an express route circuit (long running operation).",
      method: "PUT",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, circuitName, circuit: circuitBody, apiVersion })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, circuitName, circuit: circuitBody, apiVersion }).strict(),
          input,
          async (parsed): Promise<ExpressRouteCircuit> =>
            client.createOrUpdateExpressRouteCircuit(circuitParams(parsed), parsed.circuit, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "express_route_circuits_update_tags",
      description: "Updates an express route circuit tags (long running operation).",
      method: "PATCH",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_UpdateTags",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, circuitName, parameters: z.object({ tags: tags.optional() }).strict(), apiVersion })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              circuitName,
              parameters: z.object({ tags: tags.optional() }).strict(),
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<ExpressRouteCircuit> => {
            const body: TagsObject = parsed.parameters;
            return client.updateExpressRouteCircuitTags(circuitParams(parsed), body, {
              apiVersion: parsed.apiVersion,
            });
          }
        ),
    },
    {
      name: "express_route_circuits_delete",
      description: "Deletes the specified express route circuit (long running operation).",
      method: "DELETE",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: circuitInput,
      handler: (input) =>
        run(circuitInput, input, async (parsed): Promise<null> => {
          await client.deleteExpressRouteCircuit(circuitParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "express_route_circuit_authorizations_list",
      description: "Gets all authorizations in an express route circuit.",
      method: "GET",
      path: `${CIRCUIT}/authorizations`,
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: circuitInput,
      handler: (input) =>
        run(circuitInput, input, async (parsed): Promise<AuthorizationListResult> =>
          client.listExpressRouteCircuitAuthorizations(circuitParams(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_circuit_authorizations_get",
      description: "Gets the specified authorization from the specified express route circuit.",
      method: "GET",
      path: AUTH,
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: authorizationInput,
      handler: (input) =>
        run(authorizationInput, input, async (parsed): Promise<ExpressRouteCircuitAuthorization> =>
          client.getExpressRouteCircuitAuthorization(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              authorizationName: parsed.authorizationName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_authorizations_create_or_update",
      description: "Creates or updates an authorization in the specified express route circuit (long running operation).",
      method: "PUT",
      path: AUTH,
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          circuitName,
          authorizationName,
          authorization: authorizationBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              circuitName,
              authorizationName,
              authorization: authorizationBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<ExpressRouteCircuitAuthorization> =>
            client.createOrUpdateExpressRouteCircuitAuthorization(
              {
                resourceGroupName: parsed.resourceGroupName,
                circuitName: parsed.circuitName,
                authorizationName: parsed.authorizationName,
              },
              parsed.authorization,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "express_route_circuit_authorizations_delete",
      description: "Deletes the specified authorization from the specified express route circuit (long running operation).",
      method: "DELETE",
      path: AUTH,
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: authorizationInput,
      handler: (input) =>
        run(authorizationInput, input, async (parsed): Promise<null> => {
          await client.deleteExpressRouteCircuitAuthorization(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              authorizationName: parsed.authorizationName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "express_route_circuit_peerings_list",
      description: "Gets all peerings in a specified express route circuit.",
      method: "GET",
      path: PEERING.replace("/{peeringName}", ""),
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: circuitInput,
      handler: (input) =>
        run(circuitInput, input, async (parsed): Promise<ExpressRouteCircuitPeeringListResult> =>
          client.listExpressRouteCircuitPeerings(circuitParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_circuit_peerings_get",
      description: "Gets the specified peering for the express route circuit.",
      method: "GET",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: peeringInput,
      handler: (input) =>
        run(peeringInput, input, async (parsed): Promise<ExpressRouteCircuitPeering> =>
          client.getExpressRouteCircuitPeering(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_peerings_create_or_update",
      description: "Creates or updates a peering in the specified express route circuit (long running operation).",
      method: "PUT",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, circuitName, peeringName, peering: peeringBody, apiVersion })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              circuitName,
              peeringName,
              peering: peeringBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<ExpressRouteCircuitPeering> =>
            client.createOrUpdateExpressRouteCircuitPeering(
              {
                resourceGroupName: parsed.resourceGroupName,
                circuitName: parsed.circuitName,
                peeringName: parsed.peeringName,
              },
              parsed.peering,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "express_route_circuit_peerings_delete",
      description: "Deletes the specified peering from the specified express route circuit (long running operation).",
      method: "DELETE",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: peeringInput,
      handler: (input) =>
        run(peeringInput, input, async (parsed): Promise<null> => {
          await client.deleteExpressRouteCircuitPeering(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "express_route_circuits_list_arp_table",
      description: "Gets the currently advertised ARP table associated with the express route circuit (long running operation).",
      method: "POST",
      path: `${PEERING}/arpTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: deviceInput,
      handler: (input) =>
        run(deviceInput, input, async (parsed): Promise<ExpressRouteCircuitsArpTableListResult> =>
          client.listExpressRouteCircuitArpTable(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
              devicePath: parsed.devicePath,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_connections_list",
      description: "Gets all global reach connections associated with a private peering in an express route circuit.",
      method: "GET",
      path: `${PEERING}/connections`,
      operationId: "ExpressRouteCircuitConnections_List",
      inputSchema: peeringInput,
      handler: (input) =>
        run(peeringInput, input, async (parsed): Promise<ExpressRouteCircuitConnectionListResult> =>
          client.listExpressRouteCircuitConnections(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_connections_get",
      description: "Gets the specified Express Route Circuit Connection from the specified express route circuit.",
      method: "GET",
      path: CONNECTION,
      operationId: "ExpressRouteCircuitConnections_Get",
      inputSchema: connectionInput,
      handler: (input) =>
        run(connectionInput, input, async (parsed): Promise<ExpressRouteCircuitConnection> =>
          client.getExpressRouteCircuitConnection(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
              connectionName: parsed.connectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_connections_create_or_update",
      description: "Creates or updates an Express Route Circuit Connection (long running operation).",
      method: "PUT",
      path: CONNECTION,
      operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          circuitName,
          peeringName,
          connectionName,
          connection: connectionBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              circuitName,
              peeringName,
              connectionName,
              connection: connectionBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<ExpressRouteCircuitConnection> =>
            client.createOrUpdateExpressRouteCircuitConnection(
              {
                resourceGroupName: parsed.resourceGroupName,
                circuitName: parsed.circuitName,
                peeringName: parsed.peeringName,
                connectionName: parsed.connectionName,
              },
              parsed.connection,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "express_route_circuit_connections_delete",
      description: "Deletes the specified Express Route Circuit Connection (long running operation).",
      method: "DELETE",
      path: CONNECTION,
      operationId: "ExpressRouteCircuitConnections_Delete",
      inputSchema: connectionInput,
      handler: (input) =>
        run(connectionInput, input, async (parsed): Promise<null> => {
          await client.deleteExpressRouteCircuitConnection(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
              connectionName: parsed.connectionName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "peer_express_route_circuit_connections_list",
      description: "Gets all global reach peer connections associated with a private peering in an express route circuit.",
      method: "GET",
      path: `${PEERING}/peerConnections`,
      operationId: "PeerExpressRouteCircuitConnections_List",
      inputSchema: peeringInput,
      handler: (input) =>
        run(peeringInput, input, async (parsed): Promise<PeerExpressRouteCircuitConnectionListResult> =>
          client.listPeerExpressRouteCircuitConnections(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "peer_express_route_circuit_connections_get",
      description: "Gets the specified Peer Express Route Circuit Connection from the specified express route circuit.",
      method: "GET",
      path: `${PEERING}/peerConnections/{connectionName}`,
      operationId: "PeerExpressRouteCircuitConnections_Get",
      inputSchema: connectionInput,
      handler: (input) =>
        run(connectionInput, input, async (parsed): Promise<PeerExpressRouteCircuitConnection> =>
          client.getPeerExpressRouteCircuitConnection(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
              connectionName: parsed.connectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuits_list_routes_table",
      description: "Gets the currently advertised routes table associated with the express route circuit (long running operation).",
      method: "POST",
      path: `${PEERING}/routeTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: deviceInput,
      handler: (input) =>
        run(deviceInput, input, async (parsed): Promise<ExpressRouteCircuitsRoutesTableListResult> =>
          client.listExpressRouteCircuitRoutesTable(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
              devicePath: parsed.devicePath,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuits_list_routes_table_summary",
      description: "Gets the currently advertised routes table summary associated with the express route circuit (long running operation).",
      method: "POST",
      path: `${PEERING}/routeTablesSummary/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: deviceInput,
      handler: (input) =>
        run(deviceInput, input, async (parsed): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> =>
          client.listExpressRouteCircuitRoutesTableSummary(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
              devicePath: parsed.devicePath,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuits_get_peering_stats",
      description: "Gets all stats from an express route circuit peering in a resource group.",
      method: "GET",
      path: `${PEERING}/stats`,
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: peeringInput,
      handler: (input) =>
        run(peeringInput, input, async (parsed): Promise<ExpressRouteCircuitStats> =>
          client.getExpressRouteCircuitPeeringStats(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuits_get_stats",
      description: "Gets all the stats from an express route circuit in a resource group.",
      method: "GET",
      path: `${CIRCUIT}/stats`,
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: circuitInput,
      handler: (input) =>
        run(circuitInput, input, async (parsed): Promise<ExpressRouteCircuitStats> =>
          client.getExpressRouteCircuitStats(circuitParams(parsed), { apiVersion: parsed.apiVersion })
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
