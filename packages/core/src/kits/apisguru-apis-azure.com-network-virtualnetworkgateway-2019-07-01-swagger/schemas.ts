/**
 * Zod input schemas generated from the operation table.
 *
 * Each row's schema is built from the path parameters of its template plus the
 * JSON body (or query field) the operation accepts, so no schema is typed out
 * twice and every row gets a strict, bounded validator.
 */
import { z } from "zod";
import { ARM, ROUTES, pathParamNames } from "./routes";

const MAX_TEXT_LENGTH = 8192;
const MAX_ARRAY_LENGTH = 128;
const UNSAFE_SEGMENT = /[\u0000-\u001f\u007f\\]|\.\.|%2e|%2f|%5c/i;

/**
 * Bounded, linear-time string schema: rejects traversal/CRLF markers and caps
 * length so no input can trigger catastrophic backtracking or giant payloads.
 */
const safeSegment = (what: string): z.ZodTypeAny =>
  z
    .string()
    .min(1)
    .max(128)
    .superRefine((value, ctx) => {
      if (UNSAFE_SEGMENT.test(value)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unsafe characters in ${what}` });
      }
    });

const shortText = z.string().max(MAX_TEXT_LENGTH);

const tagRecord = z
  .record(shortText)
  .refine((tags) => Object.keys(tags).length <= MAX_ARRAY_LENGTH, { message: "Too many tags" });

const tagsObject = z.object({ tags: tagRecord.optional() }).strict();
const addressSpace = z.object({ addressPrefixes: z.array(shortText).max(MAX_ARRAY_LENGTH).optional() }).strict();
const bgpSettings = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: shortText.optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();
const ipsecPolicy = z
  .object({
    saLifeTimeSeconds: z.number().int(),
    saDataSizeKilobytes: z.number().int(),
    ipsecEncryption: shortText,
    ipsecIntegrity: shortText,
    ikeEncryption: shortText,
    ikeIntegrity: shortText,
    dhGroup: shortText,
    pfsGroup: shortText,
  })
  .strict();
const vpnClientParameters = z
  .object({
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    radiusServerAuthCertificate: shortText.optional(),
    clientRootCertificates: z.array(shortText).max(MAX_ARRAY_LENGTH).optional(),
  })
  .strict();
const packetCaptureStart = z.object({ filterData: shortText.optional() }).strict();
const packetCaptureStop = z.object({ sasUrl: shortText.optional() }).strict();
const vpnDeviceScriptParameters = z
  .object({
    vendor: shortText.optional(),
    deviceFamily: shortText.optional(),
    firmwareVersion: shortText.optional(),
  })
  .strict();
const connectionSharedKey = z
  .object({ id: shortText.optional(), value: z.string().min(1).max(MAX_TEXT_LENGTH) })
  .strict();
const connectionResetSharedKey = z.object({ keyLength: z.number().int().min(1).max(128) }).strict();
const gatewayRef = z
  .object({
    id: shortText.optional(),
    location: shortText.optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const connectionBody = z
  .object({
    id: shortText.optional(),
    name: shortText.optional(),
    type: shortText.optional(),
    location: shortText.optional(),
    tags: tagRecord.optional(),
    etag: shortText.optional(),
    properties: z
      .object({
        authorizationKey: shortText.optional(),
        virtualNetworkGateway1: gatewayRef,
        virtualNetworkGateway2: gatewayRef.optional(),
        localNetworkGateway2: gatewayRef.optional(),
        connectionType: z.enum(["IPsec", "Vnet2Vnet", "ExpressRoute", "VPNClient"]),
        connectionProtocol: z.enum(["IKEv2", "IKEv1"]).optional(),
        routingWeight: z.number().int().optional(),
        sharedKey: shortText.optional(),
        enableBgp: z.boolean().optional(),
        usePolicyBasedTrafficSelectors: z.boolean().optional(),
        ipsecPolicies: z.array(ipsecPolicy).max(MAX_ARRAY_LENGTH).optional(),
        expressRouteGatewayBypass: z.boolean().optional(),
        peer: z.object({ id: shortText.optional() }).strict().optional(),
      })
      .strict(),
  })
  .strict();

const localNetworkGatewayBody = z
  .object({
    id: shortText.optional(),
    name: shortText.optional(),
    type: shortText.optional(),
    location: shortText.optional(),
    tags: tagRecord.optional(),
    etag: shortText.optional(),
    properties: z
      .object({
        localNetworkAddressSpace: addressSpace.optional(),
        gatewayIpAddress: shortText.optional(),
        bgpSettings: bgpSettings.optional(),
        resourceGuid: shortText.optional(),
        provisioningState: shortText.optional(),
      })
      .strict(),
  })
  .strict();

const virtualNetworkGatewayBody = z
  .object({
    id: shortText.optional(),
    name: shortText.optional(),
    type: shortText.optional(),
    location: shortText.optional(),
    tags: tagRecord.optional(),
    etag: shortText.optional(),
    properties: z
      .object({
        ipConfigurations: z.array(z.record(z.unknown())).max(MAX_ARRAY_LENGTH).optional(),
        gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
        vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
        vpnGatewayGeneration: z.enum(["None", "Generation1", "Generation2"]).optional(),
        enableBgp: z.boolean().optional(),
        activeActive: z.boolean().optional(),
        gatewayDefaultSite: z.object({ id: shortText.optional() }).strict().optional(),
        sku: z
          .object({ name: shortText.optional(), tier: shortText.optional(), capacity: z.number().int().optional() })
          .strict()
          .optional(),
        vpnClientConfiguration: z.record(z.unknown()).optional(),
        bgpSettings: bgpSettings.optional(),
        customRoutes: addressSpace.optional(),
        resourceGuid: shortText.optional(),
        provisioningState: shortText.optional(),
      })
      .strict(),
  })
  .strict();

const peer = z.string().min(1).max(64).describe("The IP address of the peer");
const optionalPeer = z.string().max(64).optional().describe("The IP address of the peer");
const gatewayVip = z.string().max(64).optional().describe("VIP of the active-active gateway instance");

/** Required JSON body per row index. */
const BODIES: Readonly<Record<number, z.ZodTypeAny>> = {
  3: tagsObject,
  4: connectionBody,
  6: connectionSharedKey,
  7: connectionResetSharedKey,
  9: packetCaptureStop,
  10: vpnDeviceScriptParameters,
  14: tagsObject,
  15: localNetworkGatewayBody,
  19: tagsObject,
  20: virtualNetworkGatewayBody,
  22: vpnClientParameters,
  23: vpnClientParameters,
  32: ipsecPolicy,
  34: packetCaptureStop,
};

/** Optional JSON body per row index. */
const OPTIONAL_BODIES: Readonly<Record<number, z.ZodTypeAny>> = {
  8: packetCaptureStart,
  33: packetCaptureStart,
};

/** Extra non-body fields per row index. */
const EXTRAS: Readonly<Record<number, Record<string, z.ZodTypeAny>>> = {
  24: { peer },
  25: { peer: optionalPeer },
  30: { gatewayVip },
};

/** Query-string fields per row index. */
export const QUERY_FIELDS: Readonly<Record<number, readonly string[]>> = {
  24: ["peer"],
  25: ["peer"],
  30: ["gatewayVip"],
};

/** Schema of one ARM path parameter. */
const PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: safeSegment("subscription id")
    .optional()
    .describe("Azure subscription id (defaults to the client one)"),
  resourceGroupName: safeSegment("resource group name").describe("The Azure resource group name"),
  virtualNetworkGatewayConnectionName: safeSegment("connection name").describe(
    "The virtual network gateway connection name"
  ),
  virtualNetworkGatewayName: safeSegment("gateway name").describe("The virtual network gateway name"),
  localNetworkGatewayName: safeSegment("local gateway name").describe("The local network gateway name"),
};

/** Strict object schema of every path parameter of a template. */
export function pathSchema(template: string): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(template)) {
    shape[name] = PARAM_SCHEMAS[name] ?? safeSegment(name);
  }
  return z.object(shape).strict();
}

/** Strict input schema of one operation table row. */
export function rowSchema(index: number): z.ZodTypeAny {
  const row = ROUTES[index];
  const base = pathSchema(`${ARM}${row?.[1] ?? ""}`);
  const extra: Record<string, z.ZodTypeAny> = { ...(EXTRAS[index] ?? {}) };
  const required = BODIES[index];
  const optional = OPTIONAL_BODIES[index];
  if (required !== undefined) extra["body"] = required;
  if (optional !== undefined) extra["body"] = optional.optional();
  return Object.keys(extra).length === 0 ? base : base.extend(extra);
}
