/**
 * Zod input schemas of the Azure Network Management MCP tools.
 *
 * Every schema is strict: an unexpected key (including a prototype-polluting
 * one) is rejected, every path parameter is bounded and free of traversal
 * sequences, and every body is size- and depth-bounded.
 */
import { z } from "zod";

/** Largest MCP tool input (serialized JSON) accepted by the server. */
export const MAX_MCP_INPUT_BYTES = 262_144;
/** Deepest MCP tool input accepted by the server. */
export const MAX_MCP_INPUT_DEPTH = 32;
/** Longest free-form string accepted by any MCP schema. */
export const MAX_MCP_STRING_LENGTH = 4_096;
/** Largest array accepted by any MCP schema. */
export const MAX_MCP_ARRAY_LENGTH = 1_000;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const PATH_SEGMENT_PATTERN = /^[A-Za-z0-9._-]+$/;

/** Raised when an MCP tool input is hostile before it ever reaches Zod. */
export class UnsafeMcpInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeMcpInputError";
  }
}

function walk(value: unknown, depth: number, state: { keys: number }): void {
  if (depth > MAX_MCP_INPUT_DEPTH) {
    throw new UnsafeMcpInputError("MCP input nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > MAX_MCP_INPUT_BYTES) {
      throw new UnsafeMcpInputError("MCP input string too long");
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_MCP_ARRAY_LENGTH) {
      throw new UnsafeMcpInputError("MCP input array too long");
    }
    for (const entry of value) {
      walk(entry, depth + 1, state);
    }
    return;
  }
  if (typeof value === "object" && value !== null) {
    const proto: unknown = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      throw new UnsafeMcpInputError("MCP input must be plain JSON");
    }
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new UnsafeMcpInputError(`Forbidden MCP input key: ${key}`);
      }
      state.keys += 1;
      if (state.keys > MAX_MCP_INPUT_BYTES) {
        throw new UnsafeMcpInputError("MCP input has too many keys");
      }
      walk(record[key], depth + 1, state);
    }
  }
}

/** Reject oversized, deeply nested or prototype-polluting MCP inputs. */
export function assertSafeInput(input: unknown): void {
  let serialized: string;
  try {
    serialized = JSON.stringify(input) ?? "";
  } catch {
    throw new UnsafeMcpInputError("MCP input is not JSON serializable");
  }
  if (serialized.length > MAX_MCP_INPUT_BYTES) {
    throw new UnsafeMcpInputError("MCP input exceeds size limit");
  }
  walk(input, 0, { keys: 0 });
}

const shortText = z.string().max(MAX_MCP_STRING_LENGTH);

function pathSegmentSchema(label: string): z.ZodType<string, z.ZodTypeDef, string> {
  return z
    .string()
    .min(1)
    .max(256)
    .regex(PATH_SEGMENT_PATTERN)
    .refine((value) => !value.includes(".."), { message: `${label} must not contain path traversal sequences` });
}

export const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

export const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2019-04-01)");

export const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .refine((value) => !value.includes(".."), { message: "Resource group name must not contain path traversal sequences" })
  .describe("The name of the resource group");

export const connectionNameSchema = pathSegmentSchema("Connection name").describe(
  "The name of the virtual network gateway connection"
);

export const localGatewayNameSchema = pathSegmentSchema("Local network gateway name").describe(
  "The name of the local network gateway"
);

export const vpnGatewayNameSchema = pathSegmentSchema("Virtual network gateway name").describe(
  "The name of the virtual network gateway"
);

const ipAddressSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9A-Fa-f:.]+$/)
  .describe("An IPv4 or IPv6 address");

const subResourceSchema = z
  .object({
    id: shortText.min(1).optional().describe("Resource ID"),
  })
  .strict();

const tagsRecordSchema = z
  .record(z.string().max(256))
  .refine((record) => Object.keys(record).length <= 100, { message: "Too many tags" })
  .describe("Resource tags");

const tagsObjectSchema = z
  .object({
    tags: tagsRecordSchema.optional(),
  })
  .strict();

const connectionSharedKeySchema = z
  .object({
    id: shortText.min(1).optional(),
    value: shortText.min(1).describe("The virtual network connection shared key value"),
  })
  .strict();

const connectionResetSharedKeySchema = z
  .object({
    keyLength: z
      .number()
      .int()
      .min(1)
      .max(128)
      .describe("The virtual network connection reset shared key length, should between 1 and 128"),
  })
  .strict();

const vpnClientParametersSchema = z
  .object({
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    clientRootCertificates: z.array(shortText).max(MAX_MCP_ARRAY_LENGTH).optional(),
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    radiusServerAuthCertificate: shortText.optional(),
  })
  .strict();

const vpnDeviceScriptParametersSchema = z
  .object({
    deviceFamily: shortText.min(1).optional(),
    firmwareVersion: shortText.min(1).optional(),
    vendor: shortText.min(1).optional(),
  })
  .strict();

const ipsecPolicySchema = z
  .object({
    saLifeTimeSeconds: z.number().int(),
    saDataSizeKilobytes: z.number().int(),
    ipsecEncryption: shortText.min(1),
    ipsecIntegrity: shortText.min(1),
    ikeEncryption: shortText.min(1),
    ikeIntegrity: shortText.min(1),
    dhGroup: shortText.min(1),
    pfsGroup: shortText.min(1),
  })
  .strict();

