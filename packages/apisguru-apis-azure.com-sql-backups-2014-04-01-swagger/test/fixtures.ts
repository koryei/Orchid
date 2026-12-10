import type {
  RecoverableDatabase,
  RecoverableDatabaseListResult,
  RestorableDroppedDatabase,
  RestorableDroppedDatabaseListResult,
} from "../src/client";

export const SUB_ID = "00000000-1111-2222-3333-444444444444";
export const RESOURCE_GROUP = "sqlbackuptest-1234";
export const SERVER_NAME = "sqlbackuptest-1840";
export const DATABASE_NAME = "recoverabledatabasetest-9187";
export const DROPPED_DATABASE_ID = "restorabledroppeddatabasetest-7654,131403269876900000";

export const SERVER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}`;

export const RECOVERABLE_DATABASE: RecoverableDatabase = {
  id: `${SERVER_PATH}/recoverableDatabases/${DATABASE_NAME}`,
  name: DATABASE_NAME,
  type: "Microsoft.Sql/servers/recoverableDatabases",
  properties: {
    edition: "Basic",
    lastAvailableBackupDate: "2017-05-26T01:06:29.78Z",
    serviceLevelObjective: "Basic",
    elasticPoolName: "pool-1",
  },
};

export const RECOVERABLE_DATABASE_LIST: RecoverableDatabaseListResult = {
  value: [RECOVERABLE_DATABASE],
};

export const RESTORABLE_DROPPED_DATABASE: RestorableDroppedDatabase = {
  id: `${SERVER_PATH}/restorableDroppedDatabases/${DROPPED_DATABASE_ID}`,
  name: DROPPED_DATABASE_ID,
  type: "Microsoft.Sql/servers/restorableDroppedDatabases",
  location: "Japan East",
  properties: {
    creationDate: "2017-02-10T00:56:19.2Z",
    databaseName: "restorabledroppeddatabasetest-7654",
    deletionDate: "2017-05-27T02:49:47.69Z",
    earliestRestoreDate: "2017-05-20T02:49:47.69Z",
    edition: "Basic",
    maxSizeBytes: "2147483648",
    serviceLevelObjective: "Basic",
  },
};

export const RESTORABLE_DROPPED_DATABASE_LIST: RestorableDroppedDatabaseListResult = {
  value: [RESTORABLE_DROPPED_DATABASE],
};
