import type { DataStore, PaginatedDataStoreList } from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const WORKSPACE = "testWorkspace";
export const DATASTORE_NAME = "testdatastore";

export const WORKSPACE_TEMPLATE =
  "/datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";
export const DATASTORES_TEMPLATE = `${WORKSPACE_TEMPLATE}/datastores`;
export const DATASTORE_TEMPLATE = `${DATASTORES_TEMPLATE}/{name}`;

export const WORKSPACE_PATH = `/datastore/v1.0/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MachineLearningServices/workspaces/${WORKSPACE}`;
export const DATASTORES_PATH = `${WORKSPACE_PATH}/datastores`;
export const DATASTORE_PATH = `${DATASTORES_PATH}/${DATASTORE_NAME}`;

export const DATASTORE: DataStore = {
  name: DATASTORE_NAME,
  dataStoreType: "AzureBlob",
  hasBeenValidated: true,
  tags: { purpose: "test" },
  azureStorageSection: {
    accountName: "teststorage",
    containerName: "testcontainer",
    endpoint: "https://teststorage.blob.core.windows.net",
    protocol: "https",
    credentialType: "AccountKey",
    areWorkspaceManagedIdentitiesAllowed: false,
  },
};

export const DATASTORE_LIST: PaginatedDataStoreList = {
  value: [DATASTORE],
  continuationToken: "next-token",
  nextLink: "https://azure.local/next",
};

export const DEFAULT_DATASTORE: DataStore = {
  ...DATASTORE,
  name: "default-store",
};

export const ERROR_BODY = {
  error: {
    code: "UserError",
    message: "The datastore could not be found.",
    target: "name",
  },
  location: "westus",
  environment: "test",
  time: "2024-01-01T00:00:00Z",
  correlation: { requestId: "abc" },
};
