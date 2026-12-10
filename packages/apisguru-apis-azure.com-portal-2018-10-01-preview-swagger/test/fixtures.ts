import type {
  Dashboard,
  DashboardListResult,
  ResourceProviderOperationList,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const DASHBOARD_NAME = "testDashboard";
export const LOCATION = "eastus";
export const API_VERSION = "2018-10-01-preview";

export const DASHBOARD_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Portal/dashboards/${DASHBOARD_NAME}`;

export const DASHBOARD: Dashboard = {
  id: DASHBOARD_PATH,
  location: LOCATION,
  name: DASHBOARD_NAME,
  type: "Microsoft.Portal/dashboards",
  tags: { aKey: "aValue" },
  properties: {
    lenses: {
      aLens: {
        order: 1,
        parts: {
          aPart: { position: { colSpan: 3, rowSpan: 4, x: 1, y: 2 } },
        },
      },
    },
    metadata: { ColSpan: 2, RowSpan: 1, X: 4, Y: 3 },
  },
};

export const DASHBOARD_LIST: DashboardListResult = {
  value: [DASHBOARD],
  nextLink: "https://management.azure.com/subscriptions/next?api-version=2018-10-01-preview",
};

export const OPERATIONS: ResourceProviderOperationList = {
  value: [
    {
      name: "Microsoft.Portal/dashboards/read",
      isDataAction: "false",
      display: {
        provider: "Microsoft Portal",
        resource: "Dashboards",
        operation: "Get Dashboard",
        description: "Reads the dashboards for the subscription.",
      },
    },
  ],
};
