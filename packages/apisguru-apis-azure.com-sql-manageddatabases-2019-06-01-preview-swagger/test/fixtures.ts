import type { ManagedDatabase, ManagedDatabaseListResult } from "../src/client";

export const SUB_ID = "00000000-1111-2222-3333-444444444444";
export const RG = "testrg";
export const INSTANCE = "testcl";
export const DATABASE = "testdb1";

export const INSTANCE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Sql/managedInstances/${INSTANCE}`;
export const DATABASES_PATH = `${INSTANCE_PATH}/databases`;
export const DATABASE_PATH = `${DATABASES_PATH}/${DATABASE}`;
export const INACCESSIBLE_PATH = `${INSTANCE_PATH}/inaccessibleManagedDatabases`;

export const DATABASE_RESOURCE: ManagedDatabase = {
  id: DATABASE_PATH,
  location: "southeastasia",
  name: DATABASE,
  properties: {
    collation: "SQL_Latin1_General_CP1_CI_AS",
    creationDate: "2017-08-04T15:00:17.73Z",
    defaultSecondaryLocation: "North Europe",
    status: "Online",
  },
  type: "Microsoft.Sql/managedInstances/databases",
};

export const DATABASE_LIST: ManagedDatabaseListResult = {
  value: [
    DATABASE_RESOURCE,
    {
      id: `${DATABASES_PATH}/testdb2`,
      location: "southeastasia",
      name: "testdb2",
      properties: {
        collation: "SQL_Latin1_General_CP1_CI_AS",
        creationDate: "2017-08-04T15:00:17.73Z",
        defaultSecondaryLocation: "North Europe",
        status: "Online",
      },
      type: "Microsoft.Sql/managedInstances/databases",
    },
  ],
  nextLink: "https://management.azure.com/next-page",
};

export const INACCESSIBLE_LIST: ManagedDatabaseListResult = {
  value: [
    {
      id: DATABASE_PATH,
      location: "southeastasia",
      name: DATABASE,
      properties: { status: "Inaccessible" },
      type: "Microsoft.Sql/managedInstances/databases",
    },
  ],
};

export const INSTANCE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  managedInstanceName: INSTANCE,
} as const;

export const DATABASE_PARAMS = {
  ...INSTANCE_PARAMS,
  databaseName: DATABASE,
} as const;

export const UPDATE_BODY = {
  tags: { tagKey1: "TagValue1" },
  properties: { catalogCollation: "DATABASE_DEFAULT" as const },
};

export const CREATE_BODY = {
  location: "southeastasia",
  properties: {
    createMode: "PointInTimeRestore" as const,
    sourceDatabaseId: "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/testrg/providers/Microsoft.Sql/managedInstances/testcl/databases/testdb1",
    restorePointInTime: "2019-06-01T00:00:00Z",
  },
};
