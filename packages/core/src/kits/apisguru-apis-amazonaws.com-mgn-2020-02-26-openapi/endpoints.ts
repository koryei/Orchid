/**
 * The MGN operation table: one short row per OpenAPI operation.
 *
 * `[method, path, args]` where `args` names how the generated method's
 * positional arguments map onto a request: `p` adds the path parameter,
 * `q` adds the query string, `b` adds a JSON body and `o` passes the call
 * options straight through. The SDK endpoint list and the MCP tool surface are
 * both derived from this table, so the wire shape of an operation is written
 * exactly once.
 */
import type { EndpointSpec } from "./types";

/** One row: HTTP method, path template and optional argument template. */
export type OperationRow = readonly [string, string, string?];

/** Every operation of the service, keyed by operation ID. */
export const OPS = {
  ArchiveApplication: ["POST", "/ArchiveApplication"],
  ArchiveWave: ["POST", "/ArchiveWave"],
  AssociateApplications: ["POST", "/AssociateApplications"],
  AssociateSourceServers: ["POST", "/AssociateSourceServers"],
  ChangeServerLifeCycleState: ["POST", "/ChangeServerLifeCycleState"],
  CreateApplication: ["POST", "/CreateApplication"],
  CreateLaunchConfigurationTemplate: ["POST", "/CreateLaunchConfigurationTemplate"],
  CreateReplicationConfigurationTemplate: ["POST", "/CreateReplicationConfigurationTemplate"],
  CreateWave: ["POST", "/CreateWave"],
  DeleteApplication: ["POST", "/DeleteApplication"],
  DeleteJob: ["POST", "/DeleteJob"],
  DeleteLaunchConfigurationTemplate: ["POST", "/DeleteLaunchConfigurationTemplate"],
  DeleteReplicationConfigurationTemplate: ["POST", "/DeleteReplicationConfigurationTemplate"],
  DeleteSourceServer: ["POST", "/DeleteSourceServer"],
  DeleteVcenterClient: ["POST", "/DeleteVcenterClient"],
  DeleteWave: ["POST", "/DeleteWave"],
  DescribeJobLogItems: ["POST", "/DescribeJobLogItems"],
  DescribeJobs: ["POST", "/DescribeJobs"],
  DescribeLaunchConfigurationTemplates: ["POST", "/DescribeLaunchConfigurationTemplates"],
  DescribeReplicationConfigurationTemplates: ["POST", "/DescribeReplicationConfigurationTemplates"],
  DescribeSourceServers: ["POST", "/DescribeSourceServers"],
  DescribeVcenterClients: ["GET", "/DescribeVcenterClients", "q"],
  DisassociateApplications: ["POST", "/DisassociateApplications"],
  DisassociateSourceServers: ["POST", "/DisassociateSourceServers"],
  DisconnectFromService: ["POST", "/DisconnectFromService"],
  FinalizeCutover: ["POST", "/FinalizeCutover"],
  GetLaunchConfiguration: ["POST", "/GetLaunchConfiguration"],
  GetReplicationConfiguration: ["POST", "/GetReplicationConfiguration"],
  InitializeService: ["POST", "/InitializeService", "o"],
  ListApplications: ["POST", "/ListApplications"],
  ListExportErrors: ["POST", "/ListExportErrors"],
  ListExports: ["POST", "/ListExports"],
  ListImportErrors: ["POST", "/ListImportErrors"],
  ListImports: ["POST", "/ListImports"],
  ListManagedAccounts: ["POST", "/ListManagedAccounts"],
  ListSourceServerActions: ["POST", "/ListSourceServerActions"],
  ListTagsForResource: ["GET", "/tags/{resourceArn}", "p"],
  TagResource: ["POST", "/tags/{resourceArn}", "pb"],
  ListTemplateActions: ["POST", "/ListTemplateActions"],
  ListWaves: ["POST", "/ListWaves"],
  MarkAsArchived: ["POST", "/MarkAsArchived"],
  PauseReplication: ["POST", "/PauseReplication"],
  PutSourceServerAction: ["POST", "/PutSourceServerAction"],
  PutTemplateAction: ["POST", "/PutTemplateAction"],
  RemoveSourceServerAction: ["POST", "/RemoveSourceServerAction"],
  RemoveTemplateAction: ["POST", "/RemoveTemplateAction"],
  ResumeReplication: ["POST", "/ResumeReplication"],
  RetryDataReplication: ["POST", "/RetryDataReplication"],
  StartCutover: ["POST", "/StartCutover"],
  StartExport: ["POST", "/StartExport"],
  StartImport: ["POST", "/StartImport"],
  StartReplication: ["POST", "/StartReplication"],
  StartTest: ["POST", "/StartTest"],
  StopReplication: ["POST", "/StopReplication"],
  TerminateTargetInstances: ["POST", "/TerminateTargetInstances"],
  UnarchiveApplication: ["POST", "/UnarchiveApplication"],
  UnarchiveWave: ["POST", "/UnarchiveWave"],
  UntagResource: ["DELETE", "/tags/{resourceArn}#tagKeys", "pq"],
  UpdateApplication: ["POST", "/UpdateApplication"],
  UpdateLaunchConfiguration: ["POST", "/UpdateLaunchConfiguration"],
  UpdateLaunchConfigurationTemplate: ["POST", "/UpdateLaunchConfigurationTemplate"],
  UpdateReplicationConfiguration: ["POST", "/UpdateReplicationConfiguration"],
  UpdateReplicationConfigurationTemplate: ["POST", "/UpdateReplicationConfigurationTemplate"],
  UpdateSourceServerReplicationType: ["POST", "/UpdateSourceServerReplicationType"],
  UpdateWave: ["POST", "/UpdateWave"],
} as const;

/** Operation ID of one row of {@link OPS}. */
export type OperationId = keyof typeof OPS;

/** Every (method, path) pair exposed by the SDK, derived from {@link OPS}. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.keys(OPS).map((operationId) => {
  const row = OPS[operationId as OperationId] as OperationRow;
  return { method: row[0], path: row[1], operationId };
});

/** Turns `PascalCase` operation IDs into `camelCase` method names. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** Path parameter names of an operation path, in order. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (key !== undefined) {
      names.push(key);
    }
  }
  return names;
}
