import type {
  NamespaceListResult,
  NamespaceResource,
  OperationListResult,
  QueueListResult,
  QueueResource,
  ResourceListKeys,
  SharedAccessAuthorizationRuleResource,
  SubscriptionResource,
  TopicResource,
} from "../src/client";

export const SUB_ID = "e2f361f0-3b27-4503-a9cc-21cfba380093";
export const RESOURCE_GROUP = "Default-ServiceBus-WestUS";
export const NAMESPACE_NAME = "sdk-Namespace7626";
export const QUEUE = "sdk-Queues8544";
export const TOPIC = "sdk-Topics1377";
export const SUBSCRIPTION = "sdk-Subscriptions3374";
export const RULE = "sdk-Authrules7319";
export const LOCATION = "West US";

const NS_BASE = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ServiceBus/namespaces/${NAMESPACE_NAME}`;

export const NAMESPACE_PATH = NS_BASE;
export const QUEUE_PATH = `${NS_BASE}/queues/${QUEUE}`;
export const TOPIC_PATH = `${NS_BASE}/topics/${TOPIC}`;
export const SUBSCRIPTION_PATH = `${TOPIC_PATH}/subscriptions/${SUBSCRIPTION}`;
export const QUEUE_RULE_PATH = `${QUEUE_PATH}/authorizationRules/${RULE}`;
export const TOPIC_RULE_PATH = `${TOPIC_PATH}/authorizationRules/${RULE}`;

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.ServiceBus/namespaces/write",
      display: { provider: "Microsoft Azure ServiceBus", resource: "Namespace", operation: "Create Or Update Namespace" },
    },
  ],
};

export const NAMESPACE: NamespaceResource = {
  id: NS_BASE,
  location: LOCATION,
  name: NAMESPACE_NAME,
  type: "Microsoft.ServiceBus/namespaces",
  sku: { capacity: 1, name: "Standard", tier: "Standard" },
  tags: { purpose: "test" },
  properties: {
    provisioningState: "Succeeded",
    createdAt: "2017-02-15T19:09:40.8Z",
    updatedAt: "2017-02-15T19:10:05.193Z",
    serviceBusEndpoint: `https://${NAMESPACE_NAME}.servicebus.windows.net:443/`,
    status: "Active",
    enabled: true,
  },
};

export const NAMESPACE_LIST: NamespaceListResult = { value: [NAMESPACE] };

export const QUEUE_RESOURCE: QueueResource = {
  id: QUEUE_PATH,
  location: LOCATION,
  name: QUEUE,
  type: "Microsoft.ServiceBus/Queues",
  properties: {
    status: "Active",
    maxDeliveryCount: 10,
    maxSizeInMegabytes: 1024,
    messageCount: 0,
    requiresSession: false,
    lockDuration: "00:01:00",
    autoDeleteOnIdle: "10675199.02:48:05.4775807",
    enableBatchedOperations: true,
  },
};

export const QUEUE_LIST: QueueListResult = { value: [QUEUE_RESOURCE] };

export const TOPIC_RESOURCE: TopicResource = {
  id: TOPIC_PATH,
  location: LOCATION,
  name: TOPIC,
  type: "Microsoft.ServiceBus/Topic",
  properties: { status: "Active", subscriptionCount: 0, maxSizeInMegabytes: 1024 },
};

export const SUBSCRIPTION_RESOURCE: SubscriptionResource = {
  id: SUBSCRIPTION_PATH,
  location: LOCATION,
  name: SUBSCRIPTION,
  type: "Microsoft.ServiceBus/TopicSubscriptions",
  properties: {
    status: "Active",
    maxDeliveryCount: 10,
    lockDuration: "00:01:00",
    requiresSession: false,
    deadLetteringOnFilterEvaluationExceptions: true,
  },
};

export const RULE_RESOURCE: SharedAccessAuthorizationRuleResource = {
  id: QUEUE_RULE_PATH,
  name: RULE,
  type: "Microsoft.ServiceBus/AuthorizationRules",
  properties: { rights: ["Listen", "Send"] },
};

export const KEYS: ResourceListKeys = {
  keyName: RULE,
  primaryKey: "primary-key-placeholder",
  secondaryKey: "secondary-key-placeholder",
  primaryConnectionString: `Endpoint=sb://${NAMESPACE_NAME}.servicebus.windows.net/;SharedAccessKeyName=${RULE}`,
  secondaryConnectionString: `Endpoint=sb://${NAMESPACE_NAME}.servicebus.windows.net/;SharedAccessKeyName=${RULE}`,
};
