import type {
  ApplicationGateway,
  ApplicationGatewayAvailableSslOptions,
  ApplicationGatewayAvailableSslPredefinedPolicies,
  ApplicationGatewayAvailableWafRuleSetsResult,
  ApplicationGatewayBackendHealth,
  ApplicationGatewayListResult,
  ApplicationGatewaySslPredefinedPolicy,
} from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const GATEWAY_NAME = "appgw";
export const API_VERSION = "2018-12-01";

export const GATEWAY_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/applicationGateways/${GATEWAY_NAME}`;
export const RESOURCE_GROUP_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/applicationGateways`;
export const SUBSCRIPTION_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/applicationGateways`;

export const GATEWAY: ApplicationGateway = {
  id: GATEWAY_PATH,
  location: "southcentralus",
  name: GATEWAY_NAME,
  type: "Microsoft.Network/applicationGateways",
  tags: { purpose: "test" },
  properties: {
    operationalState: "Running",
    provisioningState: "Succeeded",
    sku: { name: "Standard_Medium", tier: "Standard", capacity: 3 },
  },
};

export const GATEWAY_LIST: ApplicationGatewayListResult = {
  value: [GATEWAY],
  nextLink: "https://management.azure.com/next",
};

export const REQUEST_HEADERS: readonly string[] = ["Accept-Charset"];
export const RESPONSE_HEADERS: readonly string[] = ["Access-Control-Allow-Origin"];
export const SERVER_VARIABLES: readonly string[] = ["request_query"];

export const SSL_OPTIONS: ApplicationGatewayAvailableSslOptions = {
  id: "/subscriptions/subid/resourceGroups//providers/Microsoft.Network/ApplicationGatewayAvailableSslOptions/default",
  name: "default",
  type: "Microsoft.Network/ApplicationGatewayAvailableSslOptions",
  properties: {
    availableCipherSuites: ["TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384"],
    availableProtocols: ["TLSv1_2"],
    defaultPolicy: "AppGwSslPolicy20150501",
    predefinedPolicies: [{ id: `${SUBSCRIPTION_PATH}/ssl/default/ApplicationGatewaySslPredefinedPolicy/x` }],
  },
};

export const PREDEFINED_POLICY: ApplicationGatewaySslPredefinedPolicy = {
  id: "/subscriptions/subid/resourceGroups//providers/Microsoft.Network/ApplicationGatewayAvailableSslOptions/default/ApplicationGatewaySslPredefinedPolicy/AppGwSslPolicy20150501",
  name: "AppGwSslPolicy20150501",
  properties: {
    cipherSuites: ["TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384"],
    minProtocolVersion: "TLSv1_0",
  },
};

export const PREDEFINED_POLICIES: ApplicationGatewayAvailableSslPredefinedPolicies = {
  value: [PREDEFINED_POLICY],
  nextLink: "https://management.azure.com/next",
};

export const WAF_RULE_SETS: ApplicationGatewayAvailableWafRuleSetsResult = {
  value: [
    {
      name: "OWASP_3.0",
      properties: { ruleSetType: "OWASP", ruleSetVersion: "3.0", ruleGroups: [] },
    },
  ],
};

export const BACKEND_HEALTH: ApplicationGatewayBackendHealth = {
  backendAddressPools: [
    {
      backendAddressPool: { id: `${GATEWAY_PATH}/backendaddressPools/MFPool` },
      backendHttpSettingsCollection: [
        {
          backendHttpSettings: { id: `${GATEWAY_PATH}/backendHttpSettingsCollection/MFPoolSettings` },
          servers: [
            { address: "10.220.1.4", health: "Up" },
            { address: "10.220.1.5", health: "Up" },
          ],
        },
      ],
    },
  ],
};
