import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type ResourceGroupParams,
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

/** Semantic MCP server exposing every operation of the Azure Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

function op(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

/** Keys that could pollute a prototype if they were copied into an object. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const BEARER = /Bearer\s+\S+/gi;
const AUTH_PAIR = /\b(authorization|sharedkey|shared-key|api-key|api_key)\b\s*[:=]\s*\S+/gi;
const SECRET_PAIR = /\b([\w-]*(?:token|secret|password|credential|key))\b\s*[:=]\s*("[^"]*"|'[^']*'|\S+)/gi;

/**
 * Redact credentials from any text that leaves the server. Bearer tokens,
 * `authorization` pairs and any `token`/`secret`/`password`/`key` assignment are
 * replaced before an error message is returned to a caller.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(BEARER, "Bearer [REDACTED]")
    .replace(AUTH_PAIR, "$1: [REDACTED]")
    .replace(SECRET_PAIR, "$1: [REDACTED]");
}

/**
 * Copy an untrusted input into a plain object. Keys that could pollute a
 * prototype are dropped, so `__proto__` in JSON input can never reach a schema
 * or a handler. Depth is bounded so a deeply nested payload cannot exhaust the
 * stack.
 */
export function sanitizeInput(input: unknown, depth = 0): unknown {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Input is nested too deeply");
  }
  if (Array.isArray(input)) {
    return input.map((entry) => sanitizeInput(entry, depth + 1));
  }
  if (input === null || typeof input !== "object") {
    return input;
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    out[key] = sanitizeInput(value, depth + 1);
  }
  return out;
}

/** Maximum accepted input nesting depth (guards deep-nesting DoS). */
const MAX_INPUT_DEPTH = 32;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

/**
 * Build an error result. Only the status code and the field paths of a Zod
 * issue are reported: input values (which may be tokens) are never echoed.
 */
