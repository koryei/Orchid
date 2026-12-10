import type {
  NetworkSecurityGroup,
  NetworkSecurityGroupListResult,
  SecurityRule,
  SecurityRuleListResult,
} from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const NSG_NAME = "testnsg";
export const RULE_NAME = "rule1";
export const DEFAULT_RULE_NAME = "AllowVnetInBound";

export const NSG_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkSecurityGroups/${NSG_NAME}`;
export const RULE_PATH = `${NSG_PATH}/securityRules/${RULE_NAME}`;

export const SECURITY_RULE: SecurityRule = {
  id: RULE_PATH,
  name: RULE_NAME,
  properties: {
    access: "Allow",
    destinationAddressPrefix: "*",
    destinationPortRange: "80",
    direction: "Inbound",
    priority: 130,
    protocol: "*",
    provisioningState: "Succeeded",
    sourceAddressPrefix: "*",
    sourcePortRange: "*",
  },
};

export const DEFAULT_RULE: SecurityRule = {
  id: `${NSG_PATH}/defaultSecurityRules/${DEFAULT_RULE_NAME}`,
  name: DEFAULT_RULE_NAME,
  properties: {
    access: "Allow",
    description: "Allow inbound traffic from all VMs in VNET",
    destinationAddressPrefix: "VirtualNetwork",
    destinationPortRange: "*",
    direction: "Inbound",
    priority: 65000,
    protocol: "*",
    provisioningState: "Succeeded",
    sourceAddressPrefix: "VirtualNetwork",
    sourcePortRange: "*",
  },
};

export const NSG: NetworkSecurityGroup = {
  id: NSG_PATH,
  location: "westus",
  name: NSG_NAME,
  type: "Microsoft.Network/networkSecurityGroups",
  tags: { env: "test" },
  properties: {
    provisioningState: "Succeeded",
    defaultSecurityRules: [DEFAULT_RULE],
    securityRules: [SECURITY_RULE],
  },
};

export const NSG_LIST: NetworkSecurityGroupListResult = {
  value: [NSG],
  nextLink: "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/networkSecurityGroups?page=2",
};

export const RULE_LIST: SecurityRuleListResult = {
  value: [SECURITY_RULE],
};
