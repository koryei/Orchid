/**
 * The Cloud SQL Admin operation table: one row per OpenAPI operation.
 *
 * `SDK_ENDPOINTS`, the SDK methods and the MCP tool catalogue are all built
 * from this single table, so a new operation is one row, never three copies.
 */
import { operation, type SqlAdminOperation } from "./engine";
import type { QuerySpec } from "./mcp-kit";

/** One OpenAPI operation plus the SDK method that executes it. */
export interface SqlAdminRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly sdk: string;
  readonly summary: string;
  readonly query: readonly QuerySpec[];
  readonly body: boolean;
  readonly op: SqlAdminOperation;
}

/**
 * Build one table row. The SDK method name keeps its literal type, so the
 * generated client methods are an exact key set rather than an index
 * signature.
 */
export function r<S extends string>(
  method: string,
  path: string,
  operationId: string,
  sdk: S,
  summary: string,
  query: readonly QuerySpec[] = [],
  body = false
): SqlAdminRow & { readonly sdk: S } {
  return {
    method,
    path,
    operationId,
    sdk,
    summary,
    query,
    body,
    op: operation(method, path, query.map((spec) => spec[0]), body),
  };
}

const INSTANCES = "/v1/projects/{project}/instances";
const INSTANCE = "/v1/projects/{project}/instances/{instance}";

