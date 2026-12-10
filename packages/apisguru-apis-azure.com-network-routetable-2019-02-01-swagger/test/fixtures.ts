import type { Route, RouteListResult, RouteTable, RouteTableListResult } from "../src/client";

export const SUB_ID = "subid";
export const RG = "rg1";
export const TABLE_NAME = "testrt";
export const ROUTE_NAME = "route1";

export const SUB_TABLES_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/routeTables`;
export const RG_TABLES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network/routeTables`;
export const TABLE_PATH = `${RG_TABLES_PATH}/${TABLE_NAME}`;
export const ROUTES_PATH = `${TABLE_PATH}/routes`;
export const ROUTE_PATH = `${ROUTES_PATH}/${ROUTE_NAME}`;

export const ROUTE: Route = {
  id: ROUTE_PATH,
  name: ROUTE_NAME,
  properties: {
    addressPrefix: "10.0.3.0/24",
    nextHopType: "VirtualNetworkGateway",
    provisioningState: "Succeeded",
  },
};

export const ROUTE_TABLE: RouteTable = {
  id: TABLE_PATH,
  location: "westus",
  name: TABLE_NAME,
  properties: {
    disableBgpRoutePropagation: false,
    provisioningState: "Succeeded",
    routes: [ROUTE],
  },
  type: "Microsoft.Network/routeTables",
};

export const TABLES: RouteTableListResult = { value: [ROUTE_TABLE] };

export const ROUTES: RouteListResult = { value: [ROUTE] };

export const TAGS_BODY = { tags: { tag1: "value1", tag2: "value2" } };

export const TABLE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  routeTableName: TABLE_NAME,
} as const;

export const ROUTE_PARAMS = {
  ...TABLE_PARAMS,
  routeName: ROUTE_NAME,
} as const;