function errorResult(error: unknown): McpToolResult {
  if (error instanceof ApiError) {
    return {
      content: [{ type: "text", text: `${error.status}: ${redactSecrets(error.message)}` }],
      isError: true,
    };
  }
  if (error instanceof z.ZodError) {
    const issues = error.issues
      .slice(0, 8)
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.code}`)
      .join("; ");
    return { content: [{ type: "text", text: redactSecrets(`Invalid input: ${issues}`) }], isError: true };
  }
  const message = error instanceof Error ? redactSecrets(error.message) : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
}

async function run<Out>(
  schema: z.ZodType<Out>,
  input: unknown,
  execute: (parsed: Out) => Promise<unknown>
): Promise<McpToolResult> {
  let clean: unknown;
  try {
    clean = sanitizeInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(clean);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function scope(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}): ResourceGroupParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    apiVersion: parsed.apiVersion,
  };
}

/** Path parameter names of a template, in order of appearance. */
export function templateParams(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{(\w+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** One row describes one MCP tool: the operation plus its non-path inputs. */
export interface ToolRow {
  readonly operationId: string;
  readonly name: string;
  readonly description: string;
  /** Extra query parameters (optional strings). */
  readonly query?: readonly string[];
  /** Body schema, when the operation takes a request body. */
  readonly body?: z.ZodTypeAny;
}

/**
 * Build a tool from one row. The input schema is generated from the path
 * parameters of the operation's template, so no schema is typed by hand.
 */
export function makeTool(client: OrchidClient, row: ToolRow): McpTool {
  const spec = op(row.operationId);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of templateParams(spec.path)) {
    shape[name] = name === "subscriptionId" ? subscriptionId : name === "resourceGroupName" ? resourceGroupName : resourceName;
  }
  shape.apiVersion = apiVersion;
  for (const name of row.query ?? []) {
    shape[name] = queryValue;
  }
  if (row.body !== undefined) {
    shape.body = row.body;
  }
  const schema = z.object(shape).strict();
  return {
    name: row.name,
    description: row.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) => {
        const bag = parsed as Record<string, unknown>;
        const params: Record<string, string | undefined> = {};
        for (const name of templateParams(spec.path)) {
          const value = bag[name];
          params[name] = typeof value === "string" ? value : undefined;
        }
        for (const name of row.query ?? []) {
          const value = bag[name];
          params[name] = typeof value === "string" ? value : undefined;
        }
        return client.requestOperation(spec.operationId, params, bag.body);
      }),
  };
}

const subscriptionId = z.string().min(1).max(256).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).max(256).describe("Resource group name");
const resourceName = z.string().min(1).max(256).describe("Resource name");
const queryValue = z.string().min(1).max(1024).optional().describe("Optional query parameter");
const apiVersion = z.string().min(1).max(32).optional().describe("Client API version, defaults to 2018-01-01");
const boundedString = z.string().max(4096);
const boundedText = z.string().max(65_536);
const tagValue = z.string().max(512);
const tagRecord = z.record(tagValue).refine((tags) => Object.keys(tags).length <= 64, "Too many tags");
const stringList = z.array(boundedString).max(64);

const subResource = z.object({ id: boundedString.optional().describe("Resource ID") }).strict();

const resourceEnvelope = z
  .object({
    id: boundedString.optional(),
    name: boundedString.optional(),
    type: boundedString.optional(),
    location: boundedString.optional(),
    etag: boundedString.optional(),
    tags: tagRecord.optional(),
  })
  .strict();

const tagsObjectSchema = z.object({ tags: tagRecord.optional().describe("Resource tags") }).strict();

const gatewayReference = z
  .object({
    id: boundedString.describe("VirtualNetworkGateway or LocalNetworkGateway resource ID"),
    location: boundedString.optional(),
    tags: tagRecord.optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const bgpSettingsSchema = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: boundedString.optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();

const ipsecPolicySchema = z
  .object({
    saLifeTimeSeconds: z.number().int(),
    saDataSizeKilobytes: z.number().int(),
    ipsecEncryption: boundedString,
    ipsecIntegrity: boundedString,
    ikeEncryption: boundedString,
    ikeIntegrity: boundedString,
    dhGroup: boundedString,
    pfsGroup: boundedString,
  })
  .strict();

const tunnelHealthSchema = z
  .object({
    tunnel: boundedString.optional(),
    connectionStatus: z.enum(["Unknown", "Connecting", "Connected", "NotConnected"]).optional(),
    ingressBytesTransferred: z.number().optional(),
    egressBytesTransferred: z.number().optional(),
    lastConnectionEstablishedUtcTime: boundedString.optional(),
  })
  .strict();

const connectionBodySchema = resourceEnvelope.extend({
  properties: z
    .object({
      authorizationKey: boundedText.optional(),
      virtualNetworkGateway1: gatewayReference,
      virtualNetworkGateway2: gatewayReference.optional(),
      localNetworkGateway2: gatewayReference.optional(),
      connectionType: z.enum(["IPsec", "Vnet2Vnet", "ExpressRoute", "VPNClient"]),
      connectionStatus: z.enum(["Unknown", "Connecting", "Connected", "NotConnected"]).optional(),
      routingWeight: z.number().int().optional(),
      sharedKey: boundedText.optional(),
      peer: subResource.optional(),
      enableBgp: z.boolean().optional(),
      usePolicyBasedTrafficSelectors: z.boolean().optional(),
      ipsecPolicies: z.array(ipsecPolicySchema).max(16).optional(),
      tunnelConnectionStatus: z.array(tunnelHealthSchema).max(32).optional(),
      ingressBytesTransferred: z.number().optional(),
      egressBytesTransferred: z.number().optional(),
      resourceGuid: boundedString.optional(),
      provisioningState: boundedString.optional(),
    })
    .strict(),
});

const ipConfigurationSchema = z
  .object({
    id: boundedString.optional(),
    name: boundedString.optional(),
    etag: boundedString.optional(),
    properties: z
      .object({
        privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        provisioningState: boundedString.optional(),
        publicIPAddress: subResource.optional(),
        subnet: subResource.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const gatewaySkuName = z.enum([
  "Basic",
  "HighPerformance",
  "Standard",
  "UltraPerformance",
  "VpnGw1",
  "VpnGw2",
  "VpnGw3",
]);

const gatewayBodySchema = resourceEnvelope.extend({
  properties: z
    .object({
      ipConfigurations: z.array(ipConfigurationSchema).max(16).optional(),
      gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
      vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
      enableBgp: z.boolean().optional(),
      activeActive: z.boolean().optional(),
      gatewayDefaultSite: subResource.optional(),
      sku: z
        .object({ name: gatewaySkuName.optional(), tier: gatewaySkuName.optional(), capacity: z.number().int().optional() })
        .strict()
        .optional(),
      vpnClientConfiguration: z
        .object({
          radiusServerAddress: boundedString.optional(),
          radiusServerSecret: boundedText.optional(),
          vpnClientAddressPool: z.object({ addressPrefixes: stringList.optional() }).strict().optional(),
          vpnClientProtocols: z.array(z.enum(["IkeV2", "SSTP"])).max(8).optional(),
          vpnClientRevokedCertificates: z.array(subResource).max(32).optional(),
          vpnClientRootCertificates: z.array(subResource).max(32).optional(),
        })
        .strict()
        .optional(),
      bgpSettings: bgpSettingsSchema.optional(),
      resourceGuid: boundedString.optional(),
      provisioningState: boundedString.optional(),
    })
    .strict(),
});

const localGatewayBodySchema = resourceEnvelope.extend({
  properties: z
    .object({
      localNetworkAddressSpace: z.object({ addressPrefixes: stringList.optional() }).strict().optional(),
      gatewayIpAddress: boundedString.optional(),
      bgpSettings: bgpSettingsSchema.optional(),
      resourceGuid: boundedString.optional(),
      provisioningState: boundedString.optional(),
    })
    .strict(),
});

const sharedKeyBodySchema = z.object({ value: boundedText.describe("IPSec shared key") }).strict();

const resetSharedKeyBodySchema = z
  .object({ keyLength: z.number().int().min(1).max(128).describe("New shared key length, 1 to 128") })
  .strict();

const vpnClientParametersSchema = z
  .object({
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    radiusServerAuthCertificate: boundedText.optional(),
    clientRootCertificates: stringList.optional(),
  })
  .strict();

const vpnDeviceScriptSchema = z
  .object({
    vendor: boundedString.optional(),
    deviceFamily: boundedString.optional(),
    firmwareVersion: boundedString.optional(),
  })
  .strict();

/** One row per OpenAPI operation, in manifest order. */
export const TOOL_ROWS: readonly ToolRow[] = [
  {
    operationId: "VirtualNetworkGatewayConnections_List",
    name: "virtual_network_gateway_connections_list",
    description: "List every virtual network gateway connection in a resource group.",
  },
  {
    operationId: "VirtualNetworkGatewayConnections_Delete",
    name: "virtual_network_gateway_connections_delete",
    description: "Delete a virtual network gateway connection.",
  },
  {
    operationId: "VirtualNetworkGatewayConnections_Get",
    name: "virtual_network_gateway_connections_get",
    description: "Get a virtual network gateway connection by name.",
  },
  {
    operationId: "VirtualNetworkGatewayConnections_UpdateTags",
    name: "virtual_network_gateway_connections_update_tags",
    description: "Update the tags of a virtual network gateway connection.",
    body: tagsObjectSchema,
  },
  {
    operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
    name: "virtual_network_gateway_connections_create_or_update",
    description: "Create or update a virtual network gateway connection.",
    body: connectionBodySchema,
  },
  {
    operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
    name: "virtual_network_gateway_connections_get_shared_key",
    description: "Get the shared key of a virtual network gateway connection.",
  },
  {
    operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
    name: "virtual_network_gateway_connections_set_shared_key",
    description: "Set the shared key of a virtual network gateway connection.",
    body: sharedKeyBodySchema,
  },
  {
    operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
    name: "virtual_network_gateway_connections_reset_shared_key",
    description: "Reset the shared key of a virtual network gateway connection.",
    body: resetSharedKeyBodySchema,
  },
  {
    operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
    name: "virtual_network_gateways_vpn_device_configuration_script",
    description: "Get the XML VPN device configuration script for a connection.",
    body: vpnDeviceScriptSchema,
  },
  {
    operationId: "LocalNetworkGateways_List",
    name: "local_network_gateways_list",
    description: "List every local network gateway in a resource group.",
  },
  {
    operationId: "LocalNetworkGateways_Delete",
    name: "local_network_gateways_delete",
    description: "Delete a local network gateway.",
  },
  {
    operationId: "LocalNetworkGateways_Get",
    name: "local_network_gateways_get",
    description: "Get a local network gateway by name.",
  },
  {
    operationId: "LocalNetworkGateways_UpdateTags",
    name: "local_network_gateways_update_tags",
    description: "Update the tags of a local network gateway.",
    body: tagsObjectSchema,
  },
  {
    operationId: "LocalNetworkGateways_CreateOrUpdate",
    name: "local_network_gateways_create_or_update",
    description: "Create or update a local network gateway.",
    body: localGatewayBodySchema,
  },
  {
    operationId: "VirtualNetworkGateways_List",
    name: "virtual_network_gateways_list",
    description: "List every virtual network gateway in a resource group.",
  },
  {
    operationId: "VirtualNetworkGateways_Delete",
    name: "virtual_network_gateways_delete",
    description: "Delete a virtual network gateway.",
  },
  {
    operationId: "VirtualNetworkGateways_Get",
    name: "virtual_network_gateways_get",
    description: "Get a virtual network gateway by name.",
  },
  {
    operationId: "VirtualNetworkGateways_UpdateTags",
    name: "virtual_network_gateways_update_tags",
    description: "Update the tags of a virtual network gateway.",
    body: tagsObjectSchema,
  },
  {
    operationId: "VirtualNetworkGateways_CreateOrUpdate",
    name: "virtual_network_gateways_create_or_update",
    description: "Create or update a virtual network gateway.",
    body: gatewayBodySchema,
  },
  {
    operationId: "VirtualNetworkGateways_ListConnections",
    name: "virtual_network_gateways_list_connections",
    description: "List every connection of a virtual network gateway.",
  },
  {
    operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
    name: "virtual_network_gateways_generatevpnclientpackage",
    description: "Generate the VPN client package for a virtual network gateway.",
    body: vpnClientParametersSchema,
  },
  {
    operationId: "VirtualNetworkGateways_GenerateVpnProfile",
    name: "virtual_network_gateways_generate_vpn_profile",
    description: "Generate the VPN profile for a virtual network gateway.",
    body: vpnClientParametersSchema,
  },
  {
    operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
    name: "virtual_network_gateways_get_advertised_routes",
    description: "List the routes a virtual network gateway advertises to a peer.",
    query: ["peer"],
  },
  {
    operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
    name: "virtual_network_gateways_get_bgp_peer_status",
    description: "Retrieve the status of all BGP peers of a virtual network gateway.",
    query: ["peer"],
  },
  {
    operationId: "VirtualNetworkGateways_GetLearnedRoutes",
    name: "virtual_network_gateways_get_learned_routes",
    description: "List the routes a virtual network gateway learned, including BGP routes.",
  },
  {
    operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
    name: "virtual_network_gateways_get_vpn_profile_package_url",
    description: "Get the pre-generated VPN profile package URL of a virtual network gateway.",
  },
  {
    operationId: "VirtualNetworkGateways_Reset",
    name: "virtual_network_gateways_reset",
    description: "Reset the primary instance of a virtual network gateway.",
    query: ["gatewayVip"],
  },
  {
    operationId: "VirtualNetworkGateways_SupportedVpnDevices",
    name: "virtual_network_gateways_supported_vpn_devices",
    description: "Get the XML representation of the supported VPN devices.",
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_ROWS.map((row) => makeTool(client, row));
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
