import type { CacheCollection, CacheContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const CACHE_ID = "redis-cache";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const CACHES_TEMPLATE = `${SERVICE_TEMPLATE}/caches`;
export const CACHE_BY_ID_TEMPLATE = `${CACHES_TEMPLATE}/{cacheId}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const CACHES_PATH = `${SERVICE_PATH}/caches`;
export const CACHE_PATH = `${CACHES_PATH}/${CACHE_ID}`;

export const CACHE: CacheContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/caches/${CACHE_ID}`,
  name: CACHE_ID,
  type: "Microsoft.ApiManagement/service/caches",
  properties: {
    connectionString: "redis://orchid-cache.redis.cache.windows.net:6380",
    description: "External Redis cache",
    useFromLocation: "West US",
  },
};

export const CACHE_COLLECTION: CacheCollection = {
  count: 1,
  value: [CACHE],
};
