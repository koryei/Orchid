import type {
  ApiCollection,
  GroupContract,
  PolicyCollection,
  ProductCollection,
  ProductContract,
  SubscriptionCollection,
  TagCollection,
  TagContract,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";
export const PRODUCT_ID = "testproduct";
export const API_ID = "echo-api";
export const GROUP_ID = "templateGroup";
export const TAG_ID = "tagId1";

export const SERVICE_PREFIX = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const PRODUCTS_PATH = `${SERVICE_PREFIX}/products`;
export const PRODUCT_PATH = `${PRODUCTS_PATH}/${PRODUCT_ID}`;

export const SCOPE = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const PRODUCT_SCOPE = { ...SCOPE, productId: PRODUCT_ID } as const;

export const PRODUCT: ProductContract = {
  id: `${PRODUCT_PATH}`,
  name: PRODUCT_ID,
  properties: {
    approvalRequired: false,
    description: "Test product",
    displayName: "Test Product",
    state: "published",
    subscriptionRequired: true,
  },
  type: "Microsoft.ApiManagement/service/products",
};

export const PRODUCT_PAGE: ProductCollection = {
  nextLink: "",
  value: [PRODUCT],
};

export const API_PAGE: ApiCollection = {
  value: [
    {
      id: "/apis/echo-api",
      name: API_ID,
      properties: { displayName: "Echo API", path: "echo", protocols: ["https"] },
    },
  ],
};

export const GROUP: GroupContract = {
  id: "/groups/templateGroup",
  name: GROUP_ID,
  properties: { builtIn: false, displayName: "Template Group", type: "custom" },
};

export const POLICY_PAGE: PolicyCollection = {
  value: [
    {
      id: `${PRODUCT_PATH}/policies/policy`,
      name: "policy",
      properties: { format: "xml", value: "<policies><inbound><base /></inbound></policies>" },
    },
  ],
};

export const SUBSCRIPTION_PAGE: SubscriptionCollection = {
  value: [
    {
      id: "/subscriptions/sub",
      name: "sub-1",
      properties: { scope: PRODUCT_PATH, state: "active" },
    },
  ],
};

export const TAG: TagContract = {
  id: "/tags/tagId1",
  name: TAG_ID,
  properties: { displayName: "tag1" },
};

export const TAG_PAGE: TagCollection = { value: [TAG] };
