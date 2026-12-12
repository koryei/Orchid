/**
 * Semantic MCP surface for the Azure Network Management API.
 *
 * Each OpenAPI operation becomes one tool row: a parameter scope, an optional
 * body schema and the SDK method it dispatches to. Tools are built from the
 * table, so adding an endpoint never means hand-writing a handler.
 */
import { z } from "zod";
import { ApiError, OrchidClient, redactSecrets } from "./client";
import {
  connectionBodySchema,
  gatewayBodySchema,
  localGatewayBodySchema,
  resetSharedKeyBodySchema,
  sharedKeyBodySchema,
  tagsBodySchema,
  vpnClientIpsecParametersSchema,
  vpnClientParametersSchema,
  vpnDeviceScriptParametersSchema,
} from "./schemas";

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

/** Semantic MCP server exposing every operation of the Azure Network Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum nesting depth accepted from an MCP caller. */
const MAX_INPUT_DEPTH = 32;
/** Maximum number of values accepted from an MCP caller. */
const MAX_INPUT_NODES = 20_000;
/** Maximum length of a single MCP string value. */
const MAX_INPUT_STRING = 64 * 1024;

/** Keys that could rewrite an object prototype when merged. */
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Control characters (including CR/LF/NUL) are rejected everywhere. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Percent-encoded path separators and dot segments. */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/** Reason a hostile payload was rejected, or null when it is safe. */
function findUnsafeInput(
  value: unknown,
  depth = 0,
  seen: WeakSet<object> = new WeakSet(),
  budget = { nodes: 0 }
): string | null {
  if (depth > MAX_INPUT_DEPTH) {
    return `input nesting exceeds ${MAX_INPUT_DEPTH} levels`;
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_INPUT_NODES) {
    return `input exceeds ${MAX_INPUT_NODES} values`;
  }
  if (typeof value === "string") {
    return value.length > MAX_INPUT_STRING ? `string value exceeds ${MAX_INPUT_STRING} characters` : null;
  }
  if (value === null || typeof value !== "object") {
    return null;
  }
  if (seen.has(value)) {
    return "cyclic input rejected";
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (const entry of value) {
      const reason = findUnsafeInput(entry, depth + 1, seen, budget);
      if (reason !== null) {
        return reason;
      }
    }
    return null;
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (POLLUTION_KEYS.has(key)) {
      return `prototype pollution key rejected: ${key}`;
    }
    if (CONTROL_CHARS.test(key)) {
      return "control character in object key rejected";
    }
    const reason = findUnsafeInput((value as Record<string, unknown>)[key], depth + 1, seen, budget);
    if (reason !== null) {
      return reason;
    }
  }
  return null;
}

/**
 * Reject hostile MCP payloads (deep nesting, cycles, oversized strings and
 * prototype-polluting keys) before Zod ever walks them.
 */
export function assertSafeMcpInput(input: unknown): void {
  const reason = findUnsafeInput(input);
  if (reason !== null) {
    throw new RangeError(`Unsafe MCP input: ${reason}`);
  }
}

/** A single URL path segment: no separators, no dot segments, no control characters. */
function safeSegment(maxLength: number, pattern?: RegExp): z.ZodType<string, z.ZodTypeDef, string> {
  const base =
    pattern === undefined ? z.string().min(1).max(maxLength) : z.string().min(1).max(maxLength).regex(pattern);
  return base
    .refine((value) => !CONTROL_CHARS.test(value), { message: "control characters are not allowed" })
    .refine((value) => !value.includes("/") && !value.includes("\\"), { message: "path separators are not allowed" })
    .refine((value) => !value.includes(".."), { message: "dot segments are not allowed" })
    .refine((value) => !value.includes("%") && !ENCODED_TRAVERSAL.test(value), {
      message: "percent-encoded characters are not allowed",
    })
    .refine((value) => !POLLUTION_KEYS.has(value), { message: "prototype keys are not allowed" });
}

const subscriptionIdSchema = safeSegment(256, /^[0-9a-zA-Z._-]+$/).describe(
  "The subscription credentials which uniquely identify the Microsoft Azure subscription"
);

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2018-10-01)");

const resourceGroupNameSchema = safeSegment(90, /^[-\w.()]+$/).describe("The name of the resource group");

