/**
 * Table of every operation of the Cloud SQL Admin API (v1beta4).
 * Generated from the OpenAPI document; one short row per (method, path).
 */

/** One OpenAPI operation: HTTP method, path template and operation id. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** API root advertised by the OpenAPI `servers` entry. */
export const API_ROOT = "https://sqladmin.googleapis.com";

const INSTANCES = "/sql/v1beta4/projects/{project}/instances/{instance}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/sql/v1beta4/flags", operationId: "sql.flags.list" },
  { method: "GET", path: "/sql/v1beta4/projects/{project}/instances", operationId: "sql.instances.list" },
  { method: "POST", path: "/sql/v1beta4/projects/{project}/instances", operationId: "sql.instances.insert" },
  { method: "DELETE", path: INSTANCES, operationId: "sql.instances.delete" },
  { method: "GET", path: INSTANCES, operationId: "sql.instances.get" },
  { method: "PATCH", path: INSTANCES, operationId: "sql.instances.patch" },
  { method: "PUT", path: INSTANCES, operationId: "sql.instances.update" },
  { method: "POST", path: `${INSTANCES}/addServerCa`, operationId: "sql.instances.addServerCa" },
  { method: "GET", path: `${INSTANCES}/backupRuns`, operationId: "sql.backupRuns.list" },
  { method: "POST", path: `${INSTANCES}/backupRuns`, operationId: "sql.backupRuns.insert" },
  { method: "DELETE", path: `${INSTANCES}/backupRuns/{id}`, operationId: "sql.backupRuns.delete" },
  { method: "GET", path: `${INSTANCES}/backupRuns/{id}`, operationId: "sql.backupRuns.get" },
  { method: "POST", path: `${INSTANCES}/clone`, operationId: "sql.instances.clone" },
  { method: "GET", path: `${INSTANCES}/connectSettings`, operationId: "sql.connect.get" },
  { method: "POST", path: `${INSTANCES}/createEphemeral`, operationId: "sql.sslCerts.createEphemeral" },
  { method: "GET", path: `${INSTANCES}/databases`, operationId: "sql.databases.list" },
  { method: "POST", path: `${INSTANCES}/databases`, operationId: "sql.databases.insert" },
  { method: "DELETE", path: `${INSTANCES}/databases/{database}`, operationId: "sql.databases.delete" },
  { method: "GET", path: `${INSTANCES}/databases/{database}`, operationId: "sql.databases.get" },
  { method: "PATCH", path: `${INSTANCES}/databases/{database}`, operationId: "sql.databases.patch" },
  { method: "PUT", path: `${INSTANCES}/databases/{database}`, operationId: "sql.databases.update" },
  { method: "POST", path: `${INSTANCES}/demote`, operationId: "sql.instances.demote" },
  { method: "POST", path: `${INSTANCES}/demoteMaster`, operationId: "sql.instances.demoteMaster" },
  { method: "POST", path: `${INSTANCES}/export`, operationId: "sql.instances.export" },
  { method: "POST", path: `${INSTANCES}/failover`, operationId: "sql.instances.failover" },
  { method: "GET", path: `${INSTANCES}/getDiskShrinkConfig`, operationId: "sql.projects.instances.getDiskShrinkConfig" },
  { method: "GET", path: `${INSTANCES}/getLatestRecoveryTime`, operationId: "sql.projects.instances.getLatestRecoveryTime" },
  { method: "POST", path: `${INSTANCES}/import`, operationId: "sql.instances.import" },
  { method: "GET", path: `${INSTANCES}/listServerCas`, operationId: "sql.instances.listServerCas" },
  { method: "POST", path: `${INSTANCES}/performDiskShrink`, operationId: "sql.projects.instances.performDiskShrink" },
  { method: "POST", path: `${INSTANCES}/promoteReplica`, operationId: "sql.instances.promoteReplica" },
  { method: "POST", path: `${INSTANCES}/reencrypt`, operationId: "sql.instances.reencrypt" },
  { method: "POST", path: `${INSTANCES}/rescheduleMaintenance`, operationId: "sql.projects.instances.rescheduleMaintenance" },
  { method: "POST", path: `${INSTANCES}/resetReplicaSize`, operationId: "sql.projects.instances.resetReplicaSize" },
  { method: "POST", path: `${INSTANCES}/resetSslConfig`, operationId: "sql.instances.resetSslConfig" },
  { method: "POST", path: `${INSTANCES}/restart`, operationId: "sql.instances.restart" },
  { method: "POST", path: `${INSTANCES}/restoreBackup`, operationId: "sql.instances.restoreBackup" },
  { method: "POST", path: `${INSTANCES}/rotateServerCa`, operationId: "sql.instances.rotateServerCa" },
  { method: "GET", path: `${INSTANCES}/sslCerts`, operationId: "sql.sslCerts.list" },
  { method: "POST", path: `${INSTANCES}/sslCerts`, operationId: "sql.sslCerts.insert" },
  { method: "DELETE", path: `${INSTANCES}/sslCerts/{sha1Fingerprint}`, operationId: "sql.sslCerts.delete" },
  { method: "GET", path: `${INSTANCES}/sslCerts/{sha1Fingerprint}`, operationId: "sql.sslCerts.get" },
  { method: "POST", path: `${INSTANCES}/startExternalSync`, operationId: "sql.projects.instances.startExternalSync" },
  { method: "POST", path: `${INSTANCES}/startReplica`, operationId: "sql.instances.startReplica" },
  { method: "POST", path: `${INSTANCES}/stopReplica`, operationId: "sql.instances.stopReplica" },
  { method: "POST", path: `${INSTANCES}/switchover`, operationId: "sql.instances.switchover" },
  { method: "POST", path: `${INSTANCES}/truncateLog`, operationId: "sql.instances.truncateLog" },
  { method: "DELETE", path: `${INSTANCES}/users`, operationId: "sql.users.delete" },
  { method: "GET", path: `${INSTANCES}/users`, operationId: "sql.users.list" },
  { method: "POST", path: `${INSTANCES}/users`, operationId: "sql.users.insert" },
  { method: "PUT", path: `${INSTANCES}/users`, operationId: "sql.users.update" },
  { method: "GET", path: `${INSTANCES}/users/{name}`, operationId: "sql.users.get" },
  { method: "POST", path: `${INSTANCES}/verifyExternalSyncSettings`, operationId: "sql.projects.instances.verifyExternalSyncSettings" },
  {
    method: "POST",
    path: "/sql/v1beta4/projects/{project}/instances/{instance}:generateEphemeralCert",
    operationId: "sql.connect.generateEphemeral",
  },
  { method: "GET", path: "/sql/v1beta4/projects/{project}/operations", operationId: "sql.operations.list" },
  { method: "GET", path: "/sql/v1beta4/projects/{project}/operations/{operation}", operationId: "sql.operations.get" },
  { method: "POST", path: "/sql/v1beta4/projects/{project}/operations/{operation}/cancel", operationId: "sql.operations.cancel" },
  { method: "GET", path: "/sql/v1beta4/projects/{project}/tiers", operationId: "sql.tiers.list" },
];

/** Path parameter names of a path template, in order of appearance. */
export function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Look up an endpoint row by operation id. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
}
