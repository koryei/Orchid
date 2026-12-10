import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationListResult,
  type ClientOptions,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitAuthorization,
  type ExpressRouteCircuitListResult,
  type ExpressRouteCircuitPeering,
  type ExpressRouteCircuitPeeringListResult,
  type ExpressRouteCircuitStats,
  type ExpressRouteCircuitsArpTableListResult,
  type ExpressRouteCircuitsRoutesTableListResult,
  type ExpressRouteCircuitsRoutesTableSummaryListResult,
  type ExpressRouteServiceProviderListResult,
  type RequestOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2016-12-01-swagger";
const SERVER_VERSION = "2016-12-01";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id overriding the client default");
const apiVersion = z.string().min(1).optional().describe("api-version query override, default 2016-12-01");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const circuitName = z.string().min(1).describe("The name of the express route circuit");
const authorizationName = z.string().min(1).describe("The name of the authorization");
const peeringName = z.string().min(1).describe("The name of the peering");
const devicePath = z.string().min(1).describe("The path of the device");

const circuitBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    sku: z
      .object({
        name: z.string().optional(),
        tier: z.enum(["Standard", "Premium"]).optional(),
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
        serviceKey: z.string().optional(),
        serviceProviderNotes: z.string().optional(),
        provisioningState: z.string().optional(),
        gatewayManagerEtag: z.string().optional(),
        serviceProviderProperties: z
          .object({
            serviceProviderName: z.string().optional(),
            peeringLocation: z.string().optional(),
            bandwidthInMbps: z.number().int().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("ExpressRouteCircuit resource payload");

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
  .strict()
  .describe("ExpressRouteCircuitAuthorization resource payload");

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
        peerASN: z.number().int().optional(),
        primaryPeerAddressPrefix: z.string().optional(),
        secondaryPeerAddressPrefix: z.string().optional(),
        primaryAzurePort: z.string().optional(),
        secondaryAzurePort: z.string().optional(),
        sharedKey: z.string().optional(),
        vlanId: z.number().int().optional(),
        provisioningState: z.string().optional(),
        gatewayManagerEtag: z.string().optional(),
        lastModifiedBy: z.string().optional(),
        microsoftPeeringConfig: z
          .object({
            advertisedPublicPrefixes: z.array(z.string()).optional(),
            advertisedPublicPrefixesState: z
              .enum(["NotConfigured", "Configuring", "Configured", "ValidationNeeded"])
              .optional(),
            customerASN: z.number().int().optional(),
            routingRegistryName: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("ExpressRouteCircuitPeering resource payload");

const subscriptionOnly = z.object({ subscriptionId, apiVersion }).strict();
const groupOnly = z.object({ resourceGroupName, subscriptionId, apiVersion }).strict();
const circuitRef = z.object({ resourceGroupName, circuitName, subscriptionId, apiVersion }).strict();
const authorizationRef = circuitRef.extend({ authorizationName }).strict();
const peeringRef = circuitRef.extend({ peeringName }).strict();
const deviceRef = peeringRef.extend({ devicePath }).strict();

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

function requestOptions(parsed: { subscriptionId?: string; apiVersion?: string }): RequestOptions {
  const options: RequestOptions = {};
  if (parsed.subscriptionId !== undefined) {
    options.subscriptionId = parsed.subscriptionId;
  }
  if (parsed.apiVersion !== undefined) {
    options.apiVersion = parsed.apiVersion;
  }
  return options;
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const checked = schema.safeParse(input);
  if (!checked.success) {
    return errorResult(new Error(checked.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(checked.data));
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
        "Gets all the express route circuits in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(subscriptionOnly, input, (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.listAllExpressRouteCircuits(requestOptions(parsed))
        ),
    },
    {
      name: "express_route_service_providers_list",
      description:
        "Gets all the available express route service providers (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(subscriptionOnly, input, (parsed): Promise<ExpressRouteServiceProviderListResult> =>
          client.listExpressRouteServiceProviders(requestOptions(parsed))
        ),
    },
    {
      name: "express_route_circuits_list",
      description:
        "Gets all the express route circuits in a resource group (GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
      operationId: "ExpressRouteCircuits_List",
      inputSchema: groupOnly,
      handler: (input) =>
        run(groupOnly, input, (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.listExpressRouteCircuits(parsed.resourceGroupName, requestOptions(parsed))
        ),
    },
    {
      name: "express_route_circuits_delete",
      description: "Deletes the specified express route circuit (DELETE .../expressRouteCircuits/{circuitName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: circuitRef,
      handler: (input) =>
        run(circuitRef, input, (parsed): Promise<void> =>
          client.deleteExpressRouteCircuit(parsed.resourceGroupName, parsed.circuitName, requestOptions(parsed))
        ),
    },
    {
      name: "express_route_circuits_get",
      description:
        "Gets information about the specified express route circuit (GET .../expressRouteCircuits/{circuitName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: circuitRef,
      handler: (input) =>
        run(circuitRef, input, (parsed): Promise<ExpressRouteCircuit> =>
          client.getExpressRouteCircuit(parsed.resourceGroupName, parsed.circuitName, requestOptions(parsed))
        ),
    },
    {
      name: "express_route_circuits_create_or_update",
      description:
        "Creates or updates an express route circuit (PUT .../expressRouteCircuits/{circuitName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: circuitRef.extend({ body: circuitBody }).strict(),
      handler: (input) =>
        run(circuitRef.extend({ body: circuitBody }).strict(), input, (parsed): Promise<ExpressRouteCircuit> =>
          client.createOrUpdateExpressRouteCircuit(
            parsed.resourceGroupName,
            parsed.circuitName,
            parsed.body,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuit_authorizations_list",
      description:
        "Gets all authorizations in an express route circuit (GET .../expressRouteCircuits/{circuitName}/authorizations).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations",
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: circuitRef,
      handler: (input) =>
        run(circuitRef, input, (parsed): Promise<AuthorizationListResult> =>
          client.listAuthorizations(parsed.resourceGroupName, parsed.circuitName, requestOptions(parsed))
        ),
    },
    {
      name: "express_route_circuit_authorizations_delete",
      description:
        "Deletes the specified authorization from the express route circuit (DELETE .../authorizations/{authorizationName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: authorizationRef,
      handler: (input) =>
        run(authorizationRef, input, (parsed): Promise<void> =>
          client.deleteAuthorization(
            parsed.resourceGroupName,
            parsed.circuitName,
            parsed.authorizationName,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuit_authorizations_get",
      description:
        "Gets the specified authorization from the express route circuit (GET .../authorizations/{authorizationName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: authorizationRef,
      handler: (input) =>
        run(authorizationRef, input, (parsed): Promise<ExpressRouteCircuitAuthorization> =>
          client.getAuthorization(
            parsed.resourceGroupName,
            parsed.circuitName,
            parsed.authorizationName,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuit_authorizations_create_or_update",
      description:
        "Creates or updates an authorization in the express route circuit (PUT .../authorizations/{authorizationName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: authorizationRef.extend({ body: authorizationBody }).strict(),
      handler: (input) =>
        run(
          authorizationRef.extend({ body: authorizationBody }).strict(),
          input,
          (parsed): Promise<ExpressRouteCircuitAuthorization> =>
            client.createOrUpdateAuthorization(
              parsed.resourceGroupName,
              parsed.circuitName,
              parsed.authorizationName,
              parsed.body,
              requestOptions(parsed)
            )
        ),
    },
    {
      name: "express_route_circuit_peerings_list",
      description:
        "Gets all peerings in a specified express route circuit (GET .../expressRouteCircuits/{circuitName}/peerings).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings",
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: circuitRef,
      handler: (input) =>
        run(circuitRef, input, (parsed): Promise<ExpressRouteCircuitPeeringListResult> =>
          client.listPeerings(parsed.resourceGroupName, parsed.circuitName, requestOptions(parsed))
        ),
    },
    {
      name: "express_route_circuit_peerings_delete",
      description: "Deletes the specified peering from the express route circuit (DELETE .../peerings/{peeringName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: peeringRef,
      handler: (input) =>
        run(peeringRef, input, (parsed): Promise<void> =>
          client.deletePeering(
            parsed.resourceGroupName,
            parsed.circuitName,
            parsed.peeringName,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuit_peerings_get",
      description: "Gets the specified peering from the express route circuit (GET .../peerings/{peeringName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: peeringRef,
      handler: (input) =>
        run(peeringRef, input, (parsed): Promise<ExpressRouteCircuitPeering> =>
          client.getPeering(
            parsed.resourceGroupName,
            parsed.circuitName,
            parsed.peeringName,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuit_peerings_create_or_update",
      description: "Creates or updates a peering in the express route circuit (PUT .../peerings/{peeringName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: peeringRef.extend({ body: peeringBody }).strict(),
      handler: (input) =>
        run(peeringRef.extend({ body: peeringBody }).strict(), input, (parsed): Promise<ExpressRouteCircuitPeering> =>
          client.createOrUpdatePeering(
            parsed.resourceGroupName,
            parsed.circuitName,
            parsed.peeringName,
            parsed.body,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuits_list_arp_table",
      description:
        "Gets the currently advertised ARP table associated with the express route circuit (POST .../arpTables/{devicePath}).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}",
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: deviceRef,
      handler: (input) =>
        run(deviceRef, input, (parsed): Promise<ExpressRouteCircuitsArpTableListResult> =>
          client.listArpTable(
            parsed.resourceGroupName,
            parsed.circuitName,
            parsed.peeringName,
            parsed.devicePath,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuits_list_routes_table",
      description:
        "Gets the currently advertised routes table associated with the express route circuit (POST .../routeTables/{devicePath}).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}",
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: deviceRef,
      handler: (input) =>
        run(deviceRef, input, (parsed): Promise<ExpressRouteCircuitsRoutesTableListResult> =>
          client.listRoutesTable(
            parsed.resourceGroupName,
            parsed.circuitName,
            parsed.peeringName,
            parsed.devicePath,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuits_list_routes_table_summary",
      description:
        "Gets the currently advertised routes table summary associated with the express route circuit (POST .../routeTablesSummary/{devicePath}).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: deviceRef,
      handler: (input) =>
        run(deviceRef, input, (parsed): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> =>
          client.listRoutesTableSummary(
            parsed.resourceGroupName,
            parsed.circuitName,
            parsed.peeringName,
            parsed.devicePath,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuits_get_peering_stats",
      description: "Gets stats for an express route circuit peering (GET .../peerings/{peeringName}/stats).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/stats",
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: peeringRef,
      handler: (input) =>
        run(peeringRef, input, (parsed): Promise<ExpressRouteCircuitStats> =>
          client.getPeeringStats(
            parsed.resourceGroupName,
            parsed.circuitName,
            parsed.peeringName,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_circuits_get_stats",
      description: "Gets stats for an express route circuit (GET .../expressRouteCircuits/{circuitName}/stats).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/stats",
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: circuitRef,
      handler: (input) =>
        run(circuitRef, input, (parsed): Promise<ExpressRouteCircuitStats> =>
          client.getStats(parsed.resourceGroupName, parsed.circuitName, requestOptions(parsed))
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
