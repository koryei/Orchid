import type {
  CheckNameAvailabilityResult,
  ConsumerGroupListResult,
  ConsumerGroupResource,
  EventHubListResult,
  EventHubResource,
  NamespaceListResult,
  NamespaceResource,
  OperationListResult,
  SharedAccessAuthorizationRuleListResult,
  SharedAccessAuthorizationRuleResource,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const NAMESPACE = "azsdktestns";
export const EVENT_HUB = "azsdktesthub";
export const RULE = "RootManageSharedAccessKey";
export const CONSUMER_GROUP = "cg1";
export const LOCATION = "westus";

const ARM = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.EventHub/namespaces/${NAMESPACE}`;
export const NAMESPACE_PATH = ARM;
export const NAMESPACE_RULE_PATH = `${ARM}/AuthorizationRules/${RULE}`;
export const EVENT_HUB_PATH = `${ARM}/eventhubs/${EVENT_HUB}`;
export const EVENT_HUB_RULE_PATH = `${EVENT_HUB_PATH}/authorizationRules/${RULE}`;
export const CONSUMER_GROUP_PATH = `${EVENT_HUB_PATH}/consumergroups/${CONSUMER_GROUP}`;

export const NAMESPACE_RESOURCE: NamespaceResource = {
  id: NAMESPACE_PATH,
  name: NAMESPACE,
  type: "Microsoft.EventHub/namespaces",
  location: LOCATION,
  tags: { purpose: "test" },
  sku: { name: "Standard", tier: "Standard", capacity: 1 },
  properties: {
    status: "Active",
    enabled: true,
    provisioningState: "Succeeded",
    serviceBusEndpoint: `https://${NAMESPACE}.servicebus.windows.net:443/`,
    metricId: `${NAMESPACE}:Namespace`,
  },
};

export const NAMESPACE_LIST: NamespaceListResult = { value: [NAMESPACE_RESOURCE] };

export const NAME_CHECK: CheckNameAvailabilityResult = {
  nameAvailable: false,
  reason: "NameInUse",
  message: "The namespace name is already taken.",
};

export const OPERATIONS: OperationListResult = {
  value: [{ name: "Microsoft.EventHub/namespaces/read", display: { provider: "Microsoft.EventHub", resource: "namespaces", operation: "read" } }],
};

export const RULE_RESOURCE: SharedAccessAuthorizationRuleResource = {
  id: NAMESPACE_RULE_PATH,
  name: RULE,
  type: "Microsoft.EventHub/namespaces/AuthorizationRules",
  location: LOCATION,
  properties: { rights: ["Manage", "Send", "Listen"] },
};

export const RULE_LIST: SharedAccessAuthorizationRuleListResult = { value: [RULE_RESOURCE] };

export const EVENT_HUB_RESOURCE: EventHubResource = {
  id: EVENT_HUB_PATH,
  name: EVENT_HUB,
  type: "Microsoft.EventHub/namespaces/eventhubs",
  location: LOCATION,
  properties: {
    partitionCount: 4,
    messageRetentionInDays: 7,
    partitionIds: ["0", "1", "2", "3"],
    status: "Active",
  },
};

export const EVENT_HUB_LIST: EventHubListResult = { value: [EVENT_HUB_RESOURCE] };

export const CONSUMER_GROUP_RESOURCE: ConsumerGroupResource = {
  id: CONSUMER_GROUP_PATH,
  name: CONSUMER_GROUP,
  type: "Microsoft.EventHub/namespaces/eventhubs/consumergroups",
  location: LOCATION,
  properties: { userMetadata: "metadata", eventHubPath: EVENT_HUB_PATH },
};

export const CONSUMER_GROUP_LIST: ConsumerGroupListResult = { value: [CONSUMER_GROUP_RESOURCE] };
