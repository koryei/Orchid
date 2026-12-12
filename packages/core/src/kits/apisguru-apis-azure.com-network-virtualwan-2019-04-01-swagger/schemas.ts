/**
 * Strict Zod schemas for the VirtualWAN MCP tool surface.
 *
 * Every schema is bounded (length, array size, key count), strict about
 * unknown keys, and free of unbounded repetition, so hostile input cannot cause
 * ReDoS, prototype pollution or memory blow-ups. Body schemas are selected from
 * the route table by HTTP verb and resource collection, so no operation needs a
 * hand-written schema.
 */
import { z } from "zod";

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** Bounded, CRLF-free resource identifier schema (anti-ReDoS / anti-injection). */
const keySchema = (label: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(256)
    .regex(KEY_PATTERN, `${label} must be an alphanumeric resource identifier`)
    .refine((value) => !value.includes(".."), `${label} must not contain path traversal`)
    .describe(`The ${label}.`);

const shortText = (label: string): z.ZodString => z.string().max(4096).describe(label);
const locationSchema = (): z.ZodString =>
  z
    .string()
    .min(1)
    .max(256)
    .regex(/^[A-Za-z0-9][A-Za-z0-9 ()._-]*$/, "resource location must be a plain Azure region name")
    .describe("Resource location.");
const boundedArray = <T extends z.ZodTypeAny>(item: T, max: number): z.ZodArray<T> => z.array(item).max(max);

const subResourceSchema = z.object({ id: shortText("Resource ID.").optional() }).strict();
const addressSpaceSchema = z
  .object({ addressPrefixes: boundedArray(shortText("Address block in CIDR notation."), 64).optional() })
  .strict();
const bgpSettingsSchema = z
  .object({
    asn: z.number().optional().describe("The BGP speaker's ASN."),
    bgpPeeringAddress: shortText("The BGP peering address and BGP identifier.").optional(),
    peerWeight: z.number().optional().describe("The weight added to routes learned from this BGP speaker."),
  })
  .strict();
const devicePropertiesSchema = z
  .object({
    deviceModel: shortText("Model of the device.").optional(),
    deviceVendor: shortText("Name of the device vendor.").optional(),
    linkSpeedInMbps: z.number().optional().describe("Link speed."),
  })
  .strict();
const ipsecPolicySchema = z
  .object({
    dhGroup: shortText("DH group.").optional(),
    ikeEncryption: shortText("IKE encryption.").optional(),
    ikeIntegrity: shortText("IKE integrity.").optional(),
    ipsecEncryption: shortText("IPSec encryption.").optional(),
    ipsecIntegrity: shortText("IPSec integrity.").optional(),
    pfsGroup: shortText("PFS group.").optional(),
    saDataSizeKilobytes: z.number().optional(),
    saLifeTimeSeconds: z.number().optional(),
  })
  .strict();
const vpnClientConnectionHealthSchema = z
  .object({
    allocatedIpAddresses: boundedArray(shortText("Allocated IP address."), 64).optional(),
    totalEgressBytesTransferred: z.number().optional(),
    totalIngressBytesTransferred: z.number().optional(),
    vpnClientConnectionsCount: z.number().optional(),
  })
  .strict();
const tagsRecordSchema = z
  .record(z.string().max(256))
  .refine((tags) => Object.keys(tags).length <= 64, "too many tags")
  .refine((tags) => Object.keys(tags).every((key) => !FORBIDDEN_KEYS.has(key)), "prototype pollution key rejected");

/** Tags envelope accepted by every PATCH operation. */
export const tagsObjectSchema = z
  .object({ tags: tagsRecordSchema.optional().describe("Resource tags.") })
  .strict();

const hubVirtualNetworkConnectionSchema = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        allowHubToRemoteVnetTransit: z.boolean().optional(),
        allowRemoteVnetToUseHubVnetGateways: z.boolean().optional(),
        enableInternetSecurity: z.boolean().optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        remoteVirtualNetwork: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const p2sVpnGatewaySchema = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    location: locationSchema(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        customRoutes: addressSpaceSchema.optional(),
        p2SVpnServerConfiguration: subResourceSchema.optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        virtualHub: subResourceSchema.optional(),
        vpnClientAddressPool: addressSpaceSchema.optional(),
        vpnClientConnectionHealth: vpnClientConnectionHealthSchema.optional(),
        vpnGatewayScaleUnit: z.number().optional(),
      })
      .strict()
      .optional(),
    tags: tagsRecordSchema.optional(),
    type: shortText("Resource type.").optional(),
  })
  .strict();

const virtualHubSchema = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    location: locationSchema(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        addressPrefix: shortText("Address prefix.").optional(),
        expressRouteGateway: subResourceSchema.optional(),
        p2SVpnGateway: subResourceSchema.optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        routeTable: z
          .object({
            routes: boundedArray(
              z
                .object({
                  addressPrefixes: boundedArray(shortText("Address prefix."), 64).optional(),
                  nextHopIpAddress: shortText("Next hop IP address.").optional(),
                })
                .strict(),
              256
            ).optional(),
          })
          .strict()
          .optional(),
        virtualNetworkConnections: boundedArray(hubVirtualNetworkConnectionSchema, 256).optional(),
        virtualWan: subResourceSchema.optional(),
        vpnGateway: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
    tags: tagsRecordSchema.optional(),
    type: shortText("Resource type.").optional(),
  })
  .strict();

