import type {
  OperationListResult,
  SqlServer,
  SqlServerListResult,
  SqlServerRegistration,
  SqlServerRegistrationListResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const REGISTRATION_NAME = "testsqlregistration";
export const SQL_SERVER_NAME = "testsqlserver";
export const LOCATION = "northeurope";

export const REGISTRATION_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.AzureData/sqlServerRegistrations/${REGISTRATION_NAME}`;
export const SQL_SERVER_PATH = `${REGISTRATION_PATH}/sqlServers/${SQL_SERVER_NAME}`;

export const REGISTRATION: SqlServerRegistration = {
  id: REGISTRATION_PATH,
  location: LOCATION,
  name: REGISTRATION_NAME,
  type: "Microsoft.AzureData/SqlServerRegistrations",
  tags: { mytag: "myval" },
  properties: {
    propertyBag: "{}",
    resourceGroup: RESOURCE_GROUP,
    subscriptionId: SUB_ID,
  },
};

export const REGISTRATION_LIST: SqlServerRegistrationListResult = {
  value: [REGISTRATION],
};

export const SQL_SERVER: SqlServer = {
  id: SQL_SERVER_PATH,
  name: SQL_SERVER_NAME,
  type: "Microsoft.AzureData/SqlServerRegistrations/SqlServers",
  properties: {
    cores: 8,
    edition: "Latin",
    propertyBag: "",
    registrationID: REGISTRATION_PATH,
    version: "2008",
  },
};

export const SQL_SERVER_LIST: SqlServerListResult = {
  value: [SQL_SERVER],
};

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.AzureData/sqlServerRegistrations/read",
      origin: "user",
      display: {
        provider: "Microsoft.AzureData",
        resource: "SQL Server Registration",
        operation: "Get SQL Server Registration details",
        description: "Retrieves details of SQL Server Registration",
      },
    },
  ],
};
