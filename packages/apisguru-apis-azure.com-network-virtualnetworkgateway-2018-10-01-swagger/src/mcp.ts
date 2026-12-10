import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
  type BgpPeerStatusListResult,
  type ClientOptions,
  type ConnectionResetSharedKey,
  type ConnectionSharedKey,
  type GatewayRouteListResult,
  type LocalNetworkGateway,
  type LocalNetworkGatewayListResult,
  type TagsObject,
  type VirtualNetworkGateway,
  type VirtualNetworkGatewayConnection,
  type VirtualNetworkGatewayConnectionListResult,
  type VirtualNetworkGatewayListConnectionsResult,
  type VirtualNetworkGatewayListResult,
  type VpnClientIPsecParameters,
  type VpnClientParameters,
  type VpnDeviceScriptParameters,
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

const SUBSCRIPTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CONNECTIONS = `${SUBSCRIPTION}/connections`;
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const SHARED_KEY = `${CONNECTION}/sharedkey`;
const LOCAL_GATEWAYS = `${SUBSCRIPTION}/localNetworkGateways`;
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS = `${SUBSCRIPTION}/virtualNetworkGateways`;
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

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

const resourceGroupInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayConnectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const localGatewayInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    localNetworkGatewayName: localGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subResourceSchema = z.object({ id: z.string().max(2048).optional() }).strict();

const addressSpaceSchema = z
  .object({ addressPrefixes: z.array(z.string().max(128)).max(64).optional() })
  .passthrough();

const bgpSettingsSchema = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: z.string().max(256).optional(),
    peerWeight: z.number().int().optional(),
  })
  .passthrough();

const ipsecPolicySchema = z
  .object({
    saLifeTimeSeconds: z.number().int().positive(),
    saDataSizeKilobytes: z.number().int().positive(),
    ipsecEncryption: z.string().min(1).max(64),
    ipsecIntegrity: z.string().min(1).max(64),
    ikeEncryption: z.string().min(1).max(64),
    ikeIntegrity: z.string().min(1).max(64),
    dhGroup: z.string().min(1).max(64),
    pfsGroup: z.string().min(1).max(64),
  })
  .strict();

const gatewayPropertiesSchema = z
  .object({
    ipConfigurations: z
      .array(
        z
          .object({
            id: z.string().max(2048).optional(),
            name: z.string().max(256).optional(),
            etag: z.string().max(256).optional(),
            properties: z
              .object({
                privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
                publicIPAddress: subResourceSchema.optional(),
                subnet: subResourceSchema.optional(),
                provisioningState: z.string().max(128).optional(),
              })
              .passthrough()
              .optional(),
          })
          .passthrough()
      )
      .max(64)
      .optional(),
    gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
    vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
    enableBgp: z.boolean().optional(),
    activeActive: z.boolean().optional(),
    gatewayDefaultSite: subResourceSchema.optional(),
    sku: z
      .object({
        name: z.string().max(128).optional(),
        tier: z.string().max(128).optional(),
        capacity: z.number().int().optional(),
      })
      .passthrough()
      .optional(),
    vpnClientConfiguration: z
      .object({
        radiusServerAddress: z.string().max(256).optional(),
        radiusServerSecret: z.string().max(1024).optional(),
        vpnClientAddressPool: addressSpaceSchema.optional(),
        vpnClientProtocols: z.array(z.string().max(64)).max(16).optional(),
        vpnClientIpsecPolicies: z.array(ipsecPolicySchema).max(32).optional(),
      })
      .passthrough()
      .optional(),
    bgpSettings: bgpSettingsSchema.optional(),
    resourceGuid: z.string().max(128).optional(),
    provisioningState: z.string().max(128).optional(),
  })
  .passthrough();

const gatewayBodySchema = z
  .object({
    id: z.string().max(2048).optional(),
    location: z.string().max(128).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(128).optional(),
    etag: z.string().max(256).optional(),
    tags: z.record(z.string().max(256)).optional(),
    properties: gatewayPropertiesSchema,
  })
  .passthrough();

