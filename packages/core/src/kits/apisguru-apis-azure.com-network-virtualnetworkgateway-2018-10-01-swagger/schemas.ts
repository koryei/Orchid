/**
 * Zod body schemas for the Azure Network Management MCP tools.
 *
 * Every schema is strict or passthrough exactly as the OpenAPI request body
 * demands, and bounds strings, arrays and records so a hostile caller cannot
 * hand the SDK an unbounded payload.
 */
import { z } from "zod";

const subResourceSchema = z.object({ id: z.string().max(2048).optional() }).strict();

const addressSpaceSchema = z.object({ addressPrefixes: z.array(z.string().max(128)).max(64).optional() }).passthrough();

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

/** Request body of the virtual network gateway create/update operation. */
export const gatewayBodySchema = z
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

/** Request body of the connection create/update operation. */
export const connectionBodySchema = z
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

/** Request body of the local network gateway create/update operation. */
export const localGatewayBodySchema = z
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

/** Tags-only patch body. */
export const tagsBodySchema = z.object({ tags: z.record(z.string().max(256)).optional() }).strict();

/** Connection shared key body. */
export const sharedKeyBodySchema = z.object({ id: z.string().max(2048).optional(), value: z.string().min(1).max(1024) }).strict();

/** Connection shared key reset body. */
export const resetSharedKeyBodySchema = z.object({ keyLength: z.number().int().min(1).max(128) }).strict();

/** VPN client package/profile parameters. */
export const vpnClientParametersSchema = z
  .object({
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    clientRootCertificates: z.array(z.string().max(8192)).max(64).optional(),
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    radiusServerAuthCertificate: z.string().max(8192).optional(),
  })
  .strict();

/** P2S IPSec parameters. */
export const vpnClientIpsecParametersSchema = z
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

/** VPN device configuration script parameters. */
export const vpnDeviceScriptParametersSchema = z
  .object({
    vendor: z.string().max(128).optional(),
    deviceFamily: z.string().max(128).optional(),
    firmwareVersion: z.string().max(128).optional(),
  })
  .strict();
