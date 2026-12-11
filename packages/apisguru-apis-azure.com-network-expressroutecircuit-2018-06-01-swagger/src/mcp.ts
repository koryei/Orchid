import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationListResult,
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

/** Semantic MCP server exposing every operation of the Azure ExpressRoute Circuits API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const CIRCUIT_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}";
const PEERING_BASE = `${CIRCUIT_BASE}/peerings/{peeringName}`;
const CONNECTION_BASE = `${PEERING_BASE}/connections/{connectionName}`;

/** Hard limits that keep hostile MCP input from exhausting the server. */
export const MAX_INPUT_DEPTH = 12;
export const MAX_INPUT_BYTES = 262_144;
const MAX_TEXT = 512;
const MAX_LIST = 1_024;
const UNSAFE_KEYS = ["__proto__", "constructor", "prototype"];

/** Short, bounded, path-safe identifier accepted in URL segments. */
const segment = (limit: number, label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(limit)
    .regex(/^[\w.-]+$/)
    .describe(label);

const subscriptionIdSchema = segment(
  256,
  "The subscription credentials which uniquely identify the Microsoft Azure subscription"
);

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("Client API version override (defaults to 2018-06-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const circuitNameSchema = segment(256, "The name of the express route circuit");

const peeringNameSchema = segment(256, "The name of the peering");

const authorizationNameSchema = segment(256, "The name of the authorization");

const connectionNameSchema = segment(256, "The name of the express route circuit connection");

const devicePathSchema = segment(256, "The path of the device");

const tagsSchema = z
  .record(z.string().min(1).max(128).regex(/^[\w.\-/]+$/), z.string().max(MAX_TEXT))
  .refine((tags) => Object.keys(tags).length <= MAX_LIST, { message: "Too many tags" })
  .describe("Resource tags");

const resourceFields = {
  id: z.string().max(MAX_TEXT).optional().describe("Resource ID"),
  location: z.string().max(MAX_TEXT).optional().describe("Resource location"),
  name: z.string().max(MAX_TEXT).optional().describe("Resource name"),
  tags: tagsSchema.optional(),
  type: z.string().max(MAX_TEXT).optional().describe("Resource type"),
};

const skuSchema = z
  .object({
    family: z.enum(["UnlimitedData", "MeteredData"]).optional(),
    name: z.string().max(MAX_TEXT).optional().describe("The name of the SKU"),
    tier: z.enum(["Standard", "Premium"]).optional(),
  })
  .strict();

const peeringConfigSchema = z
  .object({
    advertisedCommunities: z.array(z.string().max(MAX_TEXT)).max(MAX_LIST).optional(),
    advertisedPublicPrefixes: z.array(z.string().max(MAX_TEXT)).max(MAX_LIST).optional(),
    advertisedPublicPrefixesState: z
      .enum(["NotConfigured", "Configuring", "Configured", "ValidationNeeded"])
      .optional(),
    customerASN: z.number().int().optional(),
    legacyMode: z.number().int().optional(),
    routingRegistryName: z.string().max(MAX_TEXT).optional(),
  })
  .strict();

const statsSchema = z
  .object({
    primarybytesIn: z.number().int().optional(),
    primarybytesOut: z.number().int().optional(),
    secondarybytesIn: z.number().int().optional(),
    secondarybytesOut: z.number().int().optional(),
  })
  .strict();

const subResourceSchema = z.object({ id: z.string().max(MAX_TEXT).optional() }).strict();

const connectionPropertiesSchema = z
  .object({
    addressPrefix: z.string().max(MAX_TEXT).optional(),
    authorizationKey: z.string().max(MAX_TEXT).optional(),
    expressRouteCircuitPeering: subResourceSchema.optional(),
    peerExpressRouteCircuitPeering: subResourceSchema.optional(),
  })
  .strict();

const connectionBodySchema = z
  .object({
    etag: z.string().max(MAX_TEXT).optional(),
    id: z.string().max(MAX_TEXT).optional(),
    name: z.string().max(MAX_TEXT).optional(),
    properties: connectionPropertiesSchema.optional(),
  })
  .strict();

const peeringPropertiesSchema = z
  .object({
    azureASN: z.number().int().optional(),
    connections: z.array(z.lazy(() => connectionBodySchema)).max(MAX_LIST).optional(),
    gatewayManagerEtag: z.string().max(MAX_TEXT).optional(),
    ipv6PeeringConfig: z
      .object({
        microsoftPeeringConfig: peeringConfigSchema.optional(),
        primaryPeerAddressPrefix: z.string().max(MAX_TEXT).optional(),
        secondaryPeerAddressPrefix: z.string().max(MAX_TEXT).optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
      })
      .strict()
      .optional(),
    lastModifiedBy: z.string().max(MAX_TEXT).optional(),
    microsoftPeeringConfig: peeringConfigSchema.optional(),
    peerASN: z.number().int().min(1).max(4294967295).optional(),
    peeringType: z.enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"]).optional(),
    primaryAzurePort: z.string().max(MAX_TEXT).optional(),
    primaryPeerAddressPrefix: z.string().max(MAX_TEXT).optional(),
    provisioningState: z.string().max(MAX_TEXT).optional(),
    secondaryAzurePort: z.string().max(MAX_TEXT).optional(),
    secondaryPeerAddressPrefix: z.string().max(MAX_TEXT).optional(),
    sharedKey: z.string().max(MAX_TEXT).optional(),
    state: z.enum(["Disabled", "Enabled"]).optional(),
    stats: statsSchema.optional(),
    vlanId: z.number().int().optional(),
  })
  .strict();

const peeringBodySchema = z
  .object({
    etag: z.string().max(MAX_TEXT).optional(),
    id: z.string().max(MAX_TEXT).optional(),
    name: z.string().max(MAX_TEXT).optional(),
    properties: peeringPropertiesSchema.optional(),
  })
  .strict();

const authorizationPropertiesSchema = z
  .object({
    authorizationKey: z.string().max(MAX_TEXT).optional(),
    authorizationUseStatus: z.enum(["Available", "InUse"]).optional(),
    provisioningState: z.string().max(MAX_TEXT).optional(),
  })
  .strict();

const authorizationBodySchema = z
  .object({
    etag: z.string().max(MAX_TEXT).optional(),
    id: z.string().max(MAX_TEXT).optional(),
    name: z.string().max(MAX_TEXT).optional(),
    properties: authorizationPropertiesSchema.optional(),
  })
  .strict();

const circuitPropertiesSchema = z
  .object({
    allowClassicOperations: z.boolean().optional(),
    authorizations: z.array(z.lazy(() => authorizationBodySchema)).max(MAX_LIST).optional(),
    circuitProvisioningState: z.string().max(MAX_TEXT).optional(),
    gatewayManagerEtag: z.string().max(MAX_TEXT).optional(),
    peerings: z.array(z.lazy(() => peeringBodySchema)).max(MAX_LIST).optional(),
    provisioningState: z.string().max(MAX_TEXT).optional(),
    serviceKey: z.string().max(MAX_TEXT).optional(),
    serviceProviderNotes: z.string().max(MAX_TEXT).optional(),
    serviceProviderProperties: z
      .object({
        bandwidthInMbps: z.number().int().optional(),
        peeringLocation: z.string().max(MAX_TEXT).optional(),
        serviceProviderName: z.string().max(MAX_TEXT).optional(),
      })
      .strict()
      .optional(),
    serviceProviderProvisioningState: z
      .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
      .optional(),
  })
  .strict();

const circuitBodySchema = z
  .object({
    ...resourceFields,
    etag: z.string().max(MAX_TEXT).optional(),
    properties: circuitPropertiesSchema.optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const tagsObjectSchema = z.object({ tags: tagsSchema.optional() }).strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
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

const circuitWithBodySchema = circuitSchema.extend({ body: circuitBodySchema }).strict();

const circuitWithTagsSchema = circuitSchema.extend({ body: tagsObjectSchema }).strict();

const authorizationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    authorizationName: authorizationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const authorizationWithBodySchema = authorizationSchema.extend({ body: authorizationBodySchema }).strict();

const peeringSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringWithBodySchema = peeringSchema.extend({ body: peeringBodySchema }).strict();

const devicePathSchemaInput = peeringSchema.extend({ devicePath: devicePathSchema }).strict();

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

const connectionWithBodySchema = connectionSchema.extend({ body: connectionBodySchema }).strict();

/** Reject prototype-polluting keys and over-deep structures before Zod runs. */
export function assertSafeInput(value: unknown, depth = 0): string | undefined {
  if (depth > MAX_INPUT_DEPTH) {
    return "Input nesting too deep";
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const problem = assertSafeInput(item, depth + 1);
      if (problem) return problem;
    }
    return undefined;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (UNSAFE_KEYS.includes(key)) {
        return "Unsafe key in input";
      }
      const problem = assertSafeInput(record[key], depth + 1);
      if (problem) return problem;
    }
  }
  return undefined;
}

/** Strip bearer tokens and long opaque secrets from any text before it leaves the server. */
export function redact(text: string): string {
  return text
    .replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [redacted]")
    .replace(/(authorization|shared|service|access|refresh)[-_]?(key|token)\s*[:=]\s*[^\s"',;]+/gi, "$1$2=[redacted]")
    .slice(0, 400);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const message = redact(raw);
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
  const unsafe = assertSafeInput(input);
  if (unsafe) {
    return errorResult(new Error(unsafe));
  }
  if (JSON.stringify(input ?? null).length > MAX_INPUT_BYTES) {
    return errorResult(new Error("Input payload too large"));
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
      path: `${SUBSCRIPTION_BASE}/expressRouteCircuits`,
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.listAllCircuits({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_service_providers_list",
      description: "Gets all the available express route service providers.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/expressRouteServiceProviders`,
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ExpressRouteServiceProviderListResult> =>
          client.listServiceProviders({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_circuits_list",
      description: "Gets all the express route circuits in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
      operationId: "ExpressRouteCircuits_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.listCircuits(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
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
        run(circuitSchema, input, async (parsed): Promise<ExpressRouteCircuit> =>
          client.getCircuit(
            { resourceGroupName: parsed.resourceGroupName, circuitName: parsed.circuitName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuits_create_or_update",
      description: "Creates or updates an express route circuit (long running operation).",
      method: "PUT",
      path: CIRCUIT_BASE,
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: circuitWithBodySchema,
      handler: (input) =>
        run(circuitWithBodySchema, input, async (parsed): Promise<ExpressRouteCircuit> =>
          client.createOrUpdateCircuit(
            { resourceGroupName: parsed.resourceGroupName, circuitName: parsed.circuitName },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuits_update_tags",
      description: "Updates an express route circuit tags (long running operation).",
      method: "PATCH",
      path: CIRCUIT_BASE,
      operationId: "ExpressRouteCircuits_UpdateTags",
      inputSchema: circuitWithTagsSchema,
      handler: (input) =>
        run(circuitWithTagsSchema, input, async (parsed): Promise<ExpressRouteCircuit> =>
          client.updateCircuitTags(
            { resourceGroupName: parsed.resourceGroupName, circuitName: parsed.circuitName },
            parsed.body,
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
        run(circuitSchema, input, async (parsed): Promise<null> => {
          await client.deleteCircuit(
            { resourceGroupName: parsed.resourceGroupName, circuitName: parsed.circuitName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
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
        run(circuitSchema, input, async (parsed): Promise<AuthorizationListResult> =>
          client.listAuthorizations(
            { resourceGroupName: parsed.resourceGroupName, circuitName: parsed.circuitName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_authorizations_get",
      description: "Gets the specified authorization from the specified express route circuit.",
      method: "GET",
      path: `${CIRCUIT_BASE}/authorizations/{authorizationName}`,
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: authorizationSchema,
      handler: (input) =>
        run(authorizationSchema, input, async (parsed): Promise<ExpressRouteCircuitAuthorization> =>
          client.getAuthorization(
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
      path: `${CIRCUIT_BASE}/authorizations/{authorizationName}`,
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: authorizationWithBodySchema,
      handler: (input) =>
        run(authorizationWithBodySchema, input, async (parsed): Promise<ExpressRouteCircuitAuthorization> =>
          client.createOrUpdateAuthorization(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              authorizationName: parsed.authorizationName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_authorizations_delete",
      description: "Deletes the specified authorization from the specified express route circuit (long running operation).",
      method: "DELETE",
      path: `${CIRCUIT_BASE}/authorizations/{authorizationName}`,
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: authorizationSchema,
      handler: (input) =>
        run(authorizationSchema, input, async (parsed): Promise<null> => {
          await client.deleteAuthorization(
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
      path: `${CIRCUIT_BASE}/peerings`,
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, async (parsed): Promise<ExpressRouteCircuitPeeringListResult> =>
          client.listPeerings(
            { resourceGroupName: parsed.resourceGroupName, circuitName: parsed.circuitName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_peerings_get",
      description: "Gets the specified peering for the express route circuit.",
      method: "GET",
      path: PEERING_BASE,
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<ExpressRouteCircuitPeering> =>
          client.getPeering(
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
      path: PEERING_BASE,
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: peeringWithBodySchema,
      handler: (input) =>
        run(peeringWithBodySchema, input, async (parsed): Promise<ExpressRouteCircuitPeering> =>
          client.createOrUpdatePeering(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_peerings_delete",
      description: "Deletes the specified peering from the specified express route circuit (long running operation).",
      method: "DELETE",
      path: PEERING_BASE,
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<null> => {
          await client.deletePeering(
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
      description: "Gets the currently advertised ARP table associated with the express route circuit (long running).",
      method: "POST",
      path: `${PEERING_BASE}/arpTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: devicePathSchemaInput,
      handler: (input) =>
        run(devicePathSchemaInput, input, async (parsed): Promise<ExpressRouteCircuitsArpTableListResult> =>
          client.listArpTable(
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
      name: "express_route_circuits_list_routes_table",
      description: "Gets the currently advertised routes table associated with the express route circuit (long running).",
      method: "POST",
      path: `${PEERING_BASE}/routeTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: devicePathSchemaInput,
      handler: (input) =>
        run(devicePathSchemaInput, input, async (parsed): Promise<ExpressRouteCircuitsRoutesTableListResult> =>
          client.listRoutesTable(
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
      description: "Gets the currently advertised routes table summary associated with the circuit (long running).",
      method: "POST",
      path: `${PEERING_BASE}/routeTablesSummary/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: devicePathSchemaInput,
      handler: (input) =>
        run(devicePathSchemaInput, input, async (parsed): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> =>
          client.listRoutesTableSummary(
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
      path: `${PEERING_BASE}/stats`,
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<ExpressRouteCircuitStats> =>
          client.getPeeringStats(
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
      path: `${CIRCUIT_BASE}/stats`,
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: circuitSchema,
      handler: (input) =>
        run(circuitSchema, input, async (parsed): Promise<ExpressRouteCircuitStats> =>
          client.getCircuitStats(
            { resourceGroupName: parsed.resourceGroupName, circuitName: parsed.circuitName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_connections_get",
      description: "Gets the specified Express Route Circuit Connection from the specified express route circuit.",
      method: "GET",
      path: CONNECTION_BASE,
      operationId: "ExpressRouteCircuitConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<ExpressRouteCircuitConnection> =>
          client.getConnection(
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
      description: "Creates or updates a Express Route Circuit Connection (long running operation).",
      method: "PUT",
      path: CONNECTION_BASE,
      operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
      inputSchema: connectionWithBodySchema,
      handler: (input) =>
        run(connectionWithBodySchema, input, async (parsed): Promise<ExpressRouteCircuitConnection> =>
          client.createOrUpdateConnection(
            {
              resourceGroupName: parsed.resourceGroupName,
              circuitName: parsed.circuitName,
              peeringName: parsed.peeringName,
              connectionName: parsed.connectionName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_circuit_connections_delete",
      description: "Deletes the specified Express Route Circuit Connection (long running operation).",
      method: "DELETE",
      path: CONNECTION_BASE,
      operationId: "ExpressRouteCircuitConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<null> => {
          await client.deleteConnection(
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
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