const connectionPropertiesSchema = z
  .object({
    authorizationKey: z.string().max(1024).optional(),
    connectionType: z.enum(["IPsec", "Vnet2Vnet", "ExpressRoute", "VPNClient"]),
    connectionProtocol: z.enum(["IKEv2", "IKEv1"]).optional(),
    virtualNetworkGateway1: gatewayBodySchema,
    virtualNetworkGateway2: gatewayBodySchema.optional(),
    localNetworkGateway2: z
      .object({
        id: z.string().max(2048).optional(),
        location: z.string().max(128).optional(),
        tags: z.record(z.string().max(256)).optional(),
        properties: z
          .object({
            gatewayIpAddress: z.string().max(256).optional(),
            localNetworkAddressSpace: addressSpaceSchema.optional(),
            bgpSettings: bgpSettingsSchema.optional(),
            resourceGuid: z.string().max(128).optional(),
            provisioningState: z.string().max(128).optional(),
          })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
    routingWeight: z.number().int().optional(),
    sharedKey: z.string().max(1024).optional(),
    enableBgp: z.boolean().optional(),
    usePolicyBasedTrafficSelectors: z.boolean().optional(),
    ipsecPolicies: z.array(ipsecPolicySchema).max(32).optional(),
    peer: subResourceSchema.optional(),
    expressRouteGatewayBypass: z.boolean().optional(),
    connectionStatus: z.string().max(128).optional(),
    resourceGuid: z.string().max(128).optional(),
    provisioningState: z.string().max(128).optional(),
  })
  .passthrough();

const connectionBodySchema = z
  .object({
    id: z.string().max(2048).optional(),
    location: z.string().max(128).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(128).optional(),
    etag: z.string().max(256).optional(),
    tags: z.record(z.string().max(256)).optional(),
    properties: connectionPropertiesSchema,
  })
  .passthrough();

const localGatewayBodySchema = z
  .object({
    id: z.string().max(2048).optional(),
    location: z.string().max(128).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(128).optional(),
    etag: z.string().max(256).optional(),
    tags: z.record(z.string().max(256)).optional(),
    properties: z
      .object({
        gatewayIpAddress: z.string().max(256).optional(),
        localNetworkAddressSpace: addressSpaceSchema.optional(),
        bgpSettings: bgpSettingsSchema.optional(),
        resourceGuid: z.string().max(128).optional(),
        provisioningState: z.string().max(128).optional(),
      })
      .passthrough(),
  })
  .passthrough();

const tagsBodySchema = z.object({ tags: z.record(z.string().max(256)).optional() }).strict();

const sharedKeyBodySchema = z
  .object({ id: z.string().max(2048).optional(), value: z.string().min(1).max(1024) })
  .strict();

const resetSharedKeyBodySchema = z.object({ keyLength: z.number().int().min(1).max(128) }).strict();

const vpnClientParametersSchema = z
  .object({
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    clientRootCertificates: z.array(z.string().max(8192)).max(64).optional(),
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    radiusServerAuthCertificate: z.string().max(8192).optional(),
  })
  .strict();

const vpnClientIpsecParametersSchema = z
  .object({
    saLifeTimeSeconds: z.number().int().positive(),
    saDataSizeKilobytes: z.number().int().positive(),
    ipsecEncryption: z.string().min(1).max(64),
    ipsecIntegrity: z.string().min(1).max(64),
    ikeEncryption: z.string().min(1).max(64),
    ikeIntegrity: z.string().min(1).max(64),
    dhGroup: z.string().min(1).max(64),
    pfsGroup: z.string().min(1).max(64),
  })
  .strict();

const vpnDeviceScriptParametersSchema = z
  .object({
    vendor: z.string().max(128).optional(),
    deviceFamily: z.string().max(128).optional(),
    firmwareVersion: z.string().max(128).optional(),
  })
  .strict();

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

async function executeTool<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertSafeMcpInput(input);
  } catch (error) {
    return errorResult(error);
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
    handler: (input: unknown) => executeTool(spec.inputSchema, input, spec.execute),
  };
}

const peerSchema = safeSegment(64).optional().describe("The IP address of the peer");
const gatewayVipSchema = safeSegment(64).optional().describe("Virtual network gateway vip address");

