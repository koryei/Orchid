import type { RestorePoint, RestorePointListResult } from "../src/client";

export const SUB_ID = "00000000-1111-2222-3333-444444444444";
export const RESOURCE_GROUP = "sqlcrudtest-6730";
export const SERVER_NAME = "sqlcrudtest-9007";
export const DATABASE_NAME = "3481";

export const RESTORE_POINTS_URL_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}/databases/${DATABASE_NAME}/restorePoints`;

export const DISCRETE_RESTORE_POINT: RestorePoint = {
  id: `${RESTORE_POINTS_URL_PATH}/131448209670000000`,
  location: "West US",
  name: "131448209670000000",
  properties: {
    restorePointCreationDate: "2017-07-18T03:09:27Z",
    restorePointType: "DISCRETE",
  },
  type: "Microsoft.Sql/servers/databases/restorePoints",
};

export const CONTINUOUS_RESTORE_POINT: RestorePoint = {
  id: `${RESTORE_POINTS_URL_PATH}/ContinuousRestorePoint`,
  location: "West US",
  name: "ContinuousRestorePoint",
  properties: {
    earliestRestoreDate: "2017-06-12T00:00:00Z",
    restorePointType: "CONTINUOUS",
  },
  type: "Microsoft.Sql/servers/databases/restorePoints",
};

export const RESTORE_POINT_LIST: RestorePointListResult = {
  value: [DISCRETE_RESTORE_POINT, CONTINUOUS_RESTORE_POINT],
};
