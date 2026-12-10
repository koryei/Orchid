import type {
  RedisAccessKeys,
  RedisFirewallRule,
  RedisForceRebootResponse,
  RedisLinkedServerWithProperties,
  RedisListResult,
  RedisPatchSchedule,
  RedisResource,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "rg1";
export const CACHE_NAME = "cache1";
export const RULE_NAME = "rule1";
export const LINKED_NAME = "cache2";

export const CACHE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Cache/Redis/${CACHE_NAME}`;

export const CACHE: RedisResource = {
  id: CACHE_PATH,
  location: "West US",
  name: CACHE_NAME,
  type: "Microsoft.Cache/Redis",
  tags: { purpose: "test" },
  properties: {
    enableNonSslPort: true,
    hostName: "cache1.redis.cache.windows.net",
    port: 6379,
    sslPort: 6380,
    provisioningState: "Succeeded",
    redisVersion: "3.2",
    sku: { capacity: 1, family: "C", name: "Standard" },
    redisConfiguration: { "maxmemory-policy": "allkeys-lru" },
  },
};

export const CACHE_LIST: RedisListResult = { value: [CACHE] };

export const ACCESS_KEYS: RedisAccessKeys = { primaryKey: "primary-1", secondaryKey: "secondary-1" };

export const FIREWALL_RULE: RedisFirewallRule = {
  id: `${CACHE_PATH}/firewallRules/${RULE_NAME}`,
  name: `${CACHE_NAME}/${RULE_NAME}`,
  type: "Microsoft.Cache/Redis/firewallRules",
  properties: { startIP: "192.168.1.1", endIP: "192.168.1.4" },
};

export const FIREWALL_RULE_LIST = { value: [FIREWALL_RULE] };

export const PATCH_SCHEDULE: RedisPatchSchedule = {
  id: `${CACHE_PATH}/patchSchedules/default`,
  name: "default",
  type: "Microsoft.Cache/Redis/patchSchedules",
  properties: {
    scheduleEntries: [
      { dayOfWeek: "Monday", maintenanceWindow: "PT5H", startHourUtc: 12 },
      { dayOfWeek: "Tuesday", startHourUtc: 12 },
    ],
  },
};

export const PATCH_SCHEDULE_LIST = { value: [PATCH_SCHEDULE] };

export const LINKED_SERVER: RedisLinkedServerWithProperties = {
  id: `${CACHE_PATH}/linkedServers/${LINKED_NAME}`,
  name: LINKED_NAME,
  type: "Microsoft.Cache/Redis/linkedServers",
  properties: {
    linkedRedisCacheId: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Cache/Redis/${LINKED_NAME}`,
    linkedRedisCacheLocation: "West US",
    provisioningState: "Succeeded",
    serverRole: "Secondary",
  },
};

export const LINKED_SERVER_LIST = { value: [LINKED_SERVER] };

export const FORCE_REBOOT: RedisForceRebootResponse = { message: "reboot operation enqueued" };

export const OPERATIONS = {
  value: [
    {
      name: "Microsoft.Cache/redis/read",
      display: {
        provider: "Microsoft Cache",
        resource: "Redis",
        operation: "read",
        description: "Read a Redis cache",
      },
    },
  ],
};

export const UPGRADE_NOTIFICATIONS = {
  value: [{ name: "notification1", timestamp: "2017-02-16T23:20:50.52Z", upsellNotification: {} }],
};
