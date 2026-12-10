import type {
  ApiCollection,
  GroupCollection,
  PolicyCollection,
  ProductCollection,
  ProductContract,
  SubscriptionCollection,
} from "../src/client";

export const PRODUCT_ID = "starter";
export const API_ID = "echo-api";
export const GROUP_ID = "developers";
export const POLICY_ID = "policy";

export const PRODUCTS_TEMPLATE = "/products";
export const PRODUCT_TEMPLATE = `${PRODUCTS_TEMPLATE}/{productId}`;
export const PRODUCT_APIS_TEMPLATE = `${PRODUCT_TEMPLATE}/apis`;
export const PRODUCT_API_TEMPLATE = `${PRODUCT_APIS_TEMPLATE}/{apiId}`;
export const PRODUCT_GROUPS_TEMPLATE = `${PRODUCT_TEMPLATE}/groups`;
export const PRODUCT_GROUP_TEMPLATE = `${PRODUCT_GROUPS_TEMPLATE}/{groupId}`;
export const PRODUCT_POLICIES_TEMPLATE = `${PRODUCT_TEMPLATE}/policies`;
export const PRODUCT_POLICY_TEMPLATE = `${PRODUCT_POLICIES_TEMPLATE}/{policyId}`;
export const PRODUCT_SUBSCRIPTIONS_TEMPLATE = `${PRODUCT_TEMPLATE}/subscriptions`;

export const PRODUCT_PATH = `/products/${PRODUCT_ID}`;
export const PRODUCT_API_PATH = `${PRODUCT_PATH}/apis/${API_ID}`;
export const PRODUCT_GROUP_PATH = `${PRODUCT_PATH}/groups/${GROUP_ID}`;
export const PRODUCT_POLICY_PATH = `${PRODUCT_PATH}/policies/${POLICY_ID}`;

export const PRODUCT_CONTRACT: ProductContract = {
  id: `/products/${PRODUCT_ID}`,
  name: "Starter",
  description: "Starter product",
  state: "published",
  subscriptionRequired: true,
  approvalRequired: false,
  subscriptionsLimit: 5,
  terms: "Terms of use",
};

export const PRODUCT_COLLECTION: ProductCollection = {
  count: 1,
  nextLink: "https://azure.local/products?$skip=1",
  value: [PRODUCT_CONTRACT],
};

export const API_COLLECTION: ApiCollection = {
  count: 1,
  value: [
    {
      id: `/apis/${API_ID}`,
      name: "Echo API",
      path: "echo",
      protocols: ["https"],
      serviceUrl: "https://echo.example.test",
      apiRevision: "1",
      isCurrent: true,
      isOnline: true,
      type: "http",
    },
  ],
};

export const GROUP_COLLECTION: GroupCollection = {
  count: 1,
  value: [
    {
      id: `/groups/${GROUP_ID}`,
      name: "Developers",
      description: "Developer group",
      type: "custom",
      builtIn: false,
    },
  ],
};

export const POLICY_CONTRACT = {
  id: `/products/${PRODUCT_ID}/policies/${POLICY_ID}`,
  policyContent: "<policies><inbound><base /></inbound></policies>",
};

export const POLICY_COLLECTION: PolicyCollection = {
  count: 1,
  value: [POLICY_CONTRACT],
};

export const SUBSCRIPTION_COLLECTION: SubscriptionCollection = {
  count: 1,
  value: [
    {
      id: "/subscriptions/abc",
      name: "starter-sub",
      userId: "/users/1",
      productId: `/products/${PRODUCT_ID}`,
      state: "active",
      primaryKey: "primary",
      secondaryKey: "secondary",
      createdDate: "2018-01-12T13:43:01.113Z",
    },
  ],
};
