const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const BACKENDS_TEMPLATE = `${SERVICE_PATH}/backends`;
export const BACKEND_TEMPLATE = `${BACKENDS_TEMPLATE}/{backendId}`;
export const RECONNECT_TEMPLATE = `${BACKEND_TEMPLATE}/reconnect`;

export const SUBSCRIPTION_ID = "0000-0000-0000-0000";
export const RESOURCE_GROUP = "rg-apim";
export const SERVICE_NAME = "apim-service";
export const BACKEND_ID = "proxybackend";

function fill(template: string): string {
  return template
    .replace("{subscriptionId}", SUBSCRIPTION_ID)
    .replace("{resourceGroupName}", RESOURCE_GROUP)
    .replace("{serviceName}", SERVICE_NAME)
    .replace("{backendId}", BACKEND_ID);
}

export const BACKENDS_PATH = fill(BACKENDS_TEMPLATE);
export const BACKEND_PATH = fill(BACKEND_TEMPLATE);
export const RECONNECT_PATH = fill(RECONNECT_TEMPLATE);

export const BASE_PARAMS = {
  subscriptionId: SUBSCRIPTION_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const BACKEND_PARAMS = { ...BASE_PARAMS, backendId: BACKEND_ID } as const;

export const BACKEND = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/backends/${BACKEND_ID}`,
  name: BACKEND_ID,
  type: "Microsoft.ApiManagement/service/backends",
  properties: {
    description: "description5308",
    url: "https://backendname2644/",
    protocol: "http",
    title: "proxybackend",
  },
} as const;

export const BACKEND_PAGE = {
  value: [BACKEND],
  nextLink: undefined,
} as const;

export const NEXT_PAGE = {
  value: [],
  nextLink: "https://management.azure.com/next-page",
} as const;