const p2sVpnServerConfigurationSchema = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        etag: shortText("ETag.").optional(),
        name: shortText("Resource name.").optional(),
        p2SVpnGateways: boundedArray(subResourceSchema, 256).optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        radiusServerAddress: shortText("Radius server address.").optional(),
        radiusServerSecret: shortText("Radius server secret.").optional(),
        vpnClientIpsecPolicies: boundedArray(ipsecPolicySchema, 64).optional(),
        vpnProtocols: boundedArray(shortText("VPN protocol."), 64).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const virtualWanSchema = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    location: locationSchema(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        allowBranchToBranchTraffic: z.boolean().optional(),
        allowVnetToVnetTraffic: z.boolean().optional(),
        disableVpnEncryption: z.boolean().optional(),
        office365LocalBreakoutCategory: shortText("Office 365 breakout category.").optional(),
        p2SVpnServerConfigurations: boundedArray(p2sVpnServerConfigurationSchema, 256).optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        securityProviderName: shortText("Security provider name.").optional(),
        virtualHubs: boundedArray(subResourceSchema, 256).optional(),
        vpnSites: boundedArray(subResourceSchema, 256).optional(),
      })
      .strict()
      .optional(),
    tags: tagsRecordSchema.optional(),
    type: shortText("Resource type.").optional(),
  })
  .strict();

const vpnConnectionSchema = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        connectionBandwidth: z.number().optional(),
        connectionStatus: shortText("Connection status.").optional(),
        egressBytesTransferred: z.number().optional(),
        enableBgp: z.boolean().optional(),
        enableInternetSecurity: z.boolean().optional(),
        enableRateLimiting: z.boolean().optional(),
        ingressBytesTransferred: z.number().optional(),
        ipsecPolicies: boundedArray(ipsecPolicySchema, 64).optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        remoteVpnSite: subResourceSchema.optional(),
        routingWeight: z.number().optional(),
        sharedKey: shortText("Shared key.").optional(),
        useLocalAzureIpAddress: z.boolean().optional(),
        usePolicyBasedTrafficSelectors: z.boolean().optional(),
        vpnConnectionProtocolType: shortText("VPN connection protocol.").optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const vpnGatewaySchema = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    location: locationSchema(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        bgpSettings: bgpSettingsSchema.optional(),
        connections: boundedArray(vpnConnectionSchema, 256).optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        virtualHub: subResourceSchema.optional(),
        vpnGatewayScaleUnit: z.number().optional(),
      })
      .strict()
      .optional(),
    tags: tagsRecordSchema.optional(),
    type: shortText("Resource type.").optional(),
  })
  .strict();

const vpnSiteSchema = z
  .object({
    etag: shortText("ETag.").optional(),
    id: shortText("Resource ID.").optional(),
    location: locationSchema(),
    name: shortText("Resource name.").optional(),
    properties: z
      .object({
        addressSpace: addressSpaceSchema.optional(),
        bgpProperties: bgpSettingsSchema.optional(),
        deviceProperties: devicePropertiesSchema.optional(),
        ipAddress: shortText("IP address.").optional(),
        isSecuritySite: z.boolean().optional(),
        provisioningState: shortText("Provisioning state.").optional(),
        siteKey: shortText("Site key.").optional(),
        virtualWan: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
    tags: tagsRecordSchema.optional(),
    type: shortText("Resource type.").optional(),
  })
  .strict();

const vpnProfileParametersSchema = z
  .object({ authenticationMethod: shortText("VPN client authentication method.").optional() })
  .strict();

const vpnSitesConfigurationRequestSchema = z
  .object({
    outputBlobSasUrl: z
      .string()
      .min(1)
      .max(4096)
      .regex(/^https:\/\//, "outputBlobSasUrl must be an https URL")
      .describe("The sas-url to download the configurations for vpn-sites."),
    vpnSites: boundedArray(shortText("Resource ID of a vpn-site."), 256)
      .optional()
      .describe("List of resource-ids of the vpn-sites for which config is to be downloaded."),
  })
  .strict();

/** Input schema of one path parameter, keyed by its OpenAPI name. */
export function pathParamSchema(name: string): z.ZodType<string> {
  return keySchema(name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase());
}

/**
 * Request-body schema of one operation, chosen from its verb and the resource
 * collection in its path.
 */
export function bodySchemaFor(method: string, path: string): z.ZodTypeAny {
  if (method === "PATCH") {
    return tagsObjectSchema.describe("Parameters supplied to update resource tags.");
  }
  if (path.endsWith("/generatevpnprofile")) {
    return vpnProfileParametersSchema.describe("Parameters supplied to generate the VPN profile.");
  }
  if (path.endsWith("/vpnConfiguration")) {
    return vpnSitesConfigurationRequestSchema.describe("Parameters supplied to download vpn-sites configuration.");
  }
  const collection = path.split("/").reverse().find((segment) => segment.length > 0 && !segment.startsWith("{"));
  switch (collection) {
    case "p2svpnGateways":
      return p2sVpnGatewaySchema.describe("Parameters supplied to create or update the gateway.");
    case "virtualHubs":
      return virtualHubSchema.describe("Parameters supplied to create or update the VirtualHub.");
    case "virtualWans":
      return virtualWanSchema.describe("Parameters supplied to create or update the VirtualWAN.");
    case "p2sVpnServerConfigurations":
      return p2sVpnServerConfigurationSchema.describe("Parameters supplied to create or update a configuration.");
    case "vpnGateways":
      return vpnGatewaySchema.describe("Parameters supplied to create or update the vpn gateway.");
    case "vpnConnections":
      return vpnConnectionSchema.describe("Parameters supplied to create or update the VPN connection.");
    case "vpnSites":
      return vpnSiteSchema.describe("Parameters supplied to create or update the VpnSite.");
    default:
      return z.never();
  }
}
