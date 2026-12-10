import type { Route, RouteListResult, RouteTable, RouteTableListResult } from "../src/client";

export const SUB_ID = "subid";
export const RG = "rg1";
export const ROUTE_TABLE_NAME = "testrt";
export const ROUTE_NAME = "route1";
export const API_VERSION = "2019-08-01";

export const SUB_ROUTE_TABLES_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables";
export const RG_ROUTE_TABLES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";

export const SUB_ROUTE_TABLES_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/routeTables`;
export const RG_ROUTE_TABLES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/routeTables`;
export const ROUTE_TABLE_PATH = `${RG_ROUTE_TABLES_PATH}/${ROUTE_TABLE_NAME}`;
export const ROUTES_PATH = `${ROUTE_TABLE_PATH}/routes`;
export const ROUTE_PATH = `${ROUTES_PATH}/${ROUTE_NAME}`;

export const ROUTE_TABLE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  routeTableName: ROUTE_TABLE_NAME,
} as const;

export const ROUTE_PARAMS = {
  ...ROUTE_TABLE_PARAMS,
  routeName: ROUTE_NAME,
} as const;

export const ROUTE: Route = {
  id: ROUTE_PATH,
  name: ROUTE_NAME,
  etag: 'W/"etag-route"',
  properties: {
    addressPrefix: "10.0.3.0/24",
    nextHopType: "VirtualNetworkGateway",
    provisioningState: "Succeeded",
  },
};

export const ROUTE_TABLE: RouteTable = {
  id: ROUTE_TABLE_PATH,
  location: "westus",
  name: ROUTE_TABLE_NAME,
  etag: 'W/"etag-table"',
  tags: { tag1: "value1" },
  properties: {
    disableBgpRoutePropagation: false,
    provisioningState: "Succeeded",
    routes: [ROUTE],
    subnets: [],
  },
  type: "Microsoft.Network/routeTables",
};

export const ROUTE_TABLES: RouteTableListResult = { value: [ROUTE_TABLE] };

export const ROUTES: RouteListResult = { value: [ROUTE] };

export const TAGS_BODY = { tags: { tag1: "value1", tag2: "value2" } } as const;

export const ROUTE_TABLE_BODY = {
  location: "westus",
  tags: { env: "test" },
  properties: { disableBgpRoutePropagation: true, routes: [] },
} as const;

export const ROUTE_BODY = {
  properties: { addressPrefix: "10.0.2.0/24", nextHopType: "Internet" as const },
} as const;
