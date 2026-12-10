import type {
  NetworkSecurityGroup,
  NetworkSecurityGroupListResult,
  SecurityRule,
  SecurityRuleListResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "test-rg";
export const NSG_NAME = "test-nsg";
export const RULE_NAME = "allow-https";

export const NSG_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkSecurityGroups/${NSG_NAME}`;
export const RULES_PATH = `${NSG_PATH}/securityRules`;
export const RULE_PATH = `${RULES_PATH}/${RULE_NAME}`;

export const RULE: SecurityRule = {
  id: RULE_PATH,
  name: RULE_NAME,
  etag: "W/\"rule-etag\"",
  properties: {
    protocol: "Tcp",
    sourcePortRange: "*",
    destinationPortRange: "443",
    sourceAddressPrefix: "*",
    destinationAddressPrefix: "*",
    access: "Allow",
    direction: "Inbound",
    priority: 100,
    description: "Allow HTTPS inbound",
    provisioningState: "Succeeded",
  },
};

export const NSG: NetworkSecurityGroup = {
  id: NSG_PATH,
  name: NSG_NAME,
  type: "Microsoft.Network/networkSecurityGroups",
  location: "westus",
  etag: "W/\"nsg-etag\"",
  tags: { env: "test" },
  properties: {
    resourceGuid: "8d1f2c3b-4a5e-6f70-8192-a3b4c5d6e7f8",
    provisioningState: "Succeeded",
    securityRules: [RULE],
    defaultSecurityRules: [],
    networkInterfaces: [{ id: "/subscriptions/x/networkInterfaces/nic-1" }],
    subnets: [{ id: "/subscriptions/x/subnets/subnet-1" }],
  },
};

export const NSG_LIST: NetworkSecurityGroupListResult = {
  value: [NSG],
  nextLink: "https://management.azure.com/next-page",
};

export const RULE_LIST: SecurityRuleListResult = {
  value: [RULE],
};
