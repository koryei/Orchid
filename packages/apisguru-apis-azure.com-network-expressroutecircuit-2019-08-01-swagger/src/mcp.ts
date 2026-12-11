import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  assertNoPrototypePollution,
  type ClientOptions,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitAuthorization,
  type ExpressRouteCircuitConnection,
  type ExpressRouteCircuitPeering,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const P_CIRCUITS_SUB =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits";
const P_PROVIDERS =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders";
const P_CIRCUITS_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const P_CIRCUIT = `${P_CIRCUITS_RG}/{circuitName}`;
const P_AUTHORIZATIONS = `${P_CIRCUIT}/authorizations`;
const P_AUTHORIZATION = `${P_AUTHORIZATIONS}/{authorizationName}`;
const P_PEERINGS = `${P_CIRCUIT}/peerings`;
const P_PEERING = `${P_PEERINGS}/{peeringName}`;
const P_ARP_TABLE = `${P_PEERING}/arpTables/{devicePath}`;
const P_CONNECTIONS = `${P_PEERING}/connections`;
const P_CONNECTION = `${P_CONNECTIONS}/{connectionName}`;
const P_PEER_CONNECTIONS = `${P_PEERING}/peerConnections`;
const P_PEER_CONNECTION = `${P_PEER_CONNECTIONS}/{connectionName}`;
const P_ROUTES_TABLE = `${P_PEERING}/routeTables/{devicePath}`;
const P_ROUTES_TABLE_SUMMARY = `${P_PEERING}/routeTablesSummary/{devicePath}`;
const P_PEERING_STATS = `${P_PEERING}/stats`;
const P_CIRCUIT_STATS = `${P_CIRCUIT}/stats`;

/** Hard ceilings that keep every schema linear-time and bounded in memory. */
const MAX_NAME_CHARS = 256;
const MAX_TEXT_CHARS = 4096;
const MAX_ARRAY_ITEMS = 128;
const MAX_RECORD_KEYS = 64;
const MAX_BODY_DEPTH = 6;

const FORBIDDEN_KEYS = new Set<string>(["__proto__", "prototype", "constructor"]);

/** Reject control characters, origin overrides and traversal in a name. */
function unsafeName(value: string): boolean {
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    return true;
  }
  if (value.includes("://") || value.startsWith("//")) {
    return true;
  }
  return value.split(/[\\/]+/).some((segment) => segment === "." || segment === "..");
}

function isSafeRecord(value: Record<string, unknown>): boolean {
  return !Object.keys(value).some((key) => FORBIDDEN_KEYS.has(key));
}

const nameSchema = z
  .string()
  .min(1)
  .max(MAX_NAME_CHARS)
  .refine((value) => !unsafeName(value), {
    message: "must not contain control characters, origin overrides or path traversal",
  });

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/, "must look like 2019-08-01")
  .optional()
  .describe("Client API version query parameter, e.g. 2019-08-01");

const subscriptionIdSchema = nameSchema.describe(
  "The subscription credentials which uniquely identify the Microsoft Azure subscription"
);

const resourceGroupNameSchema = nameSchema.describe("The name of the resource group");

const circuitNameSchema = nameSchema.describe("The name of the express route circuit");

const authorizationNameSchema = nameSchema.describe("The name of the authorization");

const peeringNameSchema = nameSchema.describe("The name of the peering");

const connectionNameSchema = nameSchema.describe("The name of the express route circuit connection");

const devicePathSchema = nameSchema.describe("The path of the device");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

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

const authorizationSchema = circuitSchema
  .extend({ authorizationName: authorizationNameSchema })
  .strict();

const peeringSchema = circuitSchema.extend({ peeringName: peeringNameSchema }).strict();

const connectionSchema = peeringSchema.extend({ connectionName: connectionNameSchema }).strict();

const deviceSchema = peeringSchema.extend({ devicePath: devicePathSchema }).strict();

const tagKeySchema = z.string().min(1).max(MAX_NAME_CHARS);
const tagValueSchema = z.string().max(MAX_TEXT_CHARS);

