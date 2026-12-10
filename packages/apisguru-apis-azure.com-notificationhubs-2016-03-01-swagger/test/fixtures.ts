import type {
  CheckAvailabilityResult,
  NamespaceListResult,
  NamespaceResource,
  NotificationHubListResult,
  NotificationHubResource,
  PnsCredentialsResource,
  ResourceListKeys,
  SharedAccessAuthorizationRuleListResult,
  SharedAccessAuthorizationRuleResource,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const NAMESPACE_NAME = "nh-sdk-test";
export const HUB_NAME = "hub-sdk-test";
export const RULE_NAME = "DefaultFullSharedAccessSignature";
export const LOCATION = "westus";

export const NAMESPACE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.NotificationHubs/namespaces/${NAMESPACE_NAME}`;
export const HUB_PATH = `${NAMESPACE_PATH}/notificationHubs/${HUB_NAME}`;
export const NAMESPACE_RULE_PATH = `${NAMESPACE_PATH}/AuthorizationRules/${RULE_NAME}`;
export const HUB_RULE_PATH = `${HUB_PATH}/AuthorizationRules/${RULE_NAME}`;

export const NAMESPACE: NamespaceResource = {
  id: NAMESPACE_PATH,
  location: LOCATION,
  name: NAMESPACE_NAME,
  type: "Microsoft.NotificationHubs/Namespaces",
  sku: { name: "Standard", tier: "Standard", capacity: 1 },
  tags: { purpose: "test" },
  properties: {
    name: NAMESPACE_NAME,
    region: LOCATION,
    namespaceType: "NotificationHub",
    provisioningState: "Succeeded",
    status: "Active",
    enabled: true,
    critical: false,
    subscriptionId: SUB_ID,
    createdAt: "2024-01-01T00:00:00Z",
    serviceBusEndpoint: `https://${NAMESPACE_NAME}.servicebus.windows.net:443/`,
    scaleUnit: "AUS",
  },
};

export const NAMESPACE_LIST: NamespaceListResult = {
  value: [NAMESPACE],
  nextLink: "https://management.azure.com/next?page=2",
};

export const HUB: NotificationHubResource = {
  id: HUB_PATH,
  location: LOCATION,
  name: HUB_NAME,
  type: "Microsoft.NotificationHubs/Namespaces/NotificationHubs",
  sku: { name: "Standard", tier: "Standard" },
  properties: {
    name: HUB_NAME,
    registrationTtl: "10675199.02:48:05.4775807",
    apnsCredential: { properties: { endpoint: "https://api.push.apple.com", thumbprint: "AA11BB22" } },
    gcmCredential: { properties: { gcmEndpoint: "https://fcm.googleapis.com", googleApiKey: "gcm-key" } },
  },
};

export const HUB_LIST: NotificationHubListResult = { value: [HUB] };

export const RULE: SharedAccessAuthorizationRuleResource = {
  id: NAMESPACE_RULE_PATH,
  location: LOCATION,
  name: RULE_NAME,
  type: "Microsoft.NotificationHubs/Namespaces/AuthorizationRules",
  properties: { rights: ["Listen", "Manage", "Send"] },
};

export const RULE_LIST: SharedAccessAuthorizationRuleListResult = { value: [RULE] };

export const KEYS: ResourceListKeys = {
  keyName: RULE_NAME,
  primaryKey: "primary-key-value",
  secondaryKey: "secondary-key-value",
  primaryConnectionString: `Endpoint=sb://${NAMESPACE_NAME}.servicebus.windows.net/;SharedAccessKeyName=${RULE_NAME};SharedAccessKey=primary-key-value`,
  secondaryConnectionString: `Endpoint=sb://${NAMESPACE_NAME}.servicebus.windows.net/;SharedAccessKeyName=${RULE_NAME};SharedAccessKey=secondary-key-value`,
};

export const PNS_CREDENTIALS: PnsCredentialsResource = {
  id: `${HUB_PATH}/pnsCredentials`,
  location: LOCATION,
  name: HUB_NAME,
  type: "Microsoft.NotificationHubs/Namespaces/NotificationHubs/pnsCredentials",
  properties: {
    apnsCredential: { properties: { endpoint: "https://api.push.apple.com" } },
    wnsCredential: { properties: { packageSid: "ms-app://s-1-15-2", windowsLiveEndpoint: "https://wns.windows.com" } },
  },
};

export const AVAILABILITY: CheckAvailabilityResult = {
  id: "/subscriptions/providers/Microsoft.NotificationHubs/checkNamespaceAvailability",
  location: LOCATION,
  name: NAMESPACE_NAME,
  type: "Microsoft.NotificationHubs/Namespaces",
  isAvailiable: false,
};
