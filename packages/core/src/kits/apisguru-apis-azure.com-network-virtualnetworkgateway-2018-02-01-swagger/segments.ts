/**
 * Zod vocabulary of the Virtual Network Gateway MCP tools: the bounded
 * single-line string builders, the path-parameter schemas and the strict
 * resource body schemas shared by several operations.
 */
import { z } from "zod";

/** Maximum length of a path parameter or tag key. */
export const MAX_NAME_LENGTH = 256;
/** Maximum length of a free-text field. */
export const MAX_TEXT_LENGTH = 2048;
/** Maximum length of a repeated field. */
export const MAX_ARRAY_LENGTH = 64;

/** Dot segments, encoded separators and backslashes inside a path value. */
export const TRAVERSAL_PATTERN = /(^|[\\/])\.\.?([\\/]|$)|%2e|%2f|%5c|\.\./i;
/** CR, LF and NUL, which would break a single-line value. */
export const CONTROL_PATTERN = /[\r\n\u0000]/;
/** Keys that would mutate an object prototype when merged. */
export const POLLUTING_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Bounded, single-line, traversal-free string for a path parameter. */
export function safeSegment(what: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_NAME_LENGTH)
    .refine((value) => !CONTROL_PATTERN.test(value), { message: `${what} must be a single line.` })
    .refine((value) => !TRAVERSAL_PATTERN.test(value), { message: `${what} contains an unsafe path segment.` });
}

/** Bounded free-text string (no CRLF smuggling). */
export function safeText(what: string): z.ZodType<string> {
  return z
    .string()
    .max(MAX_TEXT_LENGTH)
    .refine((value) => !CONTROL_PATTERN.test(value), { message: `${what} must be a single line.` });
}

const tagKey = safeSegment("Tag key").refine((value) => !POLLUTING_KEYS.has(value), {
  message: "Tag key is not allowed.",
});

/** Resource tags: bounded keys and values, prototype keys rejected. */
export const tagsRecord = z.record(tagKey, z.string().max(MAX_TEXT_LENGTH));

const subscriptionId = safeSegment("The Azure subscription ID.").describe("The Azure subscription ID.");
const resourceGroupName = safeSegment("The resource group name.").describe("The name of the resource group.");
const connectionName = safeSegment("The connection name.").describe(
  "The name of the virtual network gateway connection."
);
const localGatewayName = safeSegment("The local network gateway name.").describe(
  "The name of the local network gateway."
);
const gatewayName = safeSegment("The gateway name.").describe("The name of the virtual network gateway.");

/** Path parameter schema of every placeholder used by the endpoint table. */
export const PATH_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId,
  resourceGroupName,
  virtualNetworkGatewayConnectionName: connectionName,
  localNetworkGatewayName: localGatewayName,
  virtualNetworkGatewayName: gatewayName,
};

/** Tags object accepted by every PATCH operation. */
export const tagsSchema = z
  .object({ tags: tagsRecord.optional().describe("Resource tags.") })
  .strict()
  .describe("Tags object for patch operations.");

/** An IPSec policy of a gateway connection or P2S client. */
export const ipsecPolicySchema = z
  .object({
    dhGroup: z.string().max(64).optional(),
    ikeEncryption: z.string().max(64).optional(),
    ikeIntegrity: z.string().max(64).optional(),
    ipsecEncryption: z.string().max(64).optional(),
    ipsecIntegrity: z.string().max(64).optional(),
    pfsGroup: z.string().max(64).optional(),
    saDataSizeKilobytes: z.number().int().nonnegative().optional(),
    saLifeTimeSeconds: z.number().int().nonnegative().optional(),
  })
  .strict();

/** Reference to another sub-resource. */
export const subResourceSchema = z.object({ id: safeText("Resource id.").optional() }).strict();

const connectionPropertiesSchema = z
  .object({
    authorizationKey: safeText("The authorization key.").optional(),
    connectionType: z.string().max(64).optional().describe("IPsec, Vnet2Vnet, ExpressRoute or VPNClient."),
    enableBgp: z.boolean().optional(),
    ipsecPolicies: z.array(ipsecPolicySchema).max(MAX_ARRAY_LENGTH).optional(),
    localNetworkGateway2: subResourceSchema.optional(),
    peer: subResourceSchema.optional(),
    routingWeight: z.number().int().nonnegative().optional(),
    sharedKey: safeText("The shared key.").optional(),
    usePolicyBasedTrafficSelectors: z.boolean().optional(),
    virtualNetworkGateway1: subResourceSchema.optional(),
    virtualNetworkGateway2: subResourceSchema.optional(),
  })
  .strict();