const connectionNameSchema = safeSegment(256).describe("The name of the virtual network gateway connection");

const gatewayNameSchema = safeSegment(256).describe("The name of the virtual network gateway");

const localGatewayNameSchema = safeSegment(256).describe("The name of the local network gateway");

/** Every tool input includes the subscription, the resource group and an api-version override. */
const SCOPES = {
  rg: {
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  },
  conn: {
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayConnectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
  },
  gw: {
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    apiVersion: apiVersionSchema,
  },
  lgw: {
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    localNetworkGatewayName: localGatewayNameSchema,
    apiVersion: apiVersionSchema,
  },
} as const;

/** One of the four parameter scopes a tool may declare. */
type ScopeName = keyof typeof SCOPES;

const peerSchema = safeSegment(64).optional().describe("The IP address of the peer");
const gatewayVipSchema = safeSegment(64).optional().describe("Virtual network gateway vip address");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Narrow a validated MCP payload to the SDK's structural type. */
function asBody<T>(value: unknown): T {
  return value as T;
}

interface ToolSpec<Schema extends z.ZodTypeAny, Out> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<Out>;
}

function makeTool<Schema extends z.ZodTypeAny, Out>(spec: ToolSpec<Schema, Out>): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown) => {
      try {
        assertSafeMcpInput(input);
      } catch (error) {
        return errorResult(error);
      }
      const parsed = spec.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await spec.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Body kind of a tool row: `0` none, `1` extra path/query field, `2` request body. */
type RowKind = "0" | "p" | "b";

/** One MCP tool row: scope, extra field or body, SDK method, endpoint and description. */
interface ToolRow {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly scope: ScopeName;
  readonly kind: RowKind;
  /** Extra input field name, or the body field name for `b` rows. */
  readonly field?: string;
  readonly body?: z.ZodTypeAny;
  readonly extra?: z.ZodTypeAny;
  /** SDK method to call, with the parsed input. */
  readonly call: (client: OrchidClient, input: Record<string, unknown>) => Promise<unknown>;
}

const scopeParams = (scope: ScopeName, input: Record<string, unknown>): Record<string, unknown> => {
  const keys = Object.keys(SCOPES[scope]);
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    if (key !== "apiVersion" && input[key] !== undefined) {
      out[key] = input[key];
    }
  }
  return out;
};

const options = (input: Record<string, unknown>): { apiVersion?: string } => ({
  apiVersion: input.apiVersion as string | undefined,
});

/** Call one SDK method with scope parameters, an optional body and per-call options. */
const dispatch = (
  scope: ScopeName,
  method: string,
  bodyField?: string
): ((client: OrchidClient, input: Record<string, unknown>) => Promise<unknown>) => {
  return (client, input) => {
    const fn = (client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>)[method]!;
    const params = scopeParams(scope, input);
    const opts = options(input);
    if (bodyField === undefined) {
      return fn.call(client, params, opts);
    }
    return fn.call(client, params, asBody<unknown>(input[bodyField]), opts);
  };
};

/** Call the SDK method that takes a peer address (required or optional). */
const dispatchPeer = (
  scope: ScopeName,
  method: string,
  required: boolean
): ((client: OrchidClient, input: Record<string, unknown>) => Promise<unknown>) => {
  return (client, input) => {
    const fn = (client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>)[method]!;
    const peer = input.peer as string | undefined;
    if (required || peer !== undefined) {
      return fn.call(client, scopeParams(scope, input), peer, options(input));
    }
    return fn.call(client, scopeParams(scope, input), options(input));
  };
};

/** Call the SDK reset method with an optional gateway VIP. */
const dispatchVip =
  (scope: ScopeName, method: string) =>
  (client: OrchidClient, input: Record<string, unknown>): Promise<unknown> => {
    const fn = (client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>)[method]!;
    const vip = input.gatewayVip as string | undefined;
    return vip === undefined
      ? fn.call(client, scopeParams(scope, input), options(input))
      : fn.call(client, scopeParams(scope, input), vip, options(input));
  };

const C = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONN = `${C}/{virtualNetworkGatewayConnectionName}`;
const G = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GW = `${G}/{virtualNetworkGatewayName}`;
const L = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LGW = `${L}/{localNetworkGatewayName}`;

