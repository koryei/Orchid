import type {
  LocationListResult,
  OperationListResult,
  Subscription,
  SubscriptionListResult,
  TenantListResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const TENANT_ID = "72f988bf-86f1-41af-91ab-2d7cd011db47";
export const API_VERSION = "2018-06-01";

export const SUBSCRIPTION: Subscription = {
  id: `/subscriptions/${SUB_ID}`,
  subscriptionId: SUB_ID,
  tenantId: TENANT_ID,
  displayName: "Orchid Test Subscription",
  state: "Enabled",
  authorizationSource: "RoleBased",
  subscriptionPolicies: {
    locationPlacementId: "Public_2014-09-01",
    quotaId: "PayAsYouGo_2014-09-01",
    spendingLimit: "Off",
  },
};

export const SUBSCRIPTION_LIST: SubscriptionListResult = {
  value: [SUBSCRIPTION],
  nextLink: "https://management.azure.com/subscriptions?api-version=2018-06-01&$skiptoken=page2",
};

export const LOCATION_LIST: LocationListResult = {
  value: [
    {
      id: `/subscriptions/${SUB_ID}/locations/westus`,
      subscriptionId: SUB_ID,
      name: "westus",
      displayName: "West US",
      latitude: "37.7833333333333",
      longitude: "-122.41666666666667",
    },
    {
      id: `/subscriptions/${SUB_ID}/locations/eastus`,
      subscriptionId: SUB_ID,
      name: "eastus",
      displayName: "East US",
      latitude: "37.3719",
      longitude: "-79.8164",
    },
  ],
};

export const OPERATION_LIST: OperationListResult = {
  value: [
    {
      name: "Microsoft.Resources/subscriptions/read",
      display: {
        provider: "Microsoft.Resources",
        resource: "subscriptions",
        operation: "Read",
        description: "Gets the list of subscriptions.",
      },
    },
    {
      name: "Microsoft.Resources/tenants/read",
      display: {
        provider: "Microsoft.Resources",
        resource: "tenants",
        operation: "Read",
        description: "Gets the list of tenants.",
      },
    },
  ],
  nextLink: "https://management.azure.com/providers/Microsoft.Resources/operations?$skiptoken=page2",
};

export const TENANT_LIST: TenantListResult = {
  value: [
    {
      id: `/tenants/${TENANT_ID}`,
      tenantId: TENANT_ID,
      displayName: "Contoso",
      domains: ["contoso.onmicrosoft.com", "contoso.com"],
    },
  ],
  nextLink: "https://management.azure.com/tenants?api-version=2018-06-01&$skiptoken=page2",
};