const addressSpaceSchema = z
  .object({
    addressPrefixes: z.array(shortText).max(MAX_MCP_ARRAY_LENGTH).optional(),
  })
  .strict();

const bgpSettingsSchema = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: shortText.optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();

const localNetworkGatewaySchema = z
  .object({
    id: shortText.optional(),
    location: shortText.optional(),
    tags: tagsRecordSchema.optional(),
    etag: shortText.optional(),
    properties: z
      .object({
        bgpSettings: bgpSettingsSchema.optional(),
        gatewayIpAddress: shortText.optional(),
        localNetworkAddressSpace: addressSpaceSchema.optional(),
        provisioningState: shortText.optional(),
        resourceGuid: shortText.optional(),
      })
      .strict(),
  })
  .strict();

const virtualNetworkGatewaySchema = z
  .object({
    id: shortText.optional(),
    location: shortText.optional(),
    tags: tagsRecordSchema.optional(),
    etag: shortText.optional(),
    properties: z
      .object({
        activeActive: z.boolean().optional(),
        bgpSettings: bgpSettingsSchema.optional(),
        customRoutes: addressSpaceSchema.optional(),
        enableBgp: z.boolean().optional(),
        gatewayDefaultSite: subResourceSchema.optional(),
        gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
        ipConfigurations: z
          .array(
            z
              .object({
                id: shortText.optional(),
                name: shortText.optional(),
                etag: shortText.optional(),
                properties: z
                  .object({
                    privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
                    publicIPAddress: subResourceSchema.optional(),
                    subnet: subResourceSchema.optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .max(MAX_MCP_ARRAY_LENGTH)
          .optional(),
        provisioningState: shortText.optional(),
        resourceGuid: shortText.optional(),
        sku: z
          .object({
            capacity: z.number().int().optional(),
            name: shortText.optional(),
            tier: shortText.optional(),
          })
          .strict()
          .optional(),
        vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
      })
      .strict(),
  })
  .strict();

const virtualNetworkGatewayConnectionSchema = z
  .object({
    id: shortText.optional(),
    location: shortText.optional(),
    tags: tagsRecordSchema.optional(),
    etag: shortText.optional(),
    properties: z
      .object({
        authorizationKey: shortText.optional(),
        connectionProtocol: z.enum(["IKEv2", "IKEv1"]).optional(),
        connectionType: shortText.min(1),
        enableBgp: z.boolean().optional(),
        expressRouteGatewayBypass: z.boolean().optional(),
        ipsecPolicies: z.array(ipsecPolicySchema).max(MAX_MCP_ARRAY_LENGTH).optional(),
        localNetworkGateway2: localNetworkGatewaySchema.optional(),
        peer: subResourceSchema.optional(),
        provisioningState: shortText.optional(),
        resourceGuid: shortText.optional(),
        routingWeight: z.number().int().optional(),
        sharedKey: shortText.optional(),
        usePolicyBasedTrafficSelectors: z.boolean().optional(),
        virtualNetworkGateway1: virtualNetworkGatewaySchema,
        virtualNetworkGateway2: virtualNetworkGatewaySchema.optional(),
      })
      .strict(),
  })
  .strict();

export const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const connectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayConnectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const localGatewaySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    localNetworkGatewayName: localGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const vpnGatewaySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: vpnGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const connectionTagsSchema = connectionSchema.extend({ parameters: tagsObjectSchema }).strict();

export const connectionBodySchema = connectionSchema
  .extend({ connection: virtualNetworkGatewayConnectionSchema })
  .strict();

export const connectionSharedKeyBodySchema = connectionSchema
  .extend({ parameters: connectionSharedKeySchema })
  .strict();

export const connectionResetSharedKeyBodySchema = connectionSchema
  .extend({ parameters: connectionResetSharedKeySchema })
  .strict();

export const vpnDeviceScriptBodySchema = connectionSchema
  .extend({ parameters: vpnDeviceScriptParametersSchema })
  .strict();

export const localGatewayTagsSchema = localGatewaySchema.extend({ parameters: tagsObjectSchema }).strict();

export const localGatewayBodySchema = localGatewaySchema
  .extend({ localNetworkGateway: localNetworkGatewaySchema })
  .strict();

export const vpnGatewayTagsSchema = vpnGatewaySchema.extend({ parameters: tagsObjectSchema }).strict();

export const vpnGatewayBodySchema = vpnGatewaySchema
  .extend({ virtualNetworkGateway: virtualNetworkGatewaySchema })
  .strict();

export const vpnClientParametersBodySchema = vpnGatewaySchema
  .extend({ parameters: vpnClientParametersSchema })
  .strict();

export const vpnClientIPsecBodySchema = vpnGatewaySchema.extend({ parameters: ipsecPolicySchema }).strict();

export const advertisedRoutesSchema = vpnGatewaySchema
  .extend({ peer: ipAddressSchema.describe("The IP address of the peer") })
  .strict();

export const bgpPeerStatusSchema = vpnGatewaySchema
  .extend({ peer: ipAddressSchema.optional().describe("The IP address of the peer to retrieve the status of") })
  .strict();

export const resetGatewaySchema = vpnGatewaySchema
  .extend({ gatewayVip: ipAddressSchema.optional().describe("Virtual network gateway vip address") })
  .strict();
