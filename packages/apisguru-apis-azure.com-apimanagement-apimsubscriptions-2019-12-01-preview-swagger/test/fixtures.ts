/** Shared constants and canned OpenAPI example payloads for the test suite. */
export const SUB_ID = "subid";
export const RG = "rg1";
export const SERVICE = "apimService1";
export const SID = "testsub";

/** OpenAPI path template for the Subscription collection. */
export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";

/** OpenAPI path template for a single Subscription entity. */
export const SUBSCRIPTION_TEMPLATE = `${SERVICE_TEMPLATE}/{sid}`;

/** OpenAPI path template for the listSecrets action. */
export const LIST_SECRETS_TEMPLATE = `${SUBSCRIPTION_TEMPLATE}/listSecrets`;

/** OpenAPI path template for the regeneratePrimaryKey action. */
export const REGENERATE_PRIMARY_TEMPLATE = `${SUBSCRIPTION_TEMPLATE}/regeneratePrimaryKey`;

/** OpenAPI path template for the regenerateSecondaryKey action. */
export const REGENERATE_SECONDARY_TEMPLATE = `${SUBSCRIPTION_TEMPLATE}/regenerateSecondaryKey`;

/** Concrete Subscription collection path for the fixture identifiers. */
export const SERVICE_PATH =
  `/subscriptions/${SUB_ID}/resourceGroups/${RG}` +
  `/providers/Microsoft.ApiManagement/service/${SERVICE}/subscriptions`;

/** Concrete single Subscription path for the fixture identifiers. */
export const SUBSCRIPTION_PATH = `${SERVICE_PATH}/${SID}`;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  serviceName: SERVICE,
} as const;

export const SUBSCRIPTION_PARAMS = { ...SERVICE_PARAMS, sid: SID } as const;

/** `ApiManagementGetSubscription` example value. */
export const CONTRACT = {
  id: SUBSCRIPTION_PATH,
  name: SID,
  type: "Microsoft.ApiManagement/service/subscriptions",
  properties: {
    createdDate: "2017-06-02T17:59:06.223Z",
    displayName: "Unlimited",
    ownerId: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/users/1`,
    scope: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/products/product1`,
    state: "submitted",
  },
} as const;

/** `ApiManagementListSubscriptions` example value. */
export const LIST = {
  nextLink: "",
  value: [
    CONTRACT,
    {
      id: `${SUBSCRIPTION_PATH}-2`,
      name: "second",
      type: "Microsoft.ApiManagement/service/subscriptions",
      properties: {
        createdDate: "2016-03-17T17:45:33.837Z",
        displayName: "Starter",
        scope: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/products/product2`,
        state: "active",
      },
    },
  ],
} as const;

/** `ApiManagementListSecretsSubscription` example value. */
export const SECRETS = {
  primaryKey: "6de0a3b2da204e459148d2f6785873f0",
  secondaryKey: "c6de00b451f64ea780db1eb8dcf30b62",
} as const;

/** Create-or-update request body derived from the OpenAPI contract schema. */
export const CREATE_BODY = {
  properties: {
    displayName: "testsub",
    scope: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/products/product1`,
    state: "submitted",
  },
} as const;

/** Update request body derived from the OpenAPI contract schema. */
export const UPDATE_BODY = {
  properties: {
    displayName: "testsub renamed",
    stateComment: "administrator changed the state",
  },
} as const;
