import type {
  ApiCollection,
  ApiContract,
  GroupCollection,
  GroupContract,
  PolicyCollection,
  PolicyContract,
  ProductCollection,
  ProductContract,
  SubscriptionCollection,
  TagCollection,
  TagContract,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const PRODUCT_ID = "starter";
export const API_ID = "echo-api";
export const GROUP_ID = "developers";
export const TAG_ID = "tag-1";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const PRODUCTS_TEMPLATE = `${SERVICE_TEMPLATE}/products`;
export const PRODUCT_TEMPLATE = `${PRODUCTS_TEMPLATE}/{productId}`;
export const APIS_TEMPLATE = `${PRODUCT_TEMPLATE}/apis`;
export const API_TEMPLATE = `${APIS_TEMPLATE}/{apiId}`;
export const GROUPS_TEMPLATE = `${PRODUCT_TEMPLATE}/groups`;
export const GROUP_TEMPLATE = `${GROUPS_TEMPLATE}/{groupId}`;
export const SUBSCRIPTIONS_TEMPLATE = `${PRODUCT_TEMPLATE}/subscriptions`;
export const POLICIES_TEMPLATE = `${PRODUCT_TEMPLATE}/policies`;
export const POLICY_TEMPLATE = `${POLICIES_TEMPLATE}/{policyId}`;
export const TAGS_TEMPLATE = `${PRODUCT_TEMPLATE}/tags`;
export const TAG_TEMPLATE = `${TAGS_TEMPLATE}/{tagId}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const PRODUCTS_PATH = `${SERVICE_PATH}/products`;
export const PRODUCT_PATH = `${PRODUCTS_PATH}/${PRODUCT_ID}`;
export const API_PATH = `${PRODUCT_PATH}/apis/${API_ID}`;
export const GROUP_PATH = `${PRODUCT_PATH}/groups/${GROUP_ID}`;
export const POLICY_PATH = `${PRODUCT_PATH}/policies/policy`;
export const SUBSCRIPTIONS_PATH = `${PRODUCT_PATH}/subscriptions`;
export const TAG_PATH = `${PRODUCT_PATH}/tags/${TAG_ID}`;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const PRODUCT_PARAMS = { ...SERVICE_PARAMS, productId: PRODUCT_ID } as const;
export const API_PARAMS = { ...PRODUCT_PARAMS, apiId: API_ID } as const;
export const GROUP_PARAMS = { ...PRODUCT_PARAMS, groupId: GROUP_ID } as const;
export const POLICY_PARAMS = { ...PRODUCT_PARAMS, policyId: "policy" } as const;
export const TAG_PARAMS = { ...PRODUCT_PARAMS, tagId: TAG_ID } as const;

export const PRODUCT_CONTRACT: ProductContract = {
  id: `/products/${PRODUCT_ID}`,
  name: PRODUCT_ID,
  type: "Microsoft.ApiManagement/service/products",
  properties: {
    displayName: "Starter",
    description: "Starter product",
    state: "published",
    subscriptionRequired: true,
    approvalRequired: false,
    subscriptionsLimit: 5,
    terms: "",
  },
};

export const PRODUCT_COLLECTION: ProductCollection = {
  nextLink: "",
  value: [PRODUCT_CONTRACT],
};

export const API_CONTRACT: ApiContract = {
  id: `/apis/${API_ID}`,
  name: API_ID,
  type: "Microsoft.ApiManagement/service/products/apis",
  properties: {
    displayName: "Echo API",
    path: "echo",
    serviceUrl: "https://echo.example.test",
    protocols: ["https"],
    apiRevision: "1",
    isCurrent: true,
  },
};

export const API_COLLECTION: ApiCollection = { nextLink: "", value: [API_CONTRACT] };

export const GROUP_CONTRACT: GroupContract = {
  id: `/groups/${GROUP_ID}`,
  name: GROUP_ID,
  properties: { displayName: "Developers", builtIn: true, type: "system" },
};

export const GROUP_COLLECTION: GroupCollection = { nextLink: "", value: [GROUP_CONTRACT] };

export const POLICY_XML =
  "<policies><inbound><base /></inbound><backend><base /></backend><outbound><base /></outbound></policies>";

export const POLICY_CONTRACT: PolicyContract = {
  id: `/policies/policy`,
  name: "policy",
  properties: { format: "xml", value: POLICY_XML },
};

export const POLICY_COLLECTION: PolicyCollection = { nextLink: "", value: [POLICY_CONTRACT] };

export const SUBSCRIPTION_COLLECTION: SubscriptionCollection = {
  nextLink: "",
  value: [
    {
      id: "/subscriptions/sub-id",
      name: "sub-id",
      properties: {
        scope: `/products/${PRODUCT_ID}`,
        state: "active",
        primaryKey: "primary",
        secondaryKey: "secondary",
        displayName: "Starter subscription",
      },
    },
  ],
};

export const TAG_CONTRACT: TagContract = {
  id: `/tags/${TAG_ID}`,
  name: TAG_ID,
  properties: { displayName: "tag1" },
};

export const TAG_COLLECTION: TagCollection = { nextLink: "", value: [TAG_CONTRACT] };
