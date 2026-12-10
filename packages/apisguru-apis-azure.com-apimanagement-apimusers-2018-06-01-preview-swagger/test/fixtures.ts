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
export const USER_ID = "5931a75ae4bbd512288c680b";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const USERS_TEMPLATE = `${SERVICE_TEMPLATE}/users`;
export const USER_TEMPLATE = `${USERS_TEMPLATE}/{userId}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const USER_PATH = `${SERVICE_PATH}/users/${USER_ID}`;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const USER_PARAMS = { ...SERVICE_PARAMS, userId: USER_ID } as const;

export const USER_CONTRACT: UserContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/users/${USER_ID}`,
  name: USER_ID,
  type: "Microsoft.ApiManagement/service/users",
  properties: {
    email: "foobar@outlook.com",
    firstName: "foo",
    lastName: "bar",
    identities: [{ id: "foobar@outlook.com", provider: "Basic" }],
    registrationDate: "2018-01-07T21:21:29.16Z",
    state: "active",
  },
};

export const USER_COLLECTION: UserCollection = {
  nextLink: "",
  value: [USER_CONTRACT],
};

export const GROUP_COLLECTION: GroupCollection = {
  nextLink: "",
  value: [
    {
      id: `/users/${USER_ID}/groups/5600b57e7e8880006a020002`,
      name: "5600b57e7e8880006a020002",
      type: "Microsoft.ApiManagement/service/users/groups",
      properties: {
        builtIn: true,
        description: "Developers is a built-in group.",
        displayName: "Developers",
        type: "system",
      },
    },
  ],
};

export const IDENTITY_COLLECTION: UserIdentityCollection = {
  count: 1,
  nextLink: "",
  value: [{ id: "086cf9********55ab", provider: "Microsoft" }],
};

export const SUBSCRIPTION_COLLECTION: SubscriptionCollection = {
  nextLink: "",
  value: [
    {
      id: `/users/${USER_ID}/subscriptions/57681850a40f7eb6c49f6ae3`,
      name: "57681850a40f7eb6c49f6ae3",
      type: "Microsoft.ApiManagement/service/users/subscriptions",
      properties: {
        createdDate: "2016-06-20T16:22:39.547Z",
        displayName: "57681850a40f7eb6c49f6ae5",
        ownerId: `/users/${USER_ID}`,
        primaryKey: "57681850a40f7eb6c49f6ae4",
        scope: "/products/5768181ea40f7eb6c49f6ac7",
        secondaryKey: "bbd884a96b3c41b49f34422dac74b345",
        startDate: "2016-06-20T00:00:00Z",
        state: "active",
      },
    },
  ],
};

export const TOKEN_RESULT: UserTokenResult = {
  value: "57f2af53bb17172280f44057&201705131039&***************************/tJVExvjA==",
};

export const SSO_RESULT = {
  value: "https://apimService1.portal.azure-api.net/signin-sso?token=57127d485157a511ace86ae7",
};

export const TOKEN_BODY = {
  expiry: "2024-12-31T23:59:59Z",
  keyType: "primary",
} as const;

export const CREATE_BODY = {
  properties: {
    email: "foobar@outlook.com",
    firstName: "foo",
    lastName: "bar",
    password: "secret-password",
  },
} as const;
