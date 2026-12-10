import type {
  GroupCollection,
  SubscriptionCollection,
  UserCollection,
  UserContract,
  UserIdentityCollection,
  UserTokenResult,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const UID = "57f2af53bb17172280f44057";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const USERS_TEMPLATE = `${SERVICE_TEMPLATE}/users`;
export const USER_TEMPLATE = `${USERS_TEMPLATE}/{uid}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const USER_PATH = `${SERVICE_PATH}/users/${UID}`;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const USER_PARAMS = { ...SERVICE_PARAMS, uid: UID } as const;

export const USER_CONTRACT: UserContract = {
  id: `/users/${UID}`,
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.test",
  note: "Owner of the echo API",
  state: "Active",
  registrationDate: "2017-05-13T10:39:00Z",
  identities: [{ id: "ada@example.test", provider: "Basic" }],
};

export const USER_COLLECTION: UserCollection = {
  count: 1,
  nextLink: "https://management.azure.com/next",
  value: [USER_CONTRACT],
};

export const USER_IDENTITY_COLLECTION: UserIdentityCollection = {
  value: [{ id: "ada@example.test", provider: "Basic" }],
};

export const GROUP_COLLECTION: GroupCollection = {
  count: 1,
  value: [
    {
      id: "/groups/developers",
      name: "Developers",
      description: "Developer group",
      builtIn: true,
      type: "System",
    },
  ],
};

export const SUBSCRIPTION_COLLECTION: SubscriptionCollection = {
  count: 1,
  value: [
    {
      id: "/subscriptions/sub-1",
      name: "Starter",
      state: "Active",
      productId: "/products/starter",
      userId: `/users/${UID}`,
      primaryKey: "primary-key",
      secondaryKey: "secondary-key",
      createdDate: "2017-05-13T10:39:00Z",
    },
  ],
};

export const SSO_URL_RESULT = { value: "https://portal.example.test/signin?token=abc" };

export const TOKEN_RESULT: UserTokenResult = { value: "57f2af53bb17172280f44057&201705131039&token==" };

export const TOKEN_PARAMS = { keyType: "primary", expiry: "2017-06-12T10:39:00Z" } as const;