const tagsSchema = z
  .record(tagValueSchema)
  .refine((value) => Object.keys(value).length <= MAX_RECORD_KEYS, {
    message: `at most ${MAX_RECORD_KEYS} tags`,
  })
  .refine(isSafeRecord, { message: "prototype-polluting tag keys are rejected" })
  .optional()
  .describe("Resource tags");

const skuSchema = z
  .object({
    name: z.string().max(MAX_NAME_CHARS).optional().describe("The name of the SKU"),
    tier: z.enum(["Standard", "Premium", "Basic", "Local"]).optional(),
    family: z.enum(["UnlimitedData", "MeteredData"]).optional(),
  })
  .strict();

/** Bounded, non-nesting property bag (no arbitrary depth, no polluted keys). */
const propertyValueSchema = z.union([
  z.string().max(MAX_TEXT_CHARS),
  z.number(),
  z.boolean(),
  z.null(),
]);

const propertiesSchema = z
  .record(propertyValueSchema)
  .refine((value) => Object.keys(value).length <= MAX_RECORD_KEYS, {
    message: `at most ${MAX_RECORD_KEYS} properties`,
  })
  .refine(isSafeRecord, { message: "prototype-polluting property keys are rejected" });

const circuitUpdateSchema = circuitSchema
  .merge(z.object({ tags: tagsSchema }).strict())
  .describe("Updates an express route circuit tags");

const circuitCreateSchema = circuitSchema
  .merge(
    z
      .object({
        id: z.string().max(MAX_TEXT_CHARS).optional(),
        location: z.string().max(MAX_NAME_CHARS).optional(),
        tags: tagsSchema,
        sku: skuSchema.optional(),
        properties: propertiesSchema.optional().describe("Properties of ExpressRouteCircuit"),
      })
      .strict()
  )
  .describe("Parameters supplied to the create or update express route circuit operation");