/** Every operation of the Cloud SQL Admin API, in OpenAPI order. */
export const SQLADMIN_ROWS = [
  r("GET", "/v1/flags", "sql.flags.list", "listFlags", "Lists all available database flags for Cloud SQL instances.", [["databaseVersion"]]),
  r("GET", INSTANCES, "sql.instances.list", "listInstances", "Lists instances under a given project.", [["filter"], ["maxResults", "integer"], ["pageToken"]]),
  r("POST", INSTANCES, "sql.instances.insert", "insertInstance", "Creates a new Cloud SQL instance.", [], true),
  r("DELETE", INSTANCE, "sql.instances.delete", "deleteInstance", "Deletes a Cloud SQL instance."),
  r("GET", INSTANCE, "sql.instances.get", "getInstance", "Retrieves information about a Cloud SQL instance."),
  r("PATCH", INSTANCE, "sql.instances.patch", "patchInstance", "Partially updates settings of a Cloud SQL instance using patch semantics.", [], true),
  r("PUT", INSTANCE, "sql.instances.update", "updateInstance", "Updates settings of a Cloud SQL instance.", [], true),
  r("POST", `${INSTANCE}/addServerCa`, "sql.instances.addServerCa", "addServerCa", "Adds a new trusted Certificate Authority version for the instance."),
  r("GET", `${INSTANCE}/backupRuns`, "sql.backupRuns.list", "listBackupRuns", "Lists all backup runs associated with an instance in reverse chronological order.", [["maxResults", "integer"], ["pageToken"]]),
  r("POST", `${INSTANCE}/backupRuns`, "sql.backupRuns.insert", "insertBackupRun", "Creates a new backup run on demand.", [], true),
  r("DELETE", `${INSTANCE}/backupRuns/{id}`, "sql.backupRuns.delete", "deleteBackupRun", "Deletes the backup taken by a backup run."),
  r("GET", `${INSTANCE}/backupRuns/{id}`, "sql.backupRuns.get", "getBackupRun", "Retrieves a resource containing information about a backup run."),
  r("POST", `${INSTANCE}/clone`, "sql.instances.clone", "cloneInstance", "Creates a Cloud SQL instance as a clone of the source instance.", [], true),
  r("GET", `${INSTANCE}/connectSettings`, "sql.connect.get", "getConnectSettings", "Retrieves connect settings about a Cloud SQL instance.", [["readTime"]]),
  r("POST", `${INSTANCE}/createEphemeral`, "sql.sslCerts.createEphemeral", "createEphemeral", "Generates a short-lived X509 certificate signed by the instance private key.", [], true),
  r("GET", `${INSTANCE}/databases`, "sql.databases.list", "listDatabases", "Lists databases in the specified Cloud SQL instance."),
  r("POST", `${INSTANCE}/databases`, "sql.databases.insert", "insertDatabase", "Inserts a resource containing information about a database in an instance.", [], true),
  r("DELETE", `${INSTANCE}/databases/{database}`, "sql.databases.delete", "deleteDatabase", "Deletes a database from a Cloud SQL instance."),
  r("GET", `${INSTANCE}/databases/{database}`, "sql.databases.get", "getDatabase", "Retrieves information about a database inside a Cloud SQL instance."),
  r("PATCH", `${INSTANCE}/databases/{database}`, "sql.databases.patch", "patchDatabase", "Partially updates a database inside a Cloud SQL instance using patch semantics.", [], true),
  r("PUT", `${INSTANCE}/databases/{database}`, "sql.databases.update", "updateDatabase", "Updates a database inside a Cloud SQL instance.", [], true),
  r("POST", `${INSTANCE}/demote`, "sql.instances.demote", "demoteInstance", "Demotes a standalone instance to a read replica of an external server.", [], true),
  r("POST", `${INSTANCE}/demoteMaster`, "sql.instances.demoteMaster", "demoteMaster", "Demotes the stand-alone instance to a read replica for an external server.", [], true),
  r("POST", `${INSTANCE}/export`, "sql.instances.export", "exportInstance", "Exports data from a Cloud SQL instance to a Cloud Storage bucket.", [], true),
  r("POST", `${INSTANCE}/failover`, "sql.instances.failover", "failoverInstance", "Initiates a manual failover of a high availability primary instance.", [], true),
  r("GET", `${INSTANCE}/getDiskShrinkConfig`, "sql.projects.instances.getDiskShrinkConfig", "getDiskShrinkConfig", "Gets the disk shrink configuration for a given instance."),
  r("GET", `${INSTANCE}/getLatestRecoveryTime`, "sql.projects.instances.getLatestRecoveryTime", "getLatestRecoveryTime", "Gets the latest recovery time for a given instance."),
  r("POST", `${INSTANCE}/import`, "sql.instances.import", "importInstance", "Imports data into a Cloud SQL instance from a SQL dump or CSV file.", [], true),
  r("GET", `${INSTANCE}/listServerCas`, "sql.instances.listServerCas", "listServerCas", "Lists all of the trusted Certificate Authorities for the specified instance."),
  r("POST", `${INSTANCE}/performDiskShrink`, "sql.projects.instances.performDiskShrink", "performDiskShrink", "Performs a disk shrink on the primary instance.", [], true),
  r("POST", `${INSTANCE}/promoteReplica`, "sql.instances.promoteReplica", "promoteReplica", "Promotes the read replica instance to a stand-alone instance.", [["failover", "boolean"]]),
  r("POST", `${INSTANCE}/reencrypt`, "sql.instances.reencrypt", "reencryptInstance", "Reencrypts a CMEK instance with the latest key version.", [], true),
  r("POST", `${INSTANCE}/rescheduleMaintenance`, "sql.projects.instances.rescheduleMaintenance", "rescheduleMaintenance", "Reschedules the maintenance on the given instance.", [], true),
  r("POST", `${INSTANCE}/resetReplicaSize`, "sql.projects.instances.resetReplicaSize", "resetReplicaSize", "Resets the replica size to the primary instance disk size.", [], true),
  r("POST", `${INSTANCE}/resetSslConfig`, "sql.instances.resetSslConfig", "resetSslConfig", "Deletes all client certificates and generates a new server SSL certificate."),
  r("POST", `${INSTANCE}/restart`, "sql.instances.restart", "restartInstance", "Restarts a Cloud SQL instance."),
  r("POST", `${INSTANCE}/restoreBackup`, "sql.instances.restoreBackup", "restoreBackup", "Restores a backup of a Cloud SQL instance.", [], true),
  r("POST", `${INSTANCE}/rotateServerCa`, "sql.instances.rotateServerCa", "rotateServerCa", "Rotates the server certificate to one signed by the previously added CA.", [], true),
  r("GET", `${INSTANCE}/sslCerts`, "sql.sslCerts.list", "listSslCerts", "Lists all of the current SSL certificates for the instance."),
  r("POST", `${INSTANCE}/sslCerts`, "sql.sslCerts.insert", "insertSslCert", "Creates an SSL certificate and returns it with the private key and server CA.", [], true),
  r("DELETE", `${INSTANCE}/sslCerts/{sha1Fingerprint}`, "sql.sslCerts.delete", "deleteSslCert", "Deletes the SSL certificate identified by its SHA-1 fingerprint."),
  r("GET", `${INSTANCE}/sslCerts/{sha1Fingerprint}`, "sql.sslCerts.get", "getSslCert", "Retrieves a particular SSL certificate without its private key."),
  r("POST", `${INSTANCE}/startExternalSync`, "sql.projects.instances.startExternalSync", "startExternalSync", "Starts the external primary instance migration.", [], true),
  r("POST", `${INSTANCE}/startReplica`, "sql.instances.startReplica", "startReplica", "Starts the replication in the read replica instance."),
  r("POST", `${INSTANCE}/stopReplica`, "sql.instances.stopReplica", "stopReplica", "Stops the replication in the read replica instance."),
  r("POST", `${INSTANCE}/switchover`, "sql.instances.switchover", "switchover", "Switches over from the primary instance to the replica instance.", [["dbTimeout"]]),
  r("POST", `${INSTANCE}/truncateLog`, "sql.instances.truncateLog", "truncateLog", "Truncates the MySQL general and slow query log tables.", [], true),
  r("DELETE", `${INSTANCE}/users`, "sql.users.delete", "deleteUser", "Deletes a user from a Cloud SQL instance.", [["host"], ["name"]]),
  r("GET", `${INSTANCE}/users`, "sql.users.list", "listUsers", "Lists users in the specified Cloud SQL instance."),
  r("POST", `${INSTANCE}/users`, "sql.users.insert", "insertUser", "Creates a new user in a Cloud SQL instance.", [], true),
  r("PUT", `${INSTANCE}/users`, "sql.users.update", "updateUser", "Updates an existing user in a Cloud SQL instance.", [["host"], ["name"]], true),
  r("GET", `${INSTANCE}/users/{name}`, "sql.users.get", "getUser", "Retrieves a resource containing information about a user.", [["host"]]),
  r("POST", `${INSTANCE}/verifyExternalSyncSettings`, "sql.projects.instances.verifyExternalSyncSettings", "verifyExternalSyncSettings", "Verifies the external primary instance sync settings.", [], true),
  r("POST", `${INSTANCE}:generateEphemeralCert`, "sql.connect.generateEphemeral", "generateEphemeralCert", "Generates a short-lived X509 certificate for the target instance.", [], true),
  r("GET", "/v1/projects/{project}/operations", "sql.operations.list", "listOperations", "Lists all instance operations in reverse chronological order.", [["instance"], ["maxResults", "integer"], ["pageToken"]]),
  r("GET", "/v1/projects/{project}/operations/{operation}", "sql.operations.get", "getOperation", "Retrieves an instance operation that has been performed on an instance."),
  r("POST", "/v1/projects/{project}/operations/{operation}/cancel", "sql.operations.cancel", "cancelOperation", "Cancels an instance operation that has been performed on an instance."),
  r("GET", "/v1/projects/{project}/tiers", "sql.tiers.list", "listTiers", "Lists all available machine types (tiers) for Cloud SQL."),
];

/** Union of every generated SDK method name. */
export type SqlAdminSdkName = (typeof SQLADMIN_ROWS)[number]["sdk"];

/** Operation keyed by its SDK method name, for the generated client methods. */
export const SQLADMIN_OPS: ReadonlyMap<string, SqlAdminOperation> = new Map(
  SQLADMIN_ROWS.map((row) => [row.sdk, row.op])
);
