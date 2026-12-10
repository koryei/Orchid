import type { AzureFirewall, AzureFirewallListResult } from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "rg1";
export const FIREWALL_NAME = "azurefirewall";
export const LOCATION = "West US";

export const FIREWALL_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/azureFirewalls/${FIREWALL_NAME}`;

export const FIREWALL: AzureFirewall = {
  id: FIREWALL_PATH,
  location: LOCATION,
  name: FIREWALL_NAME,
  type: "Microsoft.Network/azureFirewalls",
  etag: "w/00000000-0000-0000-0000-000000000000",
  tags: { key1: "value1" },
  properties: {
    provisioningState: "Succeeded",
    ipConfigurations: [
      {
        name: "azureFirewallIpConfiguration",
        properties: {
          privateIPAddress: "10.0.0.0",
          provisioningState: "Succeeded",
          publicIPAddress: {
            id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPAddresses/pipName",
          },
          subnet: {
            id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet2/subnets/AzureFirewallSubnet",
          },
        },
      },
    ],
    applicationRuleCollections: [
      {
        name: "apprulecoll",
        properties: {
          action: { type: "Deny" },
          priority: 110,
          rules: [
            {
              description: "Deny inbound rule",
              name: "rule1",
              protocols: [{ port: 443, protocolType: "Https" }],
              sourceAddresses: ["216.58.216.164", "10.0.0.0/24"],
              targetFqdns: ["www.test.com"],
            },
          ],
        },
      },
    ],
    natRuleCollections: [
      {
        name: "natrulecoll",
        properties: {
          action: { type: "Dnat" },
          priority: 112,
          rules: [
            {
              description: "D-NAT all outbound web traffic for inspection",
              destinationAddresses: ["1.2.3.4"],
              destinationPorts: ["443"],
              name: "DNAT-HTTPS-traffic",
              protocols: ["TCP"],
              sourceAddresses: ["*"],
              translatedAddress: "1.2.3.5",
              translatedPort: "8443",
            },
          ],
        },
      },
    ],
    networkRuleCollections: [
      {
        name: "netrulecoll",
        properties: {
          action: { type: "Deny" },
          priority: 112,
          rules: [
            {
              description: "Block traffic based on source IPs and ports",
              destinationAddresses: ["*"],
              destinationPorts: ["443-444", "8443"],
              name: "L4-traffic",
              protocols: ["TCP"],
              sourceAddresses: ["192.168.1.1-192.168.1.12"],
            },
          ],
        },
      },
    ],
  },
};

export const FIREWALL_LIST: AzureFirewallListResult = { value: [FIREWALL] };
