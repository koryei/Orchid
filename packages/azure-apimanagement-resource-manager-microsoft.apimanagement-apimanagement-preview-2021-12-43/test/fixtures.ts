import type {
  ApiCollection,
  GroupCollection,
  PolicyCollection,
  PolicyContract,
  ProductCollection,
  ProductContract,
  SubscriptionCollection,
  TagCollection,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const PRODUCT_ID = "starter";
export const API_ID = "echo-api";
export const GROUP_ID = "developers";
export const TAG_ID = "gold";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const PRODUCTS_TEMPLATE = `${SERVICE_TEMPLATE}/products`;
export const PRODUCT_TEMPLATE = `${PRODUCTS_TEMPLATE}/{productId}`;
export const PRODUCT_APIS_TEMPLATE = `${PRODUCT_TEMPLATE}/apis`;
export const PRODUCT_API_TEMPLATE = `${PRODUCT_APIS_TEMPLATE}/{apiId}`;
export const PRODUCT_GROUPS_TEMPLATE = `${PRODUCT_TEMPLATE}/groups`;
export const PRODUCT_GROUP_TEMPLATE = `${PRODUCT_GROUPS_TEMPLATE}/{groupId}`;
export const PRODUCT_SUBSCRIPTIONS_TEMPLATE = `${PRODUCT_TEMPLATE}/subscriptions`;
export const PRODUCT_POLICIES_TEMPLATE = `${PRODUCT_TEMPLATE}/policies`;
export const PRODUCT_POLICY_TEMPLATE = `${PRODUCT_POLICIES_TEMPLATE}/{policyId}`;
export const PRODUCT_TAGS_TEMPLATE = `${PRODUCT_TEMPLATE}/tags`;
export const PRODUCT_TAG_TEMPLATE = `${PRODUCT_TAGS_TEMPLATE}/{tagId}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const PRODUCT_PATH = `${SERVICE_PATH}/products/${PRODUCT_ID}`;

export const PRODUCT: ProductContract = {
  id: PRODUCT_PATH,
  name: PRODUCT_ID,
  properties: {
    displayName: "Starter",
    description: "Starter product",
    subscriptionRequired: true,
    approvalRequired: false,
    subscriptionsLimit: 10,
    state: "published",
  },
};

export const PRODUCTS: ProductCollection = {
  value: [PRODUCT],
  count: 1,
  nextLink: "https://management.azure.com/next-page",
};

export const APIS: ApiCollection = {
  value: [{ id: `${PRODUCT_PATH}/apis/${API_ID}`, name: API_ID, properties: { displayName: "Echo", path: "echo" } }],
  count: 1,
};

export const GROUPS: GroupCollection = {
  value: [{ id: `${PRODUCT_PATH}/groups/${GROUP_ID}`, name: GROUP_ID, properties: { displayName: "Developers" } }],
  count: 1,
};

export const SUBSCRIPTIONS: SubscriptionCollection = {
  value: [
    {
      id: `${PRODUCT_PATH}/subscriptions/sub-1`,
      name: "sub-1",
      properties: { state: "active", productId: PRODUCT_ID },
    },
  ],
  count: 1,
};

export const POLICIES: PolicyCollection = {
  value: [{ id: `${PRODUCT_PATH}/policies/policy`, name: "policy", properties: { format: "xml" } }],
  count: 1,
};

export const POLICY: PolicyContract = {
  id: `${PRODUCT_PATH}/policies/policy`,
  name: "policy",
  properties: { format: "rawxml", value: "<policies><inbound /></policies>" },
};

export const TAGS: TagCollection = {
  value: [{ id: `${PRODUCT_PATH}/tags/${TAG_ID}`, name: TAG_ID, properties: { displayName: "Gold" } }],
  count: 1,
};

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const PRODUCT_PARAMS = { ...SERVICE_PARAMS, productId: PRODUCT_ID } as const;

export const SERVICE_HEADERS = { "Content-Type": "application/json" } as const;