const authorizationBodySchema = z
  .object({
    id: z.string().max(MAX_TEXT_CHARS).optional(),
    name: z.string().max(MAX_NAME_CHARS).optional(),
    properties: z
      .object({
        authorizationKey: z.string().max(MAX_TEXT_CHARS).optional(),
        authorizationUseStatus: z.enum(["Available", "InUse"]).optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const authorizationCreateSchema = authorizationSchema
  .merge(z.object({ body: authorizationBodySchema }).strict())
  .describe("Parameters supplied to the create or update express route circuit authorization");

const peeringBodySchema = z
  .object({
    id: z.string().max(MAX_TEXT_CHARS).optional(),
    name: z.string().max(MAX_NAME_CHARS).optional(),
    properties: z
      .object({
        peeringType: z
          .enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"])
          .optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
        vlanId: z.number().int().min(0).max(4095).optional(),
        peerASN: z.number().int().min(0).max(4_294_967_295).optional(),
        azureASN: z.number().int().min(0).max(4_294_967_295).optional(),
        primaryPeerAddressPrefix: z.string().max(MAX_NAME_CHARS).optional(),
        secondaryPeerAddressPrefix: z.string().max(MAX_NAME_CHARS).optional(),
        primaryAzurePort: z.string().max(MAX_NAME_CHARS).optional(),
        secondaryAzurePort: z.string().max(MAX_NAME_CHARS).optional(),
        sharedKey: z.string().max(MAX_TEXT_CHARS).optional(),
        gatewayManagerEtag: z.string().max(MAX_NAME_CHARS).optional(),
        lastModifiedBy: z.string().max(MAX_NAME_CHARS).optional(),
        routeFilter: z.object({ id: z.string().max(MAX_TEXT_CHARS).optional() }).strict().optional(),
        expressRouteConnection: z
          .object({ id: z.string().max(MAX_TEXT_CHARS).optional() })
          .strict()
          .optional(),
        microsoftPeeringConfig: z
          .object({
            advertisedPublicPrefixes: z
              .array(z.string().max(MAX_NAME_CHARS))
              .max(MAX_ARRAY_ITEMS)
              .optional(),
            advertisedCommunities: z
              .array(z.string().max(MAX_NAME_CHARS))
              .max(MAX_ARRAY_ITEMS)
              .optional(),
            customerASN: z.number().int().min(0).max(4_294_967_295).optional(),
            legacyMode: z.number().int().min(0).max(4_294_967_295).optional(),
            routingRegistryName: z.string().max(MAX_NAME_CHARS).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const peeringCreateSchema = peeringSchema
  .merge(z.object({ body: peeringBodySchema }).strict())
  .describe("Parameters supplied to the create or update express route circuit peering operation");

const connectionBodySchema = z
  .object({
    id: z.string().max(MAX_TEXT_CHARS).optional(),
    name: z.string().max(MAX_NAME_CHARS).optional(),
    properties: z
      .object({
        addressPrefix: z.string().max(MAX_NAME_CHARS).optional(),
        authorizationKey: z.string().max(MAX_TEXT_CHARS).optional(),
        expressRouteCircuitPeering: z
          .object({ id: z.string().max(MAX_TEXT_CHARS).optional() })
          .strict()
          .optional(),
        peerExpressRouteCircuitPeering: z
          .object({ id: z.string().max(MAX_TEXT_CHARS).optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const connectionCreateSchema = connectionSchema
  .merge(z.object({ body: connectionBodySchema }).strict())
  .describe("Parameters supplied to the create or update express route circuit connection");

/** Measure nesting depth without recursing unboundedly. */
function exceedsDepth(value: unknown, limit: number): boolean {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      return false;
    }
    const { node, depth } = entry;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (depth >= limit) {
      return true;
    }
    const children = Array.isArray(node) ? node : Object.values(node as Record<string, unknown>);
    for (const child of children) {
      stack.push({ node: child, depth: depth + 1 });
    }
  }
  return false;
}

function guardPayload(input: unknown): string | null {
  if (exceedsDepth(input, MAX_BODY_DEPTH)) {
    return "Invalid input: payload nesting exceeds the supported depth";
  }
  try {
    assertNoPrototypePollution(input);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid input";
    return `Invalid input: ${message}`;
  }
  return null;
}

/** Reinterpret a validated payload as the SDK's structural type. */
function cast<Out>(value: unknown): Out {
  return value as Out;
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

const SECRET_PATTERN = /(bearer\s+)[^\s,;]+/gi;
const SECRET_ASSIGNMENT = /((?:token|secret|key|password|authorization)\s*[=:]\s*)[^\s,;&]+/gi;

/** Strip credentials from any message that leaves the process. */
function redact(message: string): string {
  return message.replace(SECRET_PATTERN, "$1[redacted]").replace(SECRET_ASSIGNMENT, "$1[redacted]");
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map(
      (issue) => `${issue.path.join(".") || "input"}: ${issue.message}`
    );
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
  const message = redact(error instanceof Error ? error.message : "Unknown error");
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
  const guard = guardPayload(input);
  if (guard !== null) {
    return { content: [{ type: "text", text: guard }], isError: true };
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) => run(spec.inputSchema, input, spec.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool({
      name: "express_route_circuits_list_all",
      description: "Gets all the express route circuits in a subscription.",
      method: "GET",
      path: P_CIRCUITS_SUB,
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: subscriptionSchema,
      execute: (parsed) => client.expressRouteCircuitsListAll(parsed),
    }),
    makeTool({
      name: "express_route_service_providers_list",
      description: "Gets all the available express route service providers.",
      method: "GET",
      path: P_PROVIDERS,
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: subscriptionSchema,
      execute: (parsed) => client.expressRouteServiceProvidersList(parsed),
    }),
    makeTool({
      name: "express_route_circuits_list",
      description: "Gets all the express route circuits in a resource group.",
      method: "GET",
      path: P_CIRCUITS_RG,
      operationId: "ExpressRouteCircuits_List",
      inputSchema: resourceGroupSchema,
      execute: (parsed) => client.expressRouteCircuitsList(parsed),
    }),
    makeTool({
      name: "express_route_circuits_delete",
      description: "Deletes the specified express route circuit.",
      method: "DELETE",
      path: P_CIRCUIT,
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: circuitSchema,
      execute: (parsed) => client.expressRouteCircuitsDelete(parsed),
    }),
    makeTool({
      name: "express_route_circuits_get",
      description: "Gets information about the specified express route circuit.",
      method: "GET",
      path: P_CIRCUIT,
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: circuitSchema,
      execute: (parsed) => client.expressRouteCircuitsGet(parsed),
    }),
    makeTool({
      name: "express_route_circuits_update_tags",
      description: "Updates an express route circuit tags.",
      method: "PATCH",
      path: P_CIRCUIT,
      operationId: "ExpressRouteCircuits_UpdateTags",
      inputSchema: circuitUpdateSchema,
      execute: (parsed) => client.expressRouteCircuitsUpdateTags(parsed, { tags: parsed.tags }),
    }),
    makeTool({
      name: "express_route_circuits_create_or_update",
      description: "Creates or updates an express route circuit.",
      method: "PUT",
      path: P_CIRCUIT,
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: circuitCreateSchema,
      execute: (parsed) =>
        client.expressRouteCircuitsCreateOrUpdate(
          parsed,
          cast<ExpressRouteCircuit>({
            id: parsed.id,
            location: parsed.location,
            tags: parsed.tags,
            sku: parsed.sku,
            properties: parsed.properties,
          })
        ),
    }),
    makeTool({
      name: "express_route_circuit_authorizations_list",
      description: "Gets all authorizations in an express route circuit.",
      method: "GET",
      path: P_AUTHORIZATIONS,
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: circuitSchema,
      execute: (parsed) => client.expressRouteCircuitAuthorizationsList(parsed),
    }),
    makeTool({
      name: "express_route_circuit_authorizations_delete",
      description: "Deletes the specified authorization from the specified express route circuit.",
      method: "DELETE",
      path: P_AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: authorizationSchema,
      execute: (parsed) => client.expressRouteCircuitAuthorizationsDelete(parsed),
    }),
    makeTool({
      name: "express_route_circuit_authorizations_get",
      description: "Gets the specified authorization from the specified express route circuit.",
      method: "GET",
      path: P_AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: authorizationSchema,
      execute: (parsed) => client.expressRouteCircuitAuthorizationsGet(parsed),
    }),
    makeTool({
      name: "express_route_circuit_authorizations_create_or_update",
      description: "Creates or updates an authorization in the specified express route circuit.",
      method: "PUT",
      path: P_AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: authorizationCreateSchema,
      execute: (parsed) =>
        client.expressRouteCircuitAuthorizationsCreateOrUpdate(
          parsed,
          cast<ExpressRouteCircuitAuthorization>(parsed.body)
        ),
    }),
    makeTool({
      name: "express_route_circuit_peerings_list",
      description: "Gets all peerings in a specified express route circuit.",
      method: "GET",
      path: P_PEERINGS,
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: circuitSchema,
      execute: (parsed) => client.expressRouteCircuitPeeringsList(parsed),
    }),
    makeTool({
      name: "express_route_circuit_peerings_delete",
      description: "Deletes the specified peering from the specified express route circuit.",
      method: "DELETE",
      path: P_PEERING,
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: peeringSchema,
      execute: (parsed) => client.expressRouteCircuitPeeringsDelete(parsed),
    }),
    makeTool({
      name: "express_route_circuit_peerings_get",
      description: "Gets the specified peering for the express route circuit.",
      method: "GET",
      path: P_PEERING,
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: peeringSchema,
      execute: (parsed) => client.expressRouteCircuitPeeringsGet(parsed),
    }),
    makeTool({
      name: "express_route_circuit_peerings_create_or_update",
      description: "Creates or updates a peering in the specified express route circuits.",
      method: "PUT",
      path: P_PEERING,
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: peeringCreateSchema,
      execute: (parsed) =>
        client.expressRouteCircuitPeeringsCreateOrUpdate(
          parsed,
          cast<ExpressRouteCircuitPeering>(parsed.body)
        ),
    }),
    makeTool({
      name: "express_route_circuits_list_arp_table",
      description:
        "Gets the currently advertised ARP table associated with the express route circuit in a resource group.",
      method: "POST",
      path: P_ARP_TABLE,
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: deviceSchema,
      execute: (parsed) => client.expressRouteCircuitsListArpTable(parsed),
    }),
    makeTool({
      name: "express_route_circuit_connections_list",
      description:
        "Gets all global reach connections associated with a private peering in an express route circuit.",
      method: "GET",
      path: P_CONNECTIONS,
      operationId: "ExpressRouteCircuitConnections_List",
      inputSchema: peeringSchema,
      execute: (parsed) => client.expressRouteCircuitConnectionsList(parsed),
    }),
    makeTool({
      name: "express_route_circuit_connections_delete",
      description:
        "Deletes the specified Express Route Circuit Connection from the specified express route circuit.",
      method: "DELETE",
      path: P_CONNECTION,
      operationId: "ExpressRouteCircuitConnections_Delete",
      inputSchema: connectionSchema,
      execute: (parsed) => client.expressRouteCircuitConnectionsDelete(parsed),
    }),
    makeTool({
      name: "express_route_circuit_connections_get",
      description:
        "Gets the specified Express Route Circuit Connection from the specified express route circuit.",
      method: "GET",
      path: P_CONNECTION,
      operationId: "ExpressRouteCircuitConnections_Get",
      inputSchema: connectionSchema,
      execute: (parsed) => client.expressRouteCircuitConnectionsGet(parsed),
    }),
    makeTool({
      name: "express_route_circuit_connections_create_or_update",
      description:
        "Creates or updates a Express Route Circuit Connection in the specified express route circuits.",
      method: "PUT",
      path: P_CONNECTION,
      operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
      inputSchema: connectionCreateSchema,
      execute: (parsed) =>
        client.expressRouteCircuitConnectionsCreateOrUpdate(
          parsed,
          cast<ExpressRouteCircuitConnection>(parsed.body)
        ),
    }),
    makeTool({
      name: "peer_express_route_circuit_connections_list",
      description:
        "Gets all global reach peer connections associated with a private peering in an express route circuit.",
      method: "GET",
      path: P_PEER_CONNECTIONS,
      operationId: "PeerExpressRouteCircuitConnections_List",
      inputSchema: peeringSchema,
      execute: (parsed) => client.peerExpressRouteCircuitConnectionsList(parsed),
    }),
    makeTool({
      name: "peer_express_route_circuit_connections_get",
      description:
        "Gets the specified Peer Express Route Circuit Connection from the specified express route circuit.",
      method: "GET",
      path: P_PEER_CONNECTION,
      operationId: "PeerExpressRouteCircuitConnections_Get",
      inputSchema: connectionSchema,
      execute: (parsed) => client.peerExpressRouteCircuitConnectionsGet(parsed),
    }),
    makeTool({
      name: "express_route_circuits_list_routes_table",
      description:
        "Gets the currently advertised routes table associated with the express route circuit in a resource group.",
      method: "POST",
      path: P_ROUTES_TABLE,
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: deviceSchema,
      execute: (parsed) => client.expressRouteCircuitsListRoutesTable(parsed),
    }),
    makeTool({
      name: "express_route_circuits_list_routes_table_summary",
      description:
        "Gets the currently advertised routes table summary associated with the express route circuit in a resource group.",
      method: "POST",
      path: P_ROUTES_TABLE_SUMMARY,
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: deviceSchema,
      execute: (parsed) => client.expressRouteCircuitsListRoutesTableSummary(parsed),
    }),
    makeTool({
      name: "express_route_circuits_get_peering_stats",
      description: "Gets all stats from an express route circuit in a resource group.",
      method: "GET",
      path: P_PEERING_STATS,
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: peeringSchema,
      execute: (parsed) => client.expressRouteCircuitsGetPeeringStats(parsed),
    }),
    makeTool({
      name: "express_route_circuits_get_stats",
      description: "Gets all the stats from an express route circuit in a resource group.",
      method: "GET",
      path: P_CIRCUIT_STATS,
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: circuitSchema,
      execute: (parsed) => client.expressRouteCircuitsGetStats(parsed),
    }),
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
