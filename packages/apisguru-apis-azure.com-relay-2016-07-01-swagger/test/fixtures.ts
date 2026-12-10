import type {
  AuthorizationRule,
  AuthorizationRuleKeys,
  AuthorizationRuleListResult,
  CheckNameAvailabilityResult,
  HybridConnection,
  HybridConnectionListResult,
  OperationListResult,
  RelayNamespace,
  RelayNamespaceListResult,
  WcfRelay,
  WcfRelaysListResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const NAMESPACE = "sdk-RelayNamespace-01";
export const RULE = "sdk-RelayAuthRules-01";
export const HYBRID = "sdk-Relay-Hybrid-01";
export const RELAY = "sdk-Relay-Wcf-01";

export const NS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Relay/namespaces/${NAMESPACE}`;
export const HC_PATH = `${NS_PATH}/HybridConnections/${HYBRID}`;
export const WR_PATH = `${NS_PATH}/WcfRelays/${RELAY}`;

export const NAMESPACE_RESOURCE: RelayNamespace = {
  id: NS_PATH,
  location: "West US",
  name: NAMESPACE,
  type: "Microsoft.Relay/Namespaces",
  sku: { name: "Standard", tier: "Standard" },
  tags: { tag1: "value1" },
  properties: {
    createdAt: "2017-01-23T20:34:49.4131724Z",
    metricId: `${SUB_ID}:${NAMESPACE}`,
    provisioningState: "Succeeded",
    serviceBusEndpoint: `https://${NAMESPACE}.servicebus.windows.net:443/`,
    updatedAt: "2017-01-23T20:34:59.4131724Z",
  },
};

export const NAMESPACE_LIST: RelayNamespaceListResult = { value: [NAMESPACE_RESOURCE] };

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.Relay/namespaces/write",
      display: { provider: "Microsoft Azure Relay", resource: "Namespace", operation: "Create Or Update Namespace " },
    },
  ],
  nextLink: "https://management.azure.com/providers/Microsoft.Relay/operations?$skipToken=1",
};

export const NAME_CHECK: CheckNameAvailabilityResult = {
  nameAvailable: true,
  reason: "None",
  message: "",
};

export const AUTH_RULE: AuthorizationRule = {
  id: `${NS_PATH}/AuthorizationRules/${RULE}`,
  name: RULE,
  type: "Microsoft.Relay/Namespaces/AuthorizationRules",
  properties: { rights: ["Listen", "Send"] },
};

export const AUTH_RULE_LIST: AuthorizationRuleListResult = { value: [AUTH_RULE] };

export const KEYS: AuthorizationRuleKeys = {
  keyName: RULE,
  primaryKey: "primary-key-value",
  secondaryKey: "secondary-key-value",
  primaryConnectionString: "Endpoint=sb://example/;SharedAccessKeyName=rule;SharedAccessKey=primary",
  secondaryConnectionString: "Endpoint=sb://example/;SharedAccessKeyName=rule;SharedAccessKey=secondary",
};

export const HYBRID_RESOURCE: HybridConnection = {
  id: HC_PATH,
  name: HYBRID,
  type: "Microsoft.Relay/Namespaces/HybridConnections",
  properties: {
    createdAt: "2017-01-23T20:34:49.4131724Z",
    listenerCount: 1,
    requiresClientAuthorization: true,
    updatedAt: "2017-01-23T20:34:49.4131724Z",
    userMetadata: "team contact data",
  },
};

export const HYBRID_LIST: HybridConnectionListResult = { value: [HYBRID_RESOURCE] };

export const WCF_RESOURCE: WcfRelay = {
  id: WR_PATH,
  name: RELAY,
  type: "Microsoft.Relay/Namespaces/WcfRelays",
  properties: {
    createdAt: "2017-01-24T00:46:27.0049983Z",
    isDynamic: false,
    listenerCount: 0,
    relayType: "NetTcp",
    requiresClientAuthorization: true,
    requiresTransportSecurity: true,
    updatedAt: "2017-01-24T00:46:27.0049983Z",
  },
};

export const WCF_LIST: WcfRelaysListResult = { value: [WCF_RESOURCE] };
