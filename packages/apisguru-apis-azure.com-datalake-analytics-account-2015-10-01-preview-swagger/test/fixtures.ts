import type {
  BlobContainer,
  DataLakeAnalyticsAccount,
  DataLakeAnalyticsAccountListDataLakeStoreResult,
  DataLakeAnalyticsAccountListResult,
  DataLakeAnalyticsAccountListStorageAccountsResult,
  DataLakeStoreAccountInfo,
  ListBlobContainersResult,
  ListSasTokensResult,
  StorageAccountInfo,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const ACCOUNT_NAME = "azsdktest";
export const STORE_NAME = "azsdkteststore";
export const STORAGE_NAME = "azsdkteststorage";
export const CONTAINER_NAME = "testcontainer";

export const ACCOUNT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DataLakeAnalytics/accounts/${ACCOUNT_NAME}`;
export const STORE_PATH = `${ACCOUNT_PATH}/DataLakeStoreAccounts/${STORE_NAME}`;
export const STORAGE_PATH = `${ACCOUNT_PATH}/StorageAccounts/${STORAGE_NAME}`;
export const CONTAINER_PATH = `${STORAGE_PATH}/Containers/${CONTAINER_NAME}`;

export const STORE_ACCOUNT: DataLakeStoreAccountInfo = {
  name: STORE_NAME,
  properties: { suffix: "azuredatalakestore.net" },
};

export const STORAGE_ACCOUNT: StorageAccountInfo = {
  name: STORAGE_NAME,
  properties: { accessKey: "storage-key", suffix: "core.windows.net" },
};

export const ACCOUNT: DataLakeAnalyticsAccount = {
  id: ACCOUNT_PATH,
  location: "westus",
  name: ACCOUNT_NAME,
  type: "Microsoft.DataLakeAnalytics/accounts",
  tags: { purpose: "test" },
  properties: {
    creationTime: "2024-01-01T00:00:00Z",
    lastModifiedTime: "2024-01-02T00:00:00Z",
    endpoint: "westus.azuredatalakeanalytics.net",
    defaultDataLakeStoreAccount: STORE_NAME,
    maxDegreeOfParallelism: 30,
    maxJobCount: 3,
    provisioningState: "Succeeded",
    state: "active",
    dataLakeStoreAccounts: [STORE_ACCOUNT],
    storageAccounts: [STORAGE_ACCOUNT],
  },
};

export const ACCOUNT_LIST: DataLakeAnalyticsAccountListResult = {
  value: [ACCOUNT],
  nextLink: "https://management.azure.com/next-page",
};

export const STORE_LIST: DataLakeAnalyticsAccountListDataLakeStoreResult = {
  count: 1,
  value: [STORE_ACCOUNT],
};

export const STORAGE_LIST: DataLakeAnalyticsAccountListStorageAccountsResult = {
  count: 1,
  value: [STORAGE_ACCOUNT],
};

export const BLOB_CONTAINER: BlobContainer = {
  id: CONTAINER_PATH,
  name: CONTAINER_NAME,
  type: "Microsoft.DataLakeAnalytics/accounts/storageAccounts/Containers",
  properties: { lastModifiedTime: "2024-01-03T00:00:00Z" },
};

export const CONTAINER_LIST: ListBlobContainersResult = {
  value: [BLOB_CONTAINER],
  nextLink: "https://management.azure.com/next-container-page",
};

export const SAS_TOKENS: ListSasTokensResult = {
  value: [{ accessToken: "se=2024-01-01&sig=abc" }],
  nextLink: "https://management.azure.com/next-sas-page",
};
