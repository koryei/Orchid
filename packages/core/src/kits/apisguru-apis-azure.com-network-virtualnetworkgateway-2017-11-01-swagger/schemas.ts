/**
 * Zod input schemas of the MCP tools.
 *
 * Each tool schema is generated from its table row: the path parameters of the
 * row's template become required `min(1)` strings, the optional `api-version`
 * query parameter is added, the row's extra query parameter (`peer` or
 * `gatewayVip`) gets its own rule, and a JSON body schema is attached when the
 * operation accepts one. Every object is strict, so an unexpected key (including
 * a prototype-polluting one) is rejected.
 */
import { z } from "zod";
import { TPL, pathNames } from "./endpoints";
import type { Row } from "./types";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-11-01");

const PATH_SCHEMAS: ReadonlyMap<string, z.ZodString> = new Map([
  [
    "subscriptionId",
    z.string().min(1).describe("Subscription credentials that uniquely identify the Microsoft Azure subscription"),
  ],
  ["resourceGroupName", z.string().min(1).describe("The name of the resource group")],
  ["virtualNetworkGatewayConnectionName", z.string().min(1).describe("The name of the virtual network gateway connection")],
  ["localNetworkGatewayName", z.string().min(1).describe("The name of the local network gateway")],
  ["virtualNetworkGatewayName", z.string().min(1).describe("The name of the virtual network gateway")],
]);

const subResourceSchema = z.object({ id: z.string().optional().describe("Resource ID") }).strict();

const tagsObjectSchema = z.object({ tags: z.record(z.string()).optional().describe("Resource tags") }).strict();

const bgpSettingsSchema = z
  .object({
    asn: z.number().optional().describe("The BGP speaker's ASN"),
    bgpPeeringAddress: z.string().optional().describe("The BGP peering address and BGP identifier"),
    peerWeight: z.number().optional().describe("The weight added to routes learned from this speaker"),
  })
  .strict();

const addressSpaceSchema = z
  .object({ addressPrefixes: z.array(z.string()).optional().describe("Address blocks in CIDR notation") })
  .strict();

const localNetworkGatewayBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional().describe("A unique read-only string"),
    properties: z
      .object({
        bgpSettings: bgpSettingsSchema.optional(),
        gatewayIpAddress: z.string().optional().describe("IP address of local network gateway"),
        localNetworkAddressSpace: addressSpaceSchema.optional(),
        resourceGuid: z.string().optional().describe("The resource GUID property"),
      })
      .strict(),
  })
  .strict();

const skuNameEnum = z.enum(["Basic", "HighPerformance", "Standard", "UltraPerformance", "VpnGw1", "VpnGw2", "VpnGw3"]);

const gatewaySkuSchema = z
  .object({
    name: skuNameEnum.optional().describe("Gateway SKU name"),
    tier: skuNameEnum.optional().describe("Gateway SKU tier"),
    capacity: z.number().optional().describe("The capacity"),
  })
  .strict();

const gatewayIpConfigurationSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        publicIPAddress: subResourceSchema.optional(),
        subnet: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const virtualNetworkGatewayBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        activeActive: z.boolean().optional().describe("ActiveActive flag"),
        bgpSettings: bgpSettingsSchema.optional(),
        enableBgp: z.boolean().optional(),
        gatewayDefaultSite: subResourceSchema.optional(),
        gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
        ipConfigurations: z.array(gatewayIpConfigurationSchema).optional(),
        resourceGuid: z.string().optional(),
        sku: gatewaySkuSchema.optional(),
        vpnClientConfiguration: z
          .object({
            radiusServerAddress: z.string().optional(),
            radiusServerSecret: z.string().optional(),
            vpnClientAddressPool: addressSpaceSchema.optional(),
            vpnClientProtocols: z.array(z.enum(["IkeV2", "SSTP"])).optional(),
          })
          .strict()
          .optional(),
        vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
      })
      .strict(),
  })
  .strict();

const ipsecPolicySchema = z
  .object({
    dhGroup: z.enum(["None", "DHGroup1", "DHGroup2", "DHGroup14", "DHGroup2048", "ECP256", "ECP384", "DHGroup24"]),
    ikeEncryption: z.enum(["DES", "DES3", "AES128", "AES192", "AES256"]),
    ikeIntegrity: z.enum(["MD5", "SHA1", "SHA256", "SHA384"]),
    ipsecEncryption: z.enum(["None", "DES", "DES3", "AES128", "AES192", "AES256", "GCMAES128", "GCMAES192", "GCMAES256"]),
    ipsecIntegrity: z.enum(["MD5", "SHA1", "SHA256", "GCMAES128", "GCMAES192", "GCMAES256"]),
    pfsGroup: z.enum(["None", "PFS1", "PFS2", "PFS2048", "ECP256", "ECP384", "PFS24"]),
    saDataSizeKilobytes: z.number().describe("IPSec SA payload size in KB"),
    saLifeTimeSeconds: z.number().describe("IPSec SA lifetime in seconds"),
  })
  .strict();

const connectionBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        authorizationKey: z.string().optional(),
        connectionType: z.enum(["IPsec", "Vnet2Vnet", "ExpressRoute", "VPNClient"]),
        enableBgp: z.boolean().optional(),
        ipsecPolicies: z.array(ipsecPolicySchema).optional(),
        localNetworkGateway2: localNetworkGatewayBodySchema.optional(),
        peer: subResourceSchema.optional(),
        resourceGuid: z.string().optional(),
        routingWeight: z.number().optional(),
        sharedKey: z.string().optional(),
        usePolicyBasedTrafficSelectors: z.boolean().optional(),
        virtualNetworkGateway1: virtualNetworkGatewayBodySchema,
        virtualNetworkGateway2: virtualNetworkGatewayBodySchema.optional(),
      })
      .strict(),
  })
  .strict();

const connectionSharedKeySchema = z
  .object({ value: z.string().describe("The virtual network connection shared key value") })
  .strict();

const connectionResetSharedKeySchema = z
  .object({
    keyLength: z
      .number()
      .int()
      .min(1)
      .max(128)
      .describe("The virtual network connection reset shared key length, between 1 and 128"),
  })
  .strict();

const vpnClientParametersSchema = z
  .object({
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    clientRootCertificates: z.array(z.string()).optional(),
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    radiusServerAuthCertificate: z.string().optional(),
  })
  .strict();

const vpnDeviceScriptParametersSchema = z
  .object({
    deviceFamily: z.string().optional().describe("The device family for the vpn device"),
    firmwareVersion: z.string().optional().describe("The firmware version for the vpn device"),
    vendor: z.string().optional().describe("The vendor for the vpn device"),
  })
  .strict();

/** Body schema of every operation that accepts a JSON body. */
const BODY_SCHEMAS: ReadonlyMap<string, z.ZodTypeAny> = new Map<string, z.ZodTypeAny>([
  ["VirtualNetworkGatewayConnections_UpdateTags", tagsObjectSchema],
  ["VirtualNetworkGatewayConnections_CreateOrUpdate", connectionBodySchema],
  ["VirtualNetworkGatewayConnections_SetSharedKey", connectionSharedKeySchema],
  ["VirtualNetworkGatewayConnections_ResetSharedKey", connectionResetSharedKeySchema],
  ["VirtualNetworkGateways_VpnDeviceConfigurationScript", vpnDeviceScriptParametersSchema],
  ["LocalNetworkGateways_UpdateTags", tagsObjectSchema],
  ["LocalNetworkGateways_CreateOrUpdate", localNetworkGatewayBodySchema],
  ["VirtualNetworkGateways_UpdateTags", tagsObjectSchema],
  ["VirtualNetworkGateways_CreateOrUpdate", virtualNetworkGatewayBodySchema],
  ["VirtualNetworkGateways_Generatevpnclientpackage", vpnClientParametersSchema],
  ["VirtualNetworkGateways_GenerateVpnProfile", vpnClientParametersSchema],
]);

/** Extra query rules of the rows that forward `peer` or `gatewayVip`. */
const QUERY_SCHEMAS: ReadonlyMap<string, z.ZodTypeAny> = new Map<string, z.ZodTypeAny>([
  ["peer", z.string().min(1).describe("The IP address of the peer")],
]);

/** Query parameter rules per operation id, overriding the shared defaults. */
const ROW_QUERY: ReadonlyMap<string, { name: string; schema: z.ZodTypeAny }> = new Map([
  ["VirtualNetworkGateways_GetAdvertisedRoutes", { name: "peer", schema: QUERY_SCHEMAS.get("peer") ?? z.string() }],
  [
    "VirtualNetworkGateways_GetBgpPeerStatus",
    { name: "peer", schema: z.string().optional().describe("The IP address of the peer to retrieve the status of") },
  ],
  [
    "VirtualNetworkGateways_Reset",
    {
      name: "gatewayVip",
      schema: z
        .string()
        .optional()
        .describe("Virtual network gateway vip address supplied to the begin reset of the active-active gateway"),
    },
  ],
]);

/** Builds the strict input schema of one table row. */
export function rowSchema(row: Row): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathNames(TPL + row[2])) {
    shape[name] = PATH_SCHEMAS.get(name) ?? z.string().min(1);
  }
  shape["apiVersion"] = apiVersionSchema;
  const extra = ROW_QUERY.get(row[0]);
  if (extra !== undefined) {
    shape[extra.name] = extra.schema;
  }
  const body = BODY_SCHEMAS.get(row[0]);
  if (body !== undefined) {
    shape["body"] = body;
  }
  return z.object(shape).strict();
}
