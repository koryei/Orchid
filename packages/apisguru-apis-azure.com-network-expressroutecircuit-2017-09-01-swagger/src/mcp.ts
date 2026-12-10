import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationListResult,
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
  type PatchTagsObject,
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

/** Semantic MCP server exposing every operation of the ExpressRoute Circuit API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2017-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CIRCUIT_BASE = `${GROUP_BASE}/expressRouteCircuits/{circuitName}`;
const AUTH_BASE = `${CIRCUIT_BASE}/authorizations/{authorizationName}`;
const PEERING_BASE = `${CIRCUIT_BASE}/peerings/{peeringName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group.");

const circuitNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The name of the express route circuit.");

const authorizationNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The name of the authorization.");

const peeringNameSchema = z.string().min(1).max(128).describe("The name of the peering.");

const devicePathSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The path of the device, e.g. 'primary' or '0'.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-09-01).");

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const circuitBodySchema = z
  .object({
    location: z.string().optional().describe("Resource location."),
    tags: tagsSchema.optional(),
    sku: z
      .object({
        name: z.string().optional().describe("The name of the SKU."),
        tier: z.enum(["Standard", "Premium"]).optional().describe("The tier of the SKU."),
        family: z.enum(["UnlimitedData", "MeteredData"]).optional().describe("The family of the SKU."),
      })
      .strict()
      .optional(),
    properties: z
      .object({
        allowClassicOperations: z.boolean().optional(),
        serviceProviderNotes: z.string().optional(),
        serviceProviderProperties: z
          .object({
            serviceProviderName: z.string().optional(),
            peeringLocation: z.string().optional(),
            bandwidthInMbps: z.number().int().optional(),
          })
          .strict()
          .optional(),
        circuitProvisioningState: z.string().optional(),
        serviceProviderProvisioningState: z
          .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const authorizationBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Name of the resource."),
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

const peeringBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Name of the resource."),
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
        gatewayManagerEtag: z.string().optional(),
        lastModifiedBy: z.string().optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const tagsBodySchema = z.object({ tags: tagsSchema.optional() }).strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const groupSchema = z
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

const authorizationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    authorizationName: authorizationNameSchema,
    apiVersion: apiVersionSchema,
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

const devicePathSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    devicePath: devicePathSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const circuitWithBodySchema = circuitSchema.extend({ body: circuitBodySchema }).strict();
const circuitWithTagsSchema = circuitSchema.extend({ body: tagsBodySchema }).strict();
const authorizationWithBodySchema = authorizationSchema.extend({ body: authorizationBodySchema }).strict();
const peeringWithBodySchema = peeringSchema.extend({ body: peeringBodySchema }).strict();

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

async function execute<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  call: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await call(parsed.data));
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
      path: `${SUB_BASE}/expressRouteCircuits`,
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        execute(subscriptionSchema, input, (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.expressRouteCircuitsListAll(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_service_providers_list",
      description: "Gets all the available express route service providers.",
      method: "GET",
      path: `${SUB_BASE}/expressRouteServiceProviders`,
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        execute(subscriptionSchema, input, (parsed): Promise<ExpressRouteServiceProviderListResult> =>
          client.expressRouteServiceProvidersList(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_circuits_list",
      description: "Gets all the express route circuits in a resource group.",
      method: "GET",
      path: `${GROUP_BASE}/expressRouteCircuits`,
      operationId: "ExpressRouteCircuits_List",
      inputSchema: groupSchema,
      handler: (input) =>
        execute(groupSchema, input, (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.expressRouteCircuitsList(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuits_delete",
      description: "Deletes the specified express route circuit (long running operation).",
      method: "DELETE",
      path: CIRCUIT_BASE,
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: circuitSchema,
      handler: (input) =>
        execute(circuitSchema, input, (parsed): Promise<void> =>
          client.expressRouteCircuitsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuits_get",
      description: "Gets information about the specified express route circuit.",
      method: "GET",
      path: CIRCUIT_BASE,
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: circuitSchema,
      handler: (input) =>
        execute(circuitSchema, input, (parsed): Promise<ExpressRouteCircuit> =>
          client.expressRouteCircuitsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuits_update_tags",
      description: "Updates an express route circuit tags.",
      method: "PATCH",
      path: CIRCUIT_BASE,
      operationId: "ExpressRouteCircuits_UpdateTags",
      inputSchema: circuitWithTagsSchema,
      handler: (input) =>
        execute(circuitWithTagsSchema, input, (parsed): Promise<ExpressRouteCircuit> => {
          const body: PatchTagsObject = parsed.body;
          return client.expressRouteCircuitsUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "express_route_circuits_create_or_update",
      description: "Creates or updates an express route circuit (long running operation).",
      method: "PUT",
      path: CIRCUIT_BASE,
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: circuitWithBodySchema,
      handler: (input) =>
        execute(circuitWithBodySchema, input, (parsed): Promise<ExpressRouteCircuit> => {
          const body: ExpressRouteCircuit = parsed.body;
          return client.expressRouteCircuitsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "express_route_circuit_authorizations_list",
      description: "Gets all authorizations in an express route circuit.",
      method: "GET",
      path: `${CIRCUIT_BASE}/authorizations`,
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: circuitSchema,
      handler: (input) =>
        execute(circuitSchema, input, (parsed): Promise<AuthorizationListResult> =>
          client.expressRouteCircuitAuthorizationsList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_authorizations_delete",
      description: "Deletes the specified authorization from the specified express route circuit.",
      method: "DELETE",
      path: AUTH_BASE,
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: authorizationSchema,
      handler: (input) =>
        execute(authorizationSchema, input, (parsed): Promise<void> =>
          client.expressRouteCircuitAuthorizationsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              authorizationName: parsed.authorizationName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_authorizations_get",
      description: "Gets the specified authorization from the specified express route circuit.",
      method: "GET",
      path: AUTH_BASE,
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: authorizationSchema,
      handler: (input) =>
        execute(authorizationSchema, input, (parsed): Promise<ExpressRouteCircuitAuthorization> =>
          client.expressRouteCircuitAuthorizationsGet(
            {
              subscriptionId: parsed.subscriptionId,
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
      description: "Creates or updates an authorization in the specified express route circuit.",
      method: "PUT",
      path: AUTH_BASE,
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: authorizationWithBodySchema,
      handler: (input) =>
        execute(
          authorizationWithBodySchema,
          input,
          (parsed): Promise<ExpressRouteCircuitAuthorization> => {
            const body: ExpressRouteCircuitAuthorization = parsed.body;
            return client.expressRouteCircuitAuthorizationsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                circuitName: parsed.circuitName,
                authorizationName: parsed.authorizationName,
              },
              body,
              { apiVersion: parsed.apiVersion }
            );
          }
        ),
    },
    {
      name: "express_route_circuit_peerings_list",
      description: "Gets all peerings in a specified express route circuit.",
      method: "GET",
      path: `${CIRCUIT_BASE}/peerings`,
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: circuitSchema,
      handler: (input) =>
        execute(circuitSchema, input, (parsed): Promise<ExpressRouteCircuitPeeringListResult> =>
          client.expressRouteCircuitPeeringsList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_peerings_delete",
      description: "Deletes the specified peering from the specified express route circuit.",
      method: "DELETE",
      path: PEERING_BASE,
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: peeringSchema,
      handler: (input) =>
        execute(peeringSchema, input, (parsed): Promise<void> =>
          client.expressRouteCircuitPeeringsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_peerings_get",
      description: "Gets the specified peering from the specified express route circuit.",
      method: "GET",
      path: PEERING_BASE,
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: peeringSchema,
      handler: (input) =>
        execute(peeringSchema, input, (parsed): Promise<ExpressRouteCircuitPeering> =>
          client.expressRouteCircuitPeeringsGet(
            {
              subscriptionId: parsed.subscriptionId,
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
      description: "Creates or updates a peering in the specified express route circuit.",
      method: "PUT",
      path: PEERING_BASE,
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: peeringWithBodySchema,
      handler: (input) =>
        execute(peeringWithBodySchema, input, (parsed): Promise<ExpressRouteCircuitPeering> => {
          const body: ExpressRouteCircuitPeering = parsed.body;
          return client.expressRouteCircuitPeeringsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "express_route_circuits_list_arp_table",
      description: "Gets the currently advertised ARP table associated with the express route circuit.",
      method: "POST",
      path: `${PEERING_BASE}/arpTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: devicePathSchemaInput,
      handler: (input) =>
        execute(devicePathSchemaInput, input, (parsed): Promise<ExpressRouteCircuitsArpTableListResult> =>
          client.expressRouteCircuitsListArpTable(
            {
              subscriptionId: parsed.subscriptionId,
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
      name: "express_route_circuits_list_routes_table",
      description: "Gets the currently advertised routes table associated with the express route circuit.",
      method: "POST",
      path: `${PEERING_BASE}/routeTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: devicePathSchemaInput,
      handler: (input) =>
        execute(devicePathSchemaInput, input, (parsed): Promise<ExpressRouteCircuitsRoutesTableListResult> =>
          client.expressRouteCircuitsListRoutesTable(
            {
              subscriptionId: parsed.subscriptionId,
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
      description: "Gets the currently advertised routes table summary associated with the express route circuit.",
      method: "POST",
      path: `${PEERING_BASE}/routeTablesSummary/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: devicePathSchemaInput,
      handler: (input) =>
        execute(
          devicePathSchemaInput,
          input,
          (parsed): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> =>
            client.expressRouteCircuitsListRoutesTableSummary(
              {
                subscriptionId: parsed.subscriptionId,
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
      description: "Gets all stats from an express route circuit in a resource group for a peering.",
      method: "GET",
      path: `${PEERING_BASE}/stats`,
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: peeringSchema,
      handler: (input) =>
        execute(peeringSchema, input, (parsed): Promise<ExpressRouteCircuitStats> =>
          client.expressRouteCircuitsGetPeeringStats(
            {
              subscriptionId: parsed.subscriptionId,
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
      path: `${CIRCUIT_BASE}/stats`,
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: circuitSchema,
      handler: (input) =>
        execute(circuitSchema, input, (parsed): Promise<ExpressRouteCircuitStats> =>
          client.expressRouteCircuitsGetStats(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
            },
            { apiVersion: parsed.apiVersion }
          )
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
