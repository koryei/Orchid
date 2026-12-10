import type { RestorePoint, RestorePointListResult } from "../src/client";

export const SUB_ID = "00000000-1111-2222-3333-444444444444";
export const RESOURCE_GROUP = "sqlcrudtest-6730";
export const SERVER_NAME = "sqlcrudtest-9007";
export const DATABASE_NAME = "3481";
export const RESTORE_POINT_NAME = "131546477590000000";

export const DATABASE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}/databases/${DATABASE_NAME}/restorePoints`;
export const RESTORE_POINT_PATH = `${DATABASE_PATH}/${RESTORE_POINT_NAME}`;

export const CONTINUOUS_POINT: RestorePoint = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}/databases/${DATABASE_NAME}/restorepoints/ContinuousRestorePoint`,
  location: "West US",
  name: "ContinuousRestorePoint",
  type: "Microsoft.Sql/servers/databases/restorePoints",
  properties: {
    earliestRestoreDate: "2017-06-12T00:00:00Z",
    restorePointType: "CONTINUOUS",
  },
};

export const DISCRETE_POINT: RestorePoint = {
  id: RESTORE_POINT_PATH,
  location: "japaneast",
  name: RESTORE_POINT_NAME,
  type: "Microsoft.Sql/servers/databases/restorePoints",
  properties: {
    restorePointCreationDate: "2017-03-10T08:00:00.000Z",
    restorePointLabel: "mylabel",
    restorePointType: "DISCRETE",
  },
};

export const RESTORE_POINT_LIST: RestorePointListResult = {
  value: [CONTINUOUS_POINT, DISCRETE_POINT],
  nextLink: "https://management.azure.com/next-page",
};
