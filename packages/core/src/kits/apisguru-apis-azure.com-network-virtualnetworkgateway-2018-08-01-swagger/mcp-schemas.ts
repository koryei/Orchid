/**
 * Zod input schemas of the MCP tools: path-parameter schemas are generated
 * from each operation's path template, body schemas mirror the OpenAPI models.
 */
import { z } from "zod";
import type {
  BgpSettings,
  ConnectionResetSharedKey,
  ConnectionSharedKey,
  IpsecPolicy,
  LocalNetworkGateway,
  VirtualNetworkGateway,
  VirtualNetworkGatewayConnection,
  VpnClientIPsecParameters,
  VpnClientParameters,
  VpnDeviceScriptParameters,
} from "./types";

/** Longest accepted identifier accepted by the shared MCP schemas. */
export const MAX_IDENTIFIER_LENGTH = 1024;

const identifier = z.string().min(1).max(MAX_IDENTIFIER_LENGTH);
const tagValue = z.string().max(MAX_IDENTIFIER_LENGTH);

/** Path-parameter schemas keyed by the placeholder name used in the OpenAPI paths. */
export const PATH_PARAMS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: identifier.describe("The Azure subscription ID."),
  resourceGroupName: identifier.describe("The name of the resource group."),
  virtualNetworkGatewayConnectionName: identifier.describe(
    "The name of the virtual network gateway connection."
  ),
  localNetworkGatewayName: identifier.describe("The name of the local network gateway."),
  virtualNetworkGatewayName: identifier.describe("The name of the virtual network gateway."),
};

/** Optional/required query parameters exposed by individual tools. */
export const QUERY_PARAMS = {
  peer: identifier,
  gatewayVip: identifier.optional(),
} as const;

const resourceIdSchema = z.object({ id: z.string().optional() }).strict();

/** Tags input for the PATCH operations. */
export const tagsSchema = z.object({ tags: z.record(tagValue).optional() }).strict();

const bgpSettingsSchema: z.ZodType<BgpSettings> = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: z.string().optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();

const addressSpaceSchema = z.object({ addressPrefixes: z.array(z.string()).optional() }).strict();

const ipsecPolicySchema: z.ZodType<IpsecPolicy> = z
  .object({
    dhGroup: z.string().optional(),
    ikeEncryption: z.string().optional(),
    ikeIntegrity: z.string().optional(),
    ipsecEncryption: z.string().optional(),
    ipsecIntegrity: z.string().optional(),
    pfsGroup: z.string().optional(),
    saDataSizeKilobytes: z.number().int().optional(),
    saLifeTimeSeconds: z.number().int().optional(),
  })
  .strict();

const vpnClientIpsecParametersSchema: z.ZodType<VpnClientIPsecParameters> = z
  .object({
    dhGroup: z.string().optional(),
    ikeEncryption: z.string().optional(),
    ikeIntegrity: z.string().optional(),
    ipsecEncryption: z.string().optional(),
    ipsecIntegrity: z.string().optional(),
    pfsGroup: z.string().optional(),
    saDataSizeKilobytes: z.number().int().optional(),
    saLifeTimeSeconds: z.number().int().optional(),
  })
  .strict();

const vpnClientParametersSchema: z.ZodType<VpnClientParameters> = z
  .object({
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    clientRootCertificates: z.array(z.string()).optional(),
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    radiusServerAuthCertificate: z.string().optional(),
  })
  .strict();

const vpnDeviceScriptParametersSchema: z.ZodType<VpnDeviceScriptParameters> = z
  .object({
    deviceFamily: z.string().optional(),
    firmwareVersion: z.string().optional(),
    vendor: z.string().optional(),
  })
  .strict();

const sharedKeySchema: z.ZodType<ConnectionSharedKey> = z
  .object({ id: z.string().optional(), value: z.string() })
  .strict();

const resetSharedKeySchema: z.ZodType<ConnectionResetSharedKey> = z
  .object({ keyLength: z.number().int().min(1).max(128) })
  .strict();

const localGatewaySchema: z.ZodType<LocalNetworkGateway> = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(tagValue).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        bgpSettings: bgpSettingsSchema.optional(),
        gatewayIpAddress: z.string().optional(),
        localNetworkAddressSpace: addressSpaceSchema.optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const gatewaySchema: z.ZodType<VirtualNetworkGateway> = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(tagValue).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        activeActive: z.boolean().optional(),
        bgpSettings: bgpSettingsSchema.optional(),
        enableBgp: z.boolean().optional(),
        gatewayDefaultSite: resourceIdSchema.optional(),
        gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
        ipConfigurations: z
          .array(
            z
              .object({
                id: z.string().optional(),
                name: z.string().optional(),
                etag: z.string().optional(),
                properties: z
                  .object({
                    privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
                    provisioningState: z.string().optional(),
                    publicIPAddress: resourceIdSchema.optional(),
                    subnet: resourceIdSchema.optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        sku: z
          .object({
            capacity: z.number().int().optional(),
            name: z.string().optional(),
            tier: z.string().optional(),
          })
          .strict()
          .optional(),
        vpnClientConfiguration: z
          .object({
            radiusServerAddress: z.string().optional(),
            radiusServerSecret: z.string().optional(),
            vpnClientAddressPool: addressSpaceSchema.optional(),
            vpnClientIpsecPolicies: z.array(ipsecPolicySchema).optional(),
            vpnClientProtocols: z.array(z.enum(["IkeV2", "SSTP", "OpenVPN"])).optional(),
          })
          .strict()
          .optional(),
        vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const connectionSchema: z.ZodType<VirtualNetworkGatewayConnection> = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(tagValue).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        authorizationKey: z.string().optional(),
        connectionProtocol: z.enum(["IKEv2", "IKEv1"]).optional(),
        connectionStatus: z.string().optional(),
        connectionType: z.enum(["IPsec", "Vnet2Vnet", "ExpressRoute", "VPNClient"]).optional(),
        egressBytesTransferred: z.number().int().optional(),
        enableBgp: z.boolean().optional(),
        expressRouteGatewayBypass: z.boolean().optional(),
        ingressBytesTransferred: z.number().int().optional(),
        ipsecPolicies: z.array(ipsecPolicySchema).optional(),
        localNetworkGateway2: localGatewaySchema.optional(),
        peer: resourceIdSchema.optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        routingWeight: z.number().int().optional(),
        sharedKey: z.string().optional(),
        usePolicyBasedTrafficSelectors: z.boolean().optional(),
        virtualNetworkGateway1: gatewaySchema.optional(),
        virtualNetworkGateway2: gatewaySchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

/** Body schemas keyed by the marker used in the tool table. */
export const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  connection: connectionSchema,
  gateway: gatewaySchema,
  localGateway: localGatewaySchema,
  sharedKey: sharedKeySchema,
  resetSharedKey: resetSharedKeySchema,
  vpnClient: vpnClientParametersSchema,
  vpnIpsec: vpnClientIpsecParametersSchema,
  vpnDevice: vpnDeviceScriptParametersSchema,
};

/** Empty strict input, kept for tools without any parameter. */
export const emptyInput = z.object({}).strict();
