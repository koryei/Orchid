import { z } from "zod";
import { jsonPayload, PATH_PARAMS, subscriptionId } from "./schemas-head";
import type { Route } from "./routes";

const subResource = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .strict()
  .describe("Reference to another subresource");

const addressSpace = z
  .object({ addressPrefixes: z.array(z.string()).optional() })
  .strict()
  .describe("AddressSpace contains an array of IP address ranges");

const tags = z.record(z.string()).describe("Resource tags");

const tagsObject = z.object({ tags: tags.optional() }).strict().describe("Tags object for patch operations");

const bgpSettings = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: z.string().optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();

const ipsecPolicy = z
  .object({
    saLifeTimeSeconds: z.number().int(),
    saDataSizeKilobytes: z.number().int(),
    ipsecEncryption: z.string(),
    ipsecIntegrity: z.string(),
    ikeEncryption: z.string(),
    ikeIntegrity: z.string(),
    dhGroup: z.string(),
    pfsGroup: z.string(),
  })
  .strict();

const hubConnectionProperties = z
  .object({
    allowHubToRemoteVnetTransit: z.boolean().optional(),
    allowRemoteVnetToUseHubVnetGateways: z.boolean().optional(),
    enableInternetSecurity: z.boolean().optional(),
    remoteVirtualNetwork: subResource.optional(),
  })
  .strict();

const hubConnectionBody = z
  .object({
    name: z.string().optional(),
    properties: hubConnectionProperties.optional(),
  })
  .strict();

const p2sGatewayProperties = z
  .object({
    customRoutes: addressSpace.optional(),
    p2SVpnServerConfiguration: subResource.optional(),
    virtualHub: subResource.optional(),
    vpnClientAddressPool: addressSpace.optional(),
    vpnGatewayScaleUnit: z.number().int().optional(),
  })
  .strict();

const p2sGatewayBody = z
  .object({
    location: z.string().min(1),
    tags: tags.optional(),
    properties: p2sGatewayProperties.optional(),
  })
  .strict();

