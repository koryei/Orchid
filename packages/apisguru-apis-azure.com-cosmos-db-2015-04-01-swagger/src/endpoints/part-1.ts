import { ACCOUNT, RG, SUB, type EndpointRow } from "./prefix";

/** Provider-level operations, database accounts and Cassandra keyspace/table operations. */
export const PART_1: readonly EndpointRow[] = [
  ["GET", "/providers/Microsoft.DocumentDB/operations", "Operations_List"],
  [
    "HEAD",
    "/providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}",
    "DatabaseAccounts_CheckNameExists",
  ],
  ["GET", `${SUB}/providers/Microsoft.DocumentDB/databaseAccounts`, "DatabaseAccounts_List"],
  ["GET", RG, "DatabaseAccounts_ListByResourceGroup"],
  ["DELETE", ACCOUNT, "DatabaseAccounts_Delete"],
  ["GET", ACCOUNT, "DatabaseAccounts_Get"],
  ["PATCH", ACCOUNT, "DatabaseAccounts_Patch"],
  ["PUT", ACCOUNT, "DatabaseAccounts_CreateOrUpdate"],
  ["GET", `${ACCOUNT}/apis/cassandra/keyspaces`, "DatabaseAccounts_ListCassandraKeyspaces"],
  [
    "DELETE",
    `${ACCOUNT}/apis/cassandra/keyspaces/{keyspaceName}`,
    "DatabaseAccounts_DeleteCassandraKeyspace",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/cassandra/keyspaces/{keyspaceName}`,
    "DatabaseAccounts_GetCassandraKeyspace",
  ],
  [
    "PUT",
    `${ACCOUNT}/apis/cassandra/keyspaces/{keyspaceName}`,
    "DatabaseAccounts_CreateUpdateCassandraKeyspace",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/cassandra/keyspaces/{keyspaceName}/settings/throughput`,
    "DatabaseAccounts_GetCassandraKeyspaceThroughput",
  ],
  [
    "PUT",
    `${ACCOUNT}/apis/cassandra/keyspaces/{keyspaceName}/settings/throughput`,
    "DatabaseAccounts_UpdateCassandraKeyspaceThroughput",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/cassandra/keyspaces/{keyspaceName}/tables`,
    "DatabaseAccounts_ListCassandraTables",
  ],
  [
    "DELETE",
    `${ACCOUNT}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`,
    "DatabaseAccounts_DeleteCassandraTable",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`,
    "DatabaseAccounts_GetCassandraTable",
  ],
  [
    "PUT",
    `${ACCOUNT}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`,
    "DatabaseAccounts_CreateUpdateCassandraTable",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}/settings/throughput`,
    "DatabaseAccounts_GetCassandraTableThroughput",
  ],
  [
    "PUT",
    `${ACCOUNT}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}/settings/throughput`,
    "DatabaseAccounts_UpdateCassandraTableThroughput",
  ],
];