/** Build the MCP tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const rg = (p: z.infer<typeof resourceGroupInput>) => ({
    resourceGroupName: p.resourceGroupName,
    subscriptionId: p.subscriptionId,
  });
  const conn = (p: z.infer<typeof connectionInput>) => ({
    ...rg(p),
    virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
  });
  const gw = (p: z.infer<typeof gatewayInput>) => ({
    ...rg(p),
    virtualNetworkGatewayName: p.virtualNetworkGatewayName,
  });
  const lgw = (p: z.infer<typeof localGatewayInput>) => ({
    ...rg(p),
    localNetworkGatewayName: p.localNetworkGatewayName,
  });

  return [
    makeTool({
      name: "virtual_network_gateway_connections_list",
      description: "Retrieves all the virtual network gateway connections created in a resource group.",
      method: "GET",
      path: CONNECTIONS,
      operationId: "VirtualNetworkGatewayConnections_List",
      inputSchema: resourceGroupInput,
      execute: (p): Promise<VirtualNetworkGatewayConnectionListResult> =>
        client.listConnections(rg(p), { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_get",
      description: "Gets the specified virtual network gateway connection by resource group.",
      method: "GET",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Get",
      inputSchema: connectionInput,
      execute: (p): Promise<VirtualNetworkGatewayConnection> =>
        client.getConnection(conn(p), { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_create_or_update",
      description: "Creates or updates a virtual network gateway connection in the specified resource group.",
      method: "PUT",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      inputSchema: connectionInput.extend({ connection: connectionBodySchema }).strict(),
      execute: (p): Promise<VirtualNetworkGatewayConnection> =>
        client.createOrUpdateConnection(
          conn(p),
          asBody<VirtualNetworkGatewayConnection>(p.connection),
          { apiVersion: p.apiVersion }
        ),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_update_tags",
      description: "Updates a virtual network gateway connection tags.",
      method: "PATCH",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_UpdateTags",
      inputSchema: connectionInput.extend({ parameters: tagsBodySchema }).strict(),
      execute: (p): Promise<VirtualNetworkGatewayConnection> =>
        client.updateConnectionTags(conn(p), p.parameters as TagsObject, { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_delete",
      description: "Deletes the specified virtual network gateway connection (long running).",
      method: "DELETE",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      inputSchema: connectionInput,
      execute: async (p): Promise<null> => {
        await client.deleteConnection(conn(p), { apiVersion: p.apiVersion });
        return null;
      },
    }),
    makeTool({
      name: "virtual_network_gateway_connections_get_shared_key",
      description: "Retrieves the shared key of a virtual network gateway connection.",
      method: "GET",
      path: SHARED_KEY,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      inputSchema: connectionInput,
      execute: (p): Promise<ConnectionSharedKey> =>
        client.getConnectionSharedKey(conn(p), { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_set_shared_key",
      description: "Sets the shared key of a virtual network gateway connection (long running).",
      method: "PUT",
      path: SHARED_KEY,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      inputSchema: connectionInput.extend({ connectionSharedKey: sharedKeyBodySchema }).strict(),
      execute: (p): Promise<ConnectionSharedKey> =>
        client.setConnectionSharedKey(conn(p), p.connectionSharedKey as ConnectionSharedKey, {
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_reset_shared_key",
      description: "Resets the shared key of a virtual network gateway connection (long running).",
      method: "POST",
      path: `${SHARED_KEY}/reset`,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      inputSchema: connectionInput.extend({ parameters: resetSharedKeyBodySchema }).strict(),
      execute: (p): Promise<ConnectionResetSharedKey> =>
        client.resetConnectionSharedKey(conn(p), p.parameters as ConnectionResetSharedKey, {
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateways_vpn_device_configuration_script",
      description: "Gets an XML representation of a VPN device configuration script.",
      method: "POST",
      path: `${CONNECTION}/vpndeviceconfigurationscript`,
      operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
      inputSchema: connectionInput.extend({ parameters: vpnDeviceScriptParametersSchema }).strict(),
      execute: (p): Promise<string> =>
        client.vpnDeviceConfigurationScript(conn(p), p.parameters as VpnDeviceScriptParameters, {
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "local_network_gateways_list",
      description: "Gets all the local network gateways in a resource group.",
      method: "GET",
      path: LOCAL_GATEWAYS,
      operationId: "LocalNetworkGateways_List",
      inputSchema: resourceGroupInput,
      execute: (p): Promise<LocalNetworkGatewayListResult> =>
        client.listLocalNetworkGateways(rg(p), { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "local_network_gateways_get",
      description: "Gets the specified local network gateway in a resource group.",
      method: "GET",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Get",
      inputSchema: localGatewayInput,
      execute: (p): Promise<LocalNetworkGateway> =>
        client.getLocalNetworkGateway(lgw(p), { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "local_network_gateways_create_or_update",
      description: "Creates or updates a local network gateway in the specified resource group (long running).",
      method: "PUT",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      inputSchema: localGatewayInput.extend({ parameters: localGatewayBodySchema }).strict(),
      execute: (p): Promise<LocalNetworkGateway> =>
        client.createOrUpdateLocalNetworkGateway(lgw(p), asBody<LocalNetworkGateway>(p.parameters), {
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "local_network_gateways_update_tags",
      description: "Updates a local network gateway tags (long running).",
      method: "PATCH",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_UpdateTags",
      inputSchema: localGatewayInput.extend({ parameters: tagsBodySchema }).strict(),
      execute: (p): Promise<LocalNetworkGateway> =>
        client.updateLocalNetworkGatewayTags(lgw(p), p.parameters as TagsObject, { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "local_network_gateways_delete",
      description: "Deletes the specified local network gateway (long running).",
      method: "DELETE",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Delete",
      inputSchema: localGatewayInput,
      execute: async (p): Promise<null> => {
        await client.deleteLocalNetworkGateway(lgw(p), { apiVersion: p.apiVersion });
        return null;
      },
    }),
    makeTool({
      name: "virtual_network_gateways_list",
      description: "Gets all virtual network gateways by resource group.",
      method: "GET",
      path: GATEWAYS,
      operationId: "VirtualNetworkGateways_List",
      inputSchema: resourceGroupInput,
      execute: (p): Promise<VirtualNetworkGatewayListResult> =>
        client.listVirtualNetworkGateways(rg(p), { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateways_get",
      description: "Gets the specified virtual network gateway by resource group.",
      method: "GET",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_Get",
      inputSchema: gatewayInput,
      execute: (p): Promise<VirtualNetworkGateway> =>
        client.getVirtualNetworkGateway(gw(p), { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateways_create_or_update",
      description: "Creates or updates a virtual network gateway in the specified resource group (long running).",
      method: "PUT",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      inputSchema: gatewayInput.extend({ parameters: gatewayBodySchema }).strict(),
      execute: (p): Promise<VirtualNetworkGateway> =>
        client.createOrUpdateVirtualNetworkGateway(gw(p), asBody<VirtualNetworkGateway>(p.parameters), {
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateways_update_tags",
      description: "Updates a virtual network gateway tags (long running).",
      method: "PATCH",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_UpdateTags",
      inputSchema: gatewayInput.extend({ parameters: tagsBodySchema }).strict(),
      execute: (p): Promise<VirtualNetworkGateway> =>
        client.updateVirtualNetworkGatewayTags(gw(p), p.parameters as TagsObject, { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateways_delete",
      description: "Deletes the specified virtual network gateway (long running).",
      method: "DELETE",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_Delete",
      inputSchema: gatewayInput,
      execute: async (p): Promise<null> => {
        await client.deleteVirtualNetworkGateway(gw(p), { apiVersion: p.apiVersion });
        return null;
      },
    }),
    makeTool({
      name: "virtual_network_gateways_list_connections",
      description: "Gets all the connections in a virtual network gateway.",
      method: "GET",
      path: `${GATEWAY}/connections`,
      operationId: "VirtualNetworkGateways_ListConnections",
      inputSchema: gatewayInput,
      execute: (p): Promise<VirtualNetworkGatewayListConnectionsResult> =>
        client.listGatewayConnections(gw(p), { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateways_generatevpnclientpackage",
      description: "Generates a VPN client package for the P2S client of the gateway (long running).",
      method: "POST",
      path: `${GATEWAY}/generatevpnclientpackage`,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      inputSchema: gatewayInput.extend({ parameters: vpnClientParametersSchema }).strict(),
      execute: (p): Promise<string> =>
        client.generateVpnClientPackage(gw(p), p.parameters as VpnClientParameters, { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateways_generate_vpn_profile",
      description: "Generates a VPN profile for the P2S client of the gateway (long running).",
      method: "POST",
      path: `${GATEWAY}/generatevpnprofile`,
      operationId: "VirtualNetworkGateways_GenerateVpnProfile",
      inputSchema: gatewayInput.extend({ parameters: vpnClientParametersSchema }).strict(),
      execute: (p): Promise<string> =>
        client.generateVpnProfile(gw(p), p.parameters as VpnClientParameters, { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateways_get_advertised_routes",
      description: "Retrieves the routes the gateway is advertising to the specified peer (long running).",
      method: "POST",
      path: `${GATEWAY}/getAdvertisedRoutes`,
      operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      inputSchema: gatewayInput
        .extend({ peer: safeSegment(64).describe("The IP address of the peer") })
        .strict(),
      execute: (p): Promise<GatewayRouteListResult> =>
        client.getAdvertisedRoutes(gw(p), p.peer, { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateways_get_bgp_peer_status",
      description: "Retrieves the status of all BGP peers (long running).",
      method: "POST",
      path: `${GATEWAY}/getBgpPeerStatus`,
      operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      inputSchema: gatewayInput.extend({ peer: peerSchema }).strict(),
      execute: (p): Promise<BgpPeerStatusListResult> =>
        client.getBgpPeerStatus(gw(p), p.peer, { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateways_get_learned_routes",
      description: "Retrieves the routes the gateway has learned, including routes learned from BGP peers (long running).",
      method: "POST",
      path: `${GATEWAY}/getLearnedRoutes`,
      operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      inputSchema: gatewayInput,
      execute: (p): Promise<GatewayRouteListResult> =>
        client.getLearnedRoutes(gw(p), { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateways_get_vpnclient_ipsec_parameters",
      description: "Retrieves the vpnclient ipsec policy for the P2S client of the gateway (long running).",
      method: "POST",
      path: `${GATEWAY}/getvpnclientipsecparameters`,
      operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
      inputSchema: gatewayInput,
      execute: (p): Promise<VpnClientIPsecParameters> =>
        client.getVpnClientIpsecParameters(gw(p), { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateways_get_vpn_profile_package_url",
      description: "Gets a pre-generated VPN profile package URL for the P2S client (long running).",
      method: "POST",
      path: `${GATEWAY}/getvpnprofilepackageurl`,
      operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
      inputSchema: gatewayInput,
      execute: (p): Promise<string> =>
        client.getVpnProfilePackageUrl(gw(p), { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateways_reset",
      description: "Resets the primary of the virtual network gateway in the specified resource group (long running).",
      method: "POST",
      path: `${GATEWAY}/reset`,
      operationId: "VirtualNetworkGateways_Reset",
      inputSchema: gatewayInput.extend({ gatewayVip: gatewayVipSchema }).strict(),
      execute: (p): Promise<VirtualNetworkGateway> =>
        client.resetVirtualNetworkGateway(gw(p), p.gatewayVip, { apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "virtual_network_gateways_reset_vpn_client_shared_key",
      description: "Resets the VPN client shared key of the virtual network gateway (long running).",
      method: "POST",
      path: `${GATEWAY}/resetvpnclientsharedkey`,
      operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey",
      inputSchema: gatewayInput,
      execute: async (p): Promise<null> => {
        await client.resetVpnClientSharedKey(gw(p), { apiVersion: p.apiVersion });
        return null;
      },
    }),
    makeTool({
      name: "virtual_network_gateways_set_vpnclient_ipsec_parameters",
      description: "Sets the vpnclient ipsec policy for the P2S client of the gateway (long running).",
      method: "POST",
      path: `${GATEWAY}/setvpnclientipsecparameters`,
      operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
      inputSchema: gatewayInput.extend({ parameters: vpnClientIpsecParametersSchema }).strict(),
      execute: (p): Promise<VpnClientIPsecParameters> =>
        client.setVpnClientIpsecParameters(gw(p), p.parameters as VpnClientIPsecParameters, {
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateways_supported_vpn_devices",
      description: "Gets an XML representation for the supported vpn devices.",
      method: "POST",
      path: `${GATEWAY}/supportedvpndevices`,
      operationId: "VirtualNetworkGateways_SupportedVpnDevices",
      inputSchema: gatewayInput,
      execute: (p): Promise<string> => client.supportedVpnDevices(gw(p), { apiVersion: p.apiVersion }),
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

export type { ClientOptions };
