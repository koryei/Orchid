import type { NatGateway, NatGatewayListResult } from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const NAT_GATEWAY_NAME = "test-natGateway";
export const LOCATION = "westus";

export const NAT_GATEWAY_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/natGateways/${NAT_GATEWAY_NAME}`;

export const NAT_GATEWAY: NatGateway = {
  id: NAT_GATEWAY_PATH,
  location: LOCATION,
  name: NAT_GATEWAY_NAME,
  type: "Microsoft.Network/natGateways",
  etag: "W/\"etag-1\"",
  sku: { name: "Standard" },
  tags: { tag1: "value1" },
  zones: ["1"],
  properties: {
    idleTimeoutInMinutes: 5,
    provisioningState: "Succeeded",
    resourceGuid: "8f2c1b7e-0d9a-4f8c-9c1c-112233445566",
    publicIpAddresses: [{ id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPAddresses/PublicIpAddress1" }],
    publicIpPrefixes: [{ id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPPrefixes/PublicIpPrefix1" }],
    subnets: [{ id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet/subnets/subnet1" }],
  },
};

export const NAT_GATEWAY_LIST: NatGatewayListResult = {
  value: [NAT_GATEWAY, { ...NAT_GATEWAY, name: `${NAT_GATEWAY_NAME}2` }],
};
