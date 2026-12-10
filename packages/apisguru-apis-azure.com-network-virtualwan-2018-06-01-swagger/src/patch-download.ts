/**
 * The `vpnConfiguration` download operation of the VirtualWAN API.
 *
 * `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/vpnConfiguration`
 * returns a sas-url from which the configurations of the vpn-sites in a
 * resource group can be downloaded.
 */
import {
  VPN_SITES_CONFIGURATION_PATH,
  virtualWanConfigurationParams,
  type VirtualWanPathParams,
} from "./routes";

/** Static description of the download operation. */
export const VPN_CONFIGURATION_OPERATION = {
  method: "POST",
  path: VPN_SITES_CONFIGURATION_PATH,
  operationId: "VpnSitesConfiguration_Download",
} as const;

/** Path parameters for the download route (`{virtualWANName}` casing). */
export function vpnConfigurationParams(params: VirtualWanPathParams): Record<string, string> {
  return virtualWanConfigurationParams(params);
}

/** Minimal shape of a vpn-site reference accepted by the download body. */
export interface VpnSiteReference {
  readonly id?: string;
}

/** Request body of the download operation. */
export interface VpnConfigurationBody {
  readonly outputBlobSasUrl?: string;
  readonly vpnSites?: readonly VpnSiteReference[];
}

/** Normalises a download body, dropping undefined fields. */
export function vpnConfigurationBody(input: VpnConfigurationBody): VpnConfigurationBody {
  const body: { outputBlobSasUrl?: string; vpnSites?: VpnSiteReference[] } = {};
  if (input.outputBlobSasUrl !== undefined) {
    body.outputBlobSasUrl = input.outputBlobSasUrl;
  }
  if (input.vpnSites !== undefined) {
    body.vpnSites = input.vpnSites.map((site) => ({ id: site.id }));
  }
  return body;
}
