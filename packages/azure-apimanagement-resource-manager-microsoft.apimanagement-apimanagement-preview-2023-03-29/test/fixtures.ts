import type { CacheCollection, CacheContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";

export const SERVICE_BASE = `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1`;

export const TEMPLATES = {
  caches:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches",
  cache:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches/{cacheId}",
} as const;

export const CACHE_PATH = `${SERVICE_BASE}/caches/azureRedisCache1`;

export const SERVICE = { subscriptionId: SUB_ID, resourceGroupName: "rg1", serviceName: "apimService1" } as const;

export const CACHE_PARAMS = { ...SERVICE, cacheId: "azureRedisCache1" } as const;

export const CACHE: CacheContract = {
  id: CACHE_PATH,
  name: "azureRedisCache1",
  type: "Microsoft.ApiManagement/service/caches",
  properties: {
    connectionString: "contoso5.redis.cache.windows.net:6380,password=secret,ssl=True,abortConnect=False",
    description: "Redis cache instances in West US",
    useFromLocation: "default",
    resourceId: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Cache/Redis/contoso5",
  },
};

export const CACHE_COLLECTION: CacheCollection = {
  nextLink: "",
  value: [CACHE],
};

export const CACHE_UPDATE = {
  properties: {
    description: "Updated Redis cache",
    useFromLocation: "default",
  },
} as const;

export const ETAG = '"AAAAAAAAClo="';