/** Every MCP tool of the document, one row per OpenAPI operation. */
const TOOL_ROWS: readonly ToolRow[] = [
  {
    name: "virtual_network_gateway_connections_list",
    description: "Retrieves all the virtual network gateway connections created in a resource group.",
    method: "GET",
    path: C,
    operationId: "VirtualNetworkGatewayConnections_List",
    scope: "rg",
    kind: "0",
    call: dispatch("rg", "listConnections"),
  },
  {
    name: "virtual_network_gateway_connections_get",
    description: "Gets the specified virtual network gateway connection by resource group.",
    method: "GET",
    path: CONN,
    operationId: "VirtualNetworkGatewayConnections_Get",
    scope: "conn",
    kind: "0",
    call: dispatch("conn", "getConnection"),
  },
  {
    name: "virtual_network_gateway_connections_create_or_update",
    description: "Creates or updates a virtual network gateway connection in the specified resource group.",
    method: "PUT",
    path: CONN,
    operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
    scope: "conn",
    kind: "b",
    field: "connection",
    body: connectionBodySchema,
    call: dispatch("conn", "createOrUpdateConnection", "connection"),
  },
  {
    name: "virtual_network_gateway_connections_update_tags",
    description: "Updates a virtual network gateway connection tags.",
    method: "PATCH",
    path: CONN,
    operationId: "VirtualNetworkGatewayConnections_UpdateTags",
    scope: "conn",
    kind: "b",
    field: "parameters",
    body: tagsBodySchema,
    call: dispatch("conn", "updateConnectionTags", "parameters"),
  },
  {
    name: "virtual_network_gateway_connections_delete",
    description: "Deletes the specified virtual network gateway connection (long running).",
    method: "DELETE",
    path: CONN,
    operationId: "VirtualNetworkGatewayConnections_Delete",
    scope: "conn",
    kind: "0",
    call: dispatch("conn", "deleteConnection"),
  },
  {
    name: "virtual_network_gateway_connections_get_shared_key",
    description: "Retrieves the shared key of a virtual network gateway connection.",
    method: "GET",
    path: `${CONN}/sharedkey`,
    operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
    scope: "conn",
    kind: "0",
    call: dispatch("conn", "getConnectionSharedKey"),
  },
  {
    name: "virtual_network_gateway_connections_set_shared_key",
    description: "Sets the shared key of a virtual network gateway connection (long running).",
    method: "PUT",
    path: `${CONN}/sharedkey`,
    operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
    scope: "conn",
    kind: "b",
    field: "connectionSharedKey",
    body: sharedKeyBodySchema,
    call: dispatch("conn", "setConnectionSharedKey", "connectionSharedKey"),
  },
  {
    name: "virtual_network_gateway_connections_reset_shared_key",
    description: "Resets the shared key of a virtual network gateway connection (long running).",
    method: "POST",
    path: `${CONN}/sharedkey/reset`,
    operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
    scope: "conn",
    kind: "b",
    field: "parameters",
    body: resetSharedKeyBodySchema,
    call: dispatch("conn", "resetConnectionSharedKey", "parameters"),
  },
  {
    name: "virtual_network_gateways_vpn_device_configuration_script",
    description: "Gets an XML representation of a VPN device configuration script.",
    method: "POST",
    path: `${CONN}/vpndeviceconfigurationscript`,
    operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
    scope: "conn",
    kind: "b",
    field: "parameters",
    body: vpnDeviceScriptParametersSchema,
    call: dispatch("conn", "vpnDeviceConfigurationScript", "parameters"),
  },
  {
    name: "local_network_gateways_list",
    description: "Gets all the local network gateways in a resource group.",
    method: "GET",
    path: L,
    operationId: "LocalNetworkGateways_List",
    scope: "rg",
    kind: "0",
    call: dispatch("rg", "listLocalNetworkGateways"),
  },
  {
    name: "local_network_gateways_get",
    description: "Gets the specified local network gateway in a resource group.",
    method: "GET",
    path: LGW,
    operationId: "LocalNetworkGateways_Get",
    scope: "lgw",
    kind: "0",
    call: dispatch("lgw", "getLocalNetworkGateway"),
  },
  {
    name: "local_network_gateways_create_or_update",
    description: "Creates or updates a local network gateway in the specified resource group (long running).",
    method: "PUT",
    path: LGW,
    operationId: "LocalNetworkGateways_CreateOrUpdate",
    scope: "lgw",
    kind: "b",
    field: "parameters",
    body: localGatewayBodySchema,
    call: dispatch("lgw", "createOrUpdateLocalNetworkGateway", "parameters"),
  },
  {
    name: "local_network_gateways_update_tags",
    description: "Updates a local network gateway tags (long running).",
    method: "PATCH",
    path: LGW,
    operationId: "LocalNetworkGateways_UpdateTags",
    scope: "lgw",
    kind: "b",
    field: "parameters",
    body: tagsBodySchema,
    call: dispatch("lgw", "updateLocalNetworkGatewayTags", "parameters"),
  },
  {
    name: "local_network_gateways_delete",
    description: "Deletes the specified local network gateway (long running).",
    method: "DELETE",
    path: LGW,
    operationId: "LocalNetworkGateways_Delete",
    scope: "lgw",
    kind: "0",
    call: dispatch("lgw", "deleteLocalNetworkGateway"),
  },
  {
    name: "virtual_network_gateways_list",
    description: "Gets all virtual network gateways by resource group.",
    method: "GET",
    path: G,
    operationId: "VirtualNetworkGateways_List",
    scope: "rg",
    kind: "0",
    call: dispatch("rg", "listVirtualNetworkGateways"),
  },
  {
    name: "virtual_network_gateways_get",
    description: "Gets the specified virtual network gateway by resource group.",
    method: "GET",
    path: GW,
    operationId: "VirtualNetworkGateways_Get",
    scope: "gw",
    kind: "0",
    call: dispatch("gw", "getVirtualNetworkGateway"),
  },
  {
    name: "virtual_network_gateways_create_or_update",
    description: "Creates or updates a virtual network gateway in the specified resource group (long running).",
    method: "PUT",
    path: GW,
    operationId: "VirtualNetworkGateways_CreateOrUpdate",
    scope: "gw",
    kind: "b",
    field: "parameters",
    body: gatewayBodySchema,
    call: dispatch("gw", "createOrUpdateVirtualNetworkGateway", "parameters"),
  },
  {
    name: "virtual_network_gateways_update_tags",
    description: "Updates a virtual network gateway tags (long running).",
    method: "PATCH",
    path: GW,
    operationId: "VirtualNetworkGateways_UpdateTags",
    scope: "gw",
    kind: "b",
    field: "parameters",
    body: tagsBodySchema,
    call: dispatch("gw", "updateVirtualNetworkGatewayTags", "parameters"),
  },
  {
    name: "virtual_network_gateways_delete",
    description: "Deletes the specified virtual network gateway (long running).",
    method: "DELETE",
    path: GW,
    operationId: "VirtualNetworkGateways_Delete",
    scope: "gw",
    kind: "0",
    call: dispatch("gw", "deleteVirtualNetworkGateway"),
  },
  {
    name: "virtual_network_gateways_list_connections",
    description: "Gets all the connections in a virtual network gateway.",
    method: "GET",
    path: `${GW}/connections`,
    operationId: "VirtualNetworkGateways_ListConnections",
    scope: "gw",
    kind: "0",
    call: dispatch("gw", "listGatewayConnections"),
  },
  {
    name: "virtual_network_gateways_generatevpnclientpackage",
    description: "Generates a VPN client package for the P2S client of the gateway (long running).",
    method: "POST",
    path: `${GW}/generatevpnclientpackage`,
    operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
    scope: "gw",
    kind: "b",
    field: "parameters",
    body: vpnClientParametersSchema,
    call: dispatch("gw", "generateVpnClientPackage", "parameters"),
  },
  {
    name: "virtual_network_gateways_generate_vpn_profile",
    description: "Generates a VPN profile for the P2S client of the gateway (long running).",
    method: "POST",
    path: `${GW}/generatevpnprofile`,
    operationId: "VirtualNetworkGateways_GenerateVpnProfile",
    scope: "gw",
    kind: "b",
    field: "parameters",
    body: vpnClientParametersSchema,
    call: dispatch("gw", "generateVpnProfile", "parameters"),
  },
  {
    name: "virtual_network_gateways_get_advertised_routes",
    description: "Retrieves the routes the gateway is advertising to the specified peer (long running).",
    method: "POST",
    path: `${GW}/getAdvertisedRoutes`,
    operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
    scope: "gw",
    kind: "p",
    field: "peer",
    extra: safeSegment(64).describe("The IP address of the peer"),
    call: dispatchPeer("gw", "getAdvertisedRoutes", true),
  },
  {
    name: "virtual_network_gateways_get_bgp_peer_status",
    description: "Retrieves the status of all BGP peers (long running).",
    method: "POST",
    path: `${GW}/getBgpPeerStatus`,
    operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
    scope: "gw",
    kind: "p",
    field: "peer",
    extra: peerSchema,
    call: dispatchPeer("gw", "getBgpPeerStatus", false),
  },
  {
    name: "virtual_network_gateways_get_learned_routes",
    description: "Retrieves the routes the gateway has learned, including routes learned from BGP peers (long running).",
    method: "POST",
    path: `${GW}/getLearnedRoutes`,
    operationId: "VirtualNetworkGateways_GetLearnedRoutes",
    scope: "gw",
    kind: "0",
    call: dispatch("gw", "getLearnedRoutes"),
  },
  {
    name: "virtual_network_gateways_get_vpnclient_ipsec_parameters",
    description: "Retrieves the vpnclient ipsec policy for the P2S client of the gateway (long running).",
    method: "POST",
    path: `${GW}/getvpnclientipsecparameters`,
    operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
    scope: "gw",
    kind: "0",
    call: dispatch("gw", "getVpnClientIpsecParameters"),
  },
  {
    name: "virtual_network_gateways_get_vpn_profile_package_url",
    description: "Gets a pre-generated VPN profile package URL for the P2S client (long running).",
    method: "POST",
    path: `${GW}/getvpnprofilepackageurl`,
    operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
    scope: "gw",
    kind: "0",
    call: dispatch("gw", "getVpnProfilePackageUrl"),
  },
  {
    name: "virtual_network_gateways_reset",
    description: "Resets the primary of the virtual network gateway in the specified resource group (long running).",
    method: "POST",
    path: `${GW}/reset`,
    operationId: "VirtualNetworkGateways_Reset",
    scope: "gw",
    kind: "p",
    field: "gatewayVip",
    extra: gatewayVipSchema,
    call: dispatchVip("gw", "resetVirtualNetworkGateway"),
  },
  {
    name: "virtual_network_gateways_reset_vpn_client_shared_key",
    description: "Resets the VPN client shared key of the virtual network gateway (long running).",
    method: "POST",
    path: `${GW}/resetvpnclientsharedkey`,
    operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey",
    scope: "gw",
    kind: "0",
    call: dispatch("gw", "resetVpnClientSharedKey"),
  },
  {
    name: "virtual_network_gateways_set_vpnclient_ipsec_parameters",
    description: "Sets the vpnclient ipsec policy for the P2S client of the gateway (long running).",
    method: "POST",
    path: `${GW}/setvpnclientipsecparameters`,
    operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
    scope: "gw",
    kind: "b",
    field: "parameters",
    body: vpnClientIpsecParametersSchema,
    call: dispatch("gw", "setVpnClientIpsecParameters", "parameters"),
  },
  {
    name: "virtual_network_gateways_supported_vpn_devices",
    description: "Gets an XML representation for the supported vpn devices.",
    method: "POST",
    path: `${GW}/supportedvpndevices`,
    operationId: "VirtualNetworkGateways_SupportedVpnDevices",
    scope: "gw",
    kind: "0",
    call: dispatch("gw", "supportedVpnDevices"),
  },
];

/** Build the strict input schema of one tool row from its scope and row kind. */
function inputSchemaOf(row: ToolRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = { ...SCOPES[row.scope] };
  if (row.kind === "b" && row.field !== undefined && row.body !== undefined) {
    shape[row.field] = row.body;
  }
  if (row.kind === "p" && row.field !== undefined && row.extra !== undefined) {
    shape[row.field] = row.extra;
  }
  return z.object(shape).strict();
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_ROWS.map((row) =>
    makeTool({
      name: row.name,
      description: row.description,
      method: row.method,
      path: row.path,
      operationId: row.operationId,
      inputSchema: inputSchemaOf(row),
      execute: (parsed): Promise<unknown> => row.call(client, parsed as Record<string, unknown>),
    })
  );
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
