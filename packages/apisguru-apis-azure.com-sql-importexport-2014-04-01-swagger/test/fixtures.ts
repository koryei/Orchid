import type {
  ExportRequest,
  ImportExportResponse,
  ImportExtensionRequest,
  ImportRequest,
} from "../src/client";

export const SUB_ID = "00000000-1111-2222-3333-444444444444";
export const RESOURCE_GROUP = "sqlcrudtest-4799";
export const SERVER_NAME = "sqlcrudtest-5961";
export const DATABASE_NAME = "testdb";
export const EXTENSION_NAME = "import";

export const DATABASE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}/databases/${DATABASE_NAME}`;
export const SERVER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}`;

export const EXPORT_BODY: ExportRequest = {
  administratorLogin: "sqladmin",
  administratorLoginPassword: "not-a-real-password",
  authenticationType: "SQL",
  storageKey: "?sv=2017-04-17&sr=b&sig=fake-signature",
  storageKeyType: "SharedAccessKey",
  storageUri: "https://test.blob.core.windows.net/bacpacs/test.bacpac",
};

export const IMPORT_EXTENSION_BODY: ImportExtensionRequest = {
  name: EXTENSION_NAME,
  type: "Import",
  properties: {
    administratorLogin: "sqladmin",
    administratorLoginPassword: "not-a-real-password",
    authenticationType: "SQL",
    operationMode: "Import",
    storageKey: "storage-key",
    storageKeyType: "StorageAccessKey",
    storageUri: "https://test.blob.core.windows.net/bacpacs/test.bacpac",
  },
};

export const IMPORT_BODY: ImportRequest = {
  administratorLogin: "sqladmin",
  administratorLoginPassword: "not-a-real-password",
  authenticationType: "SQL",
  databaseName: DATABASE_NAME,
  edition: "Standard",
  maxSizeBytes: "268435456000",
  serviceObjectiveName: "S0",
  storageKey: "?sv=2017-04-17&sr=b&sig=fake-signature",
  storageKeyType: "SharedAccessKey",
  storageUri: "https://test.blob.core.windows.net/bacpacs/test.bacpac",
};

export const IMPORT_EXPORT_RESPONSE: ImportExportResponse = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}/importExportOperationResult/f01d7bfe-7162-44e7-9350-f1c85ce83e4c`,
  name: "f01d7bfe-7162-44e7-9350-f1c85ce83e4c",
  type: "Microsoft.Sql/servers/importExportOperationResults",
  properties: {
    blobUri: "https://test.blob.core.windows.net/bacpacs/test.bacpac",
    databaseName: DATABASE_NAME,
    lastModifiedTime: "3/1/2017 12:16:33 AM",
    queuedTime: "3/1/2017 12:14:25 AM",
    requestId: "f01d7bfe-7162-44e7-9350-f1c85ce83e4c",
    requestType: "Export",
    serverName: "test",
    status: "Completed",
  },
};