/** A virtual network gateway connection body. */
export const connectionBodySchema = z
  .object({
    id: safeText("Resource id.").optional().describe("Resource ID."),
    location: z.string().max(64).optional().describe("Resource location."),
    tags: tagsRecord.optional().describe("Resource tags."),
    etag: z.string().max(128).optional(),
    properties: connectionPropertiesSchema.optional(),
  })
  .strict()
  .describe("A virtual network gateway connection.");

const bgpSettingsSchema = z
  .object({
    asn: z.number().int().nonnegative().optional(),
    bgpPeeringAddress: z.string().max(64).optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();

/** A local network gateway body. */
export const localNetworkGatewayBodySchema = z
  .object({
    id: safeText("Resource id.").optional(),
    location: z.string().max(64).optional(),
    tags: tagsRecord.optional(),
    etag: z.string().max(128).optional(),
    properties: z
      .object({
        bgpSettings: bgpSettingsSchema.optional(),
        gatewayIpAddress: z.string().max(64).optional().describe("IP address of local network gateway."),
        localNetworkAddressSpace: z
          .object({ addressPrefixes: z.array(z.string().max(64)).max(MAX_ARRAY_LENGTH).optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("A local network gateway.");

const gatewaySkuSchema = z
  .object({
    name: z.string().max(64).optional(),
    tier: z.string().max(64).optional(),
    capacity: z.number().int().nonnegative().optional(),
  })
  .strict();

/** A virtual network gateway body. */
export const gatewayBodySchema = z
  .object({
    id: safeText("Resource id.").optional(),
    location: z.string().max(64).optional(),
    tags: tagsRecord.optional(),
    etag: z.string().max(128).optional(),
    properties: z
      .object({
        activeActive: z.boolean().optional(),
        enableBgp: z.boolean().optional(),
        gatewayType: z.string().max(64).optional().describe("Vpn or ExpressRoute."),
        vpnType: z.string().max(64).optional().describe("PolicyBased or RouteBased."),
        bgpSettings: bgpSettingsSchema.optional(),
        sku: gatewaySkuSchema.optional(),
        ipConfigurations: z.array(subResourceSchema).max(MAX_ARRAY_LENGTH).optional(),
        gatewayDefaultSite: subResourceSchema.optional(),
        vpnClientConfiguration: z
          .object({
            radiusServerAddress: z.string().max(256).optional(),
            radiusServerSecret: safeText("The RADIUS secret.").optional(),
            vpnClientProtocols: z.array(z.string().max(64)).max(MAX_ARRAY_LENGTH).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("A virtual network gateway.");

/** Shared key payload of a connection. */
export const sharedKeySchema = z
  .object({
    value: z.string().min(1).max(MAX_TEXT_LENGTH).describe("The virtual network connection shared key value."),
  })
  .strict();

/** Reset payload of a connection shared key. */
export const resetSharedKeySchema = z
  .object({ keyLength: z.number().int().min(1).max(128).describe("Reset shared key length (1-128).") })
  .strict();

/** Parameters of the VPN device configuration script. */
export const vpnDeviceScriptSchema = z
  .object({
    deviceFamily: z.string().max(128).optional().describe("The device family for the vpn device."),
    firmwareVersion: z.string().max(128).optional().describe("The firmware version for the vpn device."),
    vendor: z.string().max(128).optional().describe("The vendor for the vpn device."),
  })
  .strict();

/** Parameters used to generate a VPN client package or profile. */
export const vpnClientParametersSchema = z
  .object({
    authenticationMethod: z.string().max(64).optional().describe("EAPTLS or EAPMSCHAPv2."),
    clientRootCertificates: z.array(z.string().max(MAX_TEXT_LENGTH)).max(MAX_ARRAY_LENGTH).optional(),
    processorArchitecture: z.string().max(64).optional().describe("Amd64 or X86."),
    radiusServerAuthCertificate: safeText("The RADIUS auth certificate.").optional(),
  })
  .strict();

/** P2S IPSec parameters of a virtual network gateway. */
export const vpnClientIpsecSchema = ipsecPolicySchema.describe(
  "P2S IPSec parameters of a virtual network gateway."
);
