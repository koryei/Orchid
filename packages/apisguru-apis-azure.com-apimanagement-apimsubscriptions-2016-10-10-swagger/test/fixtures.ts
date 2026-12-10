import type {
  SubscriptionCollection,
  SubscriptionContract,
  SubscriptionCreateParameters,
  SubscriptionUpdateParameters,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const SID = "orchid-sub";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const SUBSCRIPTIONS_TEMPLATE = `${SERVICE_TEMPLATE}/subscriptions`;
export const SUBSCRIPTION_TEMPLATE = `${SUBSCRIPTIONS_TEMPLATE}/{sid}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const SUBSCRIPTIONS_PATH = `${SERVICE_PATH}/subscriptions`;
export const SUBSCRIPTION_PATH = `${SUBSCRIPTIONS_PATH}/${SID}`;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const SUBSCRIPTION_PARAMS = { ...SERVICE_PARAMS, sid: SID } as const;

export const SUBSCRIPTION_CONTRACT: SubscriptionContract = {
  id: `/subscriptions/${SID}`,
  name: "Orchid subscription",
  userId: "/users/orchid-user",
  productId: "/products/starter",
  primaryKey: "primary-key-value",
  secondaryKey: "secondary-key-value",
  state: "Active",
  stateComment: "approved",
  createdDate: "2024-01-01T00:00:00Z",
  startDate: "2024-01-01T00:00:00Z",
  expirationDate: "2025-01-01T00:00:00Z",
  endDate: "2025-01-01T00:00:00Z",
  notificationDate: "2024-12-01T00:00:00Z",
};

export const SUBSCRIPTION_COLLECTION: SubscriptionCollection = {
  count: 1,
  nextLink: "https://management.azure.com/next",
  value: [SUBSCRIPTION_CONTRACT],
};

export const CREATE_PARAMETERS: SubscriptionCreateParameters = {
  name: "Orchid subscription",
  productId: "/products/starter",
  userId: "/users/orchid-user",
  primaryKey: "primary-key-value",
  secondaryKey: "secondary-key-value",
  state: "Active",
};

export const UPDATE_PARAMETERS: SubscriptionUpdateParameters = {
  name: "Orchid subscription renamed",
  state: "Suspended",
  stateComment: "suspended by admin",
  expirationDate: "2025-06-01T00:00:00Z",
};
