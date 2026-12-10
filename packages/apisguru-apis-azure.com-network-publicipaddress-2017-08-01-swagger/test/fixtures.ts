import type { PublicIPAddress, PublicIPAddressListResult } from "../src/client";

export const SUB_ID = "subid";
export const RG = "rg1";
export const IP_NAME = "test-ip";

export const SUB_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/publicIPAddresses`;
export const RG_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/publicIPAddresses`;
export const IP_PATH = `${RG_PATH}/${IP_NAME}`;

export const PUBLIC_IP: PublicIPAddress = {
  etag: "W/\"etag-1\"",
  id: IP_PATH,
  location: "westus",
  name: IP_NAME,
  properties: {
    idleTimeoutInMinutes: 4,
    ipConfiguration: {
      id: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/networkInterfaces/testDNS649/ipConfigurations/ipconfig1`,
    },
    provisioningState: "Succeeded",
    publicIPAddressVersion: "IPv4",
    publicIPAllocationMethod: "Dynamic",
  },
  sku: { name: "Basic" },
  type: "Microsoft.Network/publicIPAddresses",
};

export const PUBLIC_IP_LIST: PublicIPAddressListResult = {
  nextLink: `https://management.azure.com${SUB_PATH}?api-version=2017-08-01&$skiptoken=abc`,
  value: [PUBLIC_IP],
};

export const IP_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  publicIpAddressName: IP_NAME,
} as const;

export const CREATE_BODY: PublicIPAddress = {
  location: "eastus",
  properties: {
    dnsSettings: { domainNameLabel: "dnslbl" },
    idleTimeoutInMinutes: 10,
    publicIPAddressVersion: "IPv4",
    publicIPAllocationMethod: "Static",
  },
  sku: { name: "Standard" },
  zones: ["1"],
};