const virtualHubProperties = z
  .object({
    addressPrefix: z.string().optional(),
    expressRouteGateway: subResource.optional(),
    p2SVpnGateway: subResource.optional(),
    routeTable: z
      .object({
        routes: z
          .array(
            z
              .object({
                addressPrefixes: z.array(z.string()).optional(),
                nextHopIpAddress: z.string().optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
    virtualNetworkConnections: z.array(hubConnectionBody).optional(),
    virtualWan: subResource.optional(),
    vpnGateway: subResource.optional(),
  })
  .strict();

const virtualHubBody = z
  .object({
    location: z.string().min(1),
    tags: tags.optional(),
    properties: virtualHubProperties.optional(),
  })
  .strict();

const virtualWanProperties = z
  .object({
    allowBranchToBranchTraffic: z.boolean().optional(),
    allowVnetToVnetTraffic: z.boolean().optional(),
    disableVpnEncryption: z.boolean().optional(),
    office365LocalBreakoutCategory: z.string().optional(),
    securityProviderName: z.string().optional(),
    virtualHubs: z.array(subResource).optional(),
    vpnSites: z.array(subResource).optional(),
  })
  .strict();

const virtualWanBody = z
  .object({
    location: z.string().min(1),
    tags: tags.optional(),
    properties: virtualWanProperties.optional(),
  })
  .strict();

const vpnConnectionProperties = z
  .object({
    connectionBandwidth: z.number().int().optional(),
    enableBgp: z.boolean().optional(),
    enableInternetSecurity: z.boolean().optional(),
    enableRateLimiting: z.boolean().optional(),
    ipsecPolicies: z.array(ipsecPolicy).optional(),
    remoteVpnSite: subResource.optional(),
    routingWeight: z.number().int().optional(),
    sharedKey: z.string().optional(),
    useLocalAzureIpAddress: z.boolean().optional(),
    usePolicyBasedTrafficSelectors: z.boolean().optional(),
    vpnConnectionProtocolType: z.enum(["IKEv2", "IKEv1"]).optional(),
  })
  .strict();

const vpnConnectionBody = z
  .object({
    name: z.string().optional(),
    properties: vpnConnectionProperties.optional(),
  })
  .strict();

const vpnGatewayProperties = z
  .object({
    bgpSettings: bgpSettings.optional(),
    connections: z.array(vpnConnectionBody).optional(),
    virtualHub: subResource.optional(),
    vpnGatewayScaleUnit: z.number().int().optional(),
  })
  .strict();

const vpnGatewayBody = z
  .object({
    location: z.string().min(1),
    tags: tags.optional(),
    properties: vpnGatewayProperties.optional(),
  })
  .strict();

const deviceProperties = z
  .object({
    deviceModel: z.string().optional(),
    deviceVendor: z.string().optional(),
    linkSpeedInMbps: z.number().int().optional(),
  })
  .strict();

const vpnSiteLinkBody = z
  .object({
    name: z.string().optional(),
    properties: z
      .object({
        bgpProperties: z
          .object({ asn: z.number().int().optional(), bgpPeeringAddress: z.string().optional() })
          .strict()
          .optional(),
        ipAddress: z.string().optional(),
        linkProperties: z
          .object({ linkProviderName: z.string().optional(), linkSpeedInMbps: z.number().int().optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const vpnSiteBody = z
  .object({
    location: z.string().min(1),
    tags: tags.optional(),
    properties: z
      .object({
        addressSpace: addressSpace.optional(),
        bgpProperties: bgpSettings.optional(),
        deviceProperties: deviceProperties.optional(),
        ipAddress: z.string().optional(),
        isSecuritySite: z.boolean().optional(),
        siteKey: z.string().optional(),
        virtualWan: subResource.optional(),
        vpnSiteLinks: z.array(vpnSiteLinkBody).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const certificateProperties = z
  .object({
    publicCertData: z.string().optional(),
    thumbprint: z.string().optional(),
  })
  .strict();

const certificateBody = z.object({ name: z.string().optional(), properties: certificateProperties.optional() }).strict();

const p2sServerConfigurationBody = z
  .object({
    name: z.string().optional(),
    properties: z
      .object({
        p2SVpnServerConfigRadiusClientRootCertificates: z.array(certificateBody).optional(),
        p2SVpnServerConfigRadiusServerRootCertificates: z.array(certificateBody).optional(),
        p2SVpnServerConfigVpnClientRevokedCertificates: z.array(certificateBody).optional(),
        p2SVpnServerConfigVpnClientRootCertificates: z.array(certificateBody).optional(),
        radiusServerAddress: z.string().optional(),
        radiusServerSecret: z.string().optional(),
        vpnClientIpsecPolicies: z.array(ipsecPolicy).optional(),
        vpnProtocols: z.array(z.enum(["IkeV2", "OpenVPN"])).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const p2sProfileParameters = z.object({ authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional() }).strict();

const vpnSitesConfigurationRequest = z
  .object({
    outputBlobSasUrl: z.string().min(1).describe("The sas-url to download the configurations for vpn-sites"),
    vpnSites: z.array(z.string()).optional().describe("List of resource-ids of the vpn-sites"),
  })
  .strict();

/** Request body schema per operationId (absent when the operation takes no body). */
const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  P2sVpnGateways_UpdateTags: tagsObject,
  VirtualHubs_UpdateTags: tagsObject,
  VirtualWans_UpdateTags: tagsObject,
  VpnGateways_UpdateTags: tagsObject,
  VpnSites_UpdateTags: tagsObject,
  P2sVpnGateways_CreateOrUpdate: p2sGatewayBody,
  VirtualHubs_CreateOrUpdate: virtualHubBody,
  VirtualWans_CreateOrUpdate: virtualWanBody,
  VpnGateways_CreateOrUpdate: vpnGatewayBody,
  VpnSites_CreateOrUpdate: vpnSiteBody,
  VpnConnections_CreateOrUpdate: vpnConnectionBody,
  P2sVpnServerConfigurations_CreateOrUpdate: p2sServerConfigurationBody,
  P2sVpnGateways_GenerateVpnProfile: p2sProfileParameters,
  VpnSitesConfiguration_Download: vpnSitesConfigurationRequest,
};

/** Human readable summary per operationId. */
const DESCRIPTIONS: Readonly<Record<string, string>> = {
  P2sVpnGateways_List: "Lists all the P2SVpnGateways in a subscription.",
  VirtualHubs_List: "Lists all the VirtualHubs in a subscription.",
  VirtualWans_List: "Lists all the VirtualWANs in a subscription.",
  VpnGateways_List: "Lists all the VpnGateways in a subscription.",
  VpnSites_List: "Lists all the VpnSites in a subscription.",
  P2sVpnGateways_ListByResourceGroup: "Lists all the P2SVpnGateways in a resource group.",
  P2sVpnGateways_Delete: "Deletes a virtual wan p2s vpn gateway.",
  P2sVpnGateways_Get: "Retrieves the details of a virtual wan p2s vpn gateway.",
  P2sVpnGateways_UpdateTags: "Updates virtual wan p2s vpn gateway tags.",
  P2sVpnGateways_CreateOrUpdate: "Creates a p2s vpn gateway if it does not exist else updates the existing gateway.",
  P2sVpnGateways_GenerateVpnProfile: "Generates VPN profile for P2S client of the P2SVpnGateway.",
  P2sVpnGateways_GetP2sVpnConnectionHealth: "Gets the connection health of P2S clients of the virtual wan P2SVpnGateway.",
  VirtualHubs_ListByResourceGroup: "Lists all the VirtualHubs in a resource group.",
  VirtualHubs_Delete: "Deletes a VirtualHub.",
  VirtualHubs_Get: "Retrieves the details of a VirtualHub.",
  VirtualHubs_UpdateTags: "Updates VirtualHub tags.",
  VirtualHubs_CreateOrUpdate: "Creates a VirtualHub resource if it does not exist else updates the existing VirtualHub.",
  HubVirtualNetworkConnections_List: "Retrieves the details of all HubVirtualNetworkConnections.",
  HubVirtualNetworkConnections_Get: "Retrieves the details of a HubVirtualNetworkConnection.",
  VirtualWans_ListByResourceGroup: "Lists all the VirtualWANs in a resource group.",
  VirtualWans_Delete: "Deletes a VirtualWAN.",
  VirtualWans_Get: "Retrieves the details of a VirtualWAN.",
  VirtualWans_UpdateTags: "Updates a VirtualWAN tags.",
  VirtualWans_CreateOrUpdate: "Creates a VirtualWAN resource if it does not exist else updates the existing VirtualWAN.",
  SupportedSecurityProviders: "Gives the supported security providers for the virtual wan.",
  VpnSitesConfiguration_Download: "Gives the sas-url to download the configurations for vpn-sites in a resource group.",
  P2sVpnServerConfigurations_ListByVirtualWan: "Retrieves all P2SVpnServerConfigurations for a particular VirtualWan.",
  P2sVpnServerConfigurations_Delete: "Deletes a P2SVpnServerConfiguration.",
  P2sVpnServerConfigurations_Get: "Retrieves the details of a P2SVpnServerConfiguration.",
  P2sVpnServerConfigurations_CreateOrUpdate: "Creates a P2SVpnServerConfiguration if it does not exist else updates it.",
  VpnGateways_ListByResourceGroup: "Lists all the VpnGateways in a resource group.",
  VpnGateways_Delete: "Deletes a virtual wan vpn gateway.",
  VpnGateways_Get: "Retrieves the details of a virtual wan vpn gateway.",
  VpnGateways_UpdateTags: "Updates virtual wan vpn gateway tags.",
  VpnGateways_CreateOrUpdate: "Creates a vpn gateway if it does not exist else updates the existing gateway.",
  VpnGateways_Reset: "Resets the primary of the vpn gateway in the specified resource group.",
  VpnConnections_ListByVpnGateway: "Retrieves all vpn connections for a particular virtual wan vpn gateway.",
  VpnConnections_Delete: "Deletes a vpn connection.",
  VpnConnections_Get: "Retrieves the details of a vpn connection.",
  VpnConnections_CreateOrUpdate: "Creates a vpn connection to a scalable vpn gateway if it does not exist else updates it.",
  VpnLinkConnections_ListByVpnConnection: "Retrieves all vpn site link connections for a vpn connection.",
  VpnSiteLinkConnections_Get: "Retrieves the details of a vpn site link connection.",
  VpnSites_ListByResourceGroup: "Lists all the vpnSites in a resource group.",
  VpnSites_Delete: "Deletes a VpnSite.",
  VpnSites_Get: "Retrieves the details of a VPN site.",
  VpnSites_UpdateTags: "Updates VpnSite tags.",
  VpnSites_CreateOrUpdate: "Creates a VpnSite resource if it does not exist else updates the existing VpnSite.",
  VpnSiteLinks_ListByVpnSite: "Lists all the vpnSiteLinks in a resource group for a vpn site.",
  VpnSiteLinks_Get: "Retrieves the details of a VPN site link.",
};

/** Placeholder names of a path template, in order. */
export const placeholders = (path: string): string[] => [...path.matchAll(/\{([^}]+)\}/g)].map((m) => String(m[1]));

/** Human readable description for a route row. */
export const describe = (op: string, method: string, path: string): string => DESCRIPTIONS[op] ?? `${method} ${path}`;

/** Build the strict, hardened Zod input schema for a route row. */
export function buildSchema(row: Route): z.ZodTypeAny {
  const [, , path, , hasBody, op] = row;
  const shape: Record<string, z.ZodTypeAny> = { subscriptionId };
  for (const name of placeholders(path).slice(1)) {
    shape[name] = PATH_PARAMS[name] ?? z.string().min(1).max(512);
  }
  if (hasBody) {
    shape.body = BODY_SCHEMAS[op] ?? z.object({}).strict();
  }
  return z
    .object(shape)
    .strict()
    .refine((value: unknown): boolean => jsonPayload.safeParse(value).success, {
      message: "Payload too large, too deep or containing unsafe keys",
    });
}
