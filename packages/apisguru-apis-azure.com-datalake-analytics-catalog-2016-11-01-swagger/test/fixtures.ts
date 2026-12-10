import type {
  AclList,
  USqlDatabase,
  USqlDatabaseList,
  USqlSchemaList,
  USqlTableList,
  USqlTablePreview,
} from "../src/client";

export const DATABASE_NAME = "master";
export const SCHEMA_NAME = "dbo";
export const TABLE_NAME = "test_table";
export const PARTITION_NAME = "test_partition";
export const STATISTICS_NAME = "test_statistics";

export const DATABASES_PATH = "/catalog/usql/databases";
export const DATABASE_PATH = `${DATABASES_PATH}/${DATABASE_NAME}`;
export const SCHEMAS_PATH = `${DATABASE_PATH}/schemas`;
export const SCHEMA_PATH = `${SCHEMAS_PATH}/${SCHEMA_NAME}`;
export const TABLES_PATH = `${SCHEMA_PATH}/tables`;
export const TABLE_PATH = `${TABLES_PATH}/${TABLE_NAME}`;
export const TABLE_PARTITIONS_PATH = `${TABLE_PATH}/partitions`;
export const TABLE_PARTITION_PATH = `${TABLE_PARTITIONS_PATH}/${PARTITION_NAME}`;
export const TABLE_STATISTICS_PATH = `${TABLE_PATH}/statistics`;
export const TABLE_STATISTICS_ITEM_PATH = `${TABLE_STATISTICS_PATH}/${STATISTICS_NAME}`;

export const DATABASE: USqlDatabase = {
  computeAccountName: "contosoadla",
  databaseName: DATABASE_NAME,
  version: "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345",
};

export const DATABASE_LIST: USqlDatabaseList = {
  nextLink: "https://azure.local/catalog/usql/databases?$skiptoken=token",
  value: [DATABASE],
};

export const SCHEMA_LIST: USqlSchemaList = {
  nextLink: "https://azure.local/catalog/usql/databases/master/schemas?$skiptoken=token",
  value: [
    {
      computeAccountName: "contosoadla",
      databaseName: DATABASE_NAME,
      schemaName: SCHEMA_NAME,
      version: "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345",
    },
  ],
};

export const TABLE_LIST: USqlTableList = {
  nextLink: "https://azure.local/catalog/usql/databases/master/schemas/dbo/tables?$skiptoken=token",
  value: [
    {
      computeAccountName: "contosoadla",
      databaseName: DATABASE_NAME,
      schemaName: SCHEMA_NAME,
      tableName: TABLE_NAME,
      columnList: [{ name: "col1", type: "System.String" }],
      partitionKeyList: ["pk"],
      version: "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345",
    },
  ],
};

export const TABLE_PREVIEW: USqlTablePreview = {
  rows: [["value_a", "value_b"]],
  schema: [{ name: "test_column_name", type: "test_data_type" }],
  totalColumnCount: 2,
  totalRowCount: 1,
  truncated: false,
};

export const ACL_LIST: AclList = {
  nextLink: "https://azure.local/catalog/usql/acl?$skiptoken=token",
  value: [{ aceType: "User", permission: "Use", principalId: "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345" }],
};

export const PRINCIPAL_ID = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";

export const DATABASE_ACL_TEMPLATE = "/catalog/usql/databases/{databaseName}/acl";
