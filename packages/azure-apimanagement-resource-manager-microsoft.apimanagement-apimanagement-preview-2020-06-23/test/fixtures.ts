import type { CacheCollection, CacheContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";
export const CACHE_ID = "westindia";

export const CACHES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/caches`;
export const CACHE_PATH = `${CACHES_PATH}/${CACHE_ID}`;

export const CACHE: CacheContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/caches/${CACHE_ID}`,
  name: CACHE_ID,
  type: "Microsoft.ApiManagement/service/caches",
  properties: {
    connectionString: "redis-connection-string",
    description: "Redis cache instances in West India",
    resourceId: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Cache/Redis/contoso5`,
  },
};

export const CACHE_PAGE: CacheCollection = {
  value: [CACHE],
};

export const NEXT_PAGE: CacheCollection = {
  nextLink: "https://management.azure.com/next-page",
  value: [{ name: "default", properties: { connectionString: "default-cache" } }],
};

export const CREATE_BODY = {
  properties: {
    connectionString: "redis-connection-string",
    description: "West India cache",
    resourceId: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Cache/Redis/contoso5",
  },
};
