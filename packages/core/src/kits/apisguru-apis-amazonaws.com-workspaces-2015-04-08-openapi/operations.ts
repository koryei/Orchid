/**
 * The WorkSpaces operation surface as one compact table. Every operation is a
 * `POST` to the service root selected by an `X-Amz-Target` header, so a row
 * only needs the operation id and, for paginated calls, the body fields that
 * are mirrored into the query string.
 */

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AssociateConnectionAlias",
  "AssociateIpGroups",
  "AuthorizeIpRules",
  "CopyWorkspaceImage",
  "CreateConnectClientAddIn",
  "CreateConnectionAlias",
  "CreateIpGroup",
  "CreateStandbyWorkspaces",
  "CreateTags",
  "CreateUpdatedWorkspaceImage",
  "CreateWorkspaceBundle",
  "CreateWorkspaceImage",
  "CreateWorkspaces",
  "DeleteClientBranding",
  "DeleteConnectClientAddIn",
  "DeleteConnectionAlias",
  "DeleteIpGroup",
  "DeleteTags",
  "DeleteWorkspaceBundle",
  "DeleteWorkspaceImage",
  "DeregisterWorkspaceDirectory",
  "DescribeAccount",
  "DescribeAccountModifications",
  "DescribeClientBranding",
  "DescribeClientProperties",
  "DescribeConnectClientAddIns",
  "DescribeConnectionAliasPermissions",
  "DescribeConnectionAliases",
  "DescribeIpGroups",
  "DescribeTags",
  "DescribeWorkspaceBundles",
  "DescribeWorkspaceDirectories",
  "DescribeWorkspaceImagePermissions",
  "DescribeWorkspaceImages",
  "DescribeWorkspaceSnapshots",
  "DescribeWorkspaces",
  "DescribeWorkspacesConnectionStatus",
  "DisassociateConnectionAlias",
  "DisassociateIpGroups",
  "ImportClientBranding",
  "ImportWorkspaceImage",
  "ListAvailableManagementCidrRanges",
  "MigrateWorkspace",
  "ModifyAccount",
  "ModifyCertificateBasedAuthProperties",
  "ModifyClientProperties",
  "ModifySamlProperties",
  "ModifySelfservicePermissions",
  "ModifyWorkspaceAccessProperties",
  "ModifyWorkspaceCreationProperties",
  "ModifyWorkspaceProperties",
  "ModifyWorkspaceState",
  "RebootWorkspaces",
  "RebuildWorkspaces",
  "RegisterWorkspaceDirectory",
  "RestoreWorkspace",
  "RevokeIpRules",
  "StartWorkspaces",
  "StopWorkspaces",
  "TerminateWorkspaces",
  "UpdateConnectClientAddIn",
  "UpdateConnectionAliasPermission",
  "UpdateRulesOfIpGroup",
  "UpdateWorkspaceBundle",
  "UpdateWorkspaceImagePermission",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Prefix of the `X-Amz-Target` selector. */
export const SERVICE_TARGET_PREFIX = "WorkspacesService";

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";

/** Default service endpoint. */
export const DEFAULT_BASE_URL = `https://workspaces.${DEFAULT_REGION}.amazonaws.com`;

/** Body fields mirrored into the query string, per operation. */
const QUERY_KEYS: Readonly<Record<string, readonly string[]>> = {
  DescribeWorkspaceBundles: ["NextToken"],
  DescribeWorkspaceDirectories: ["NextToken"],
  DescribeWorkspaces: ["Limit", "NextToken"],
};

/** Operations that also accept OpenAPI query parameters. */
export const QUERY_OPERATION_IDS: readonly OperationId[] = Object.keys(
  QUERY_KEYS
) as readonly OperationId[];

/** Path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Query parameter names mirrored from the body of one operation. */
export function queryKeysOf(operationId: string): readonly string[] {
  return QUERY_KEYS[operationId] ?? [];
}

/** Every (method, path) pair exposed by this SDK. */
export function operationEndpoints(): Array<{ method: string; path: string; operationId: OperationId }> {
  return OPERATION_IDS.map((operationId) => ({
    method: "POST",
    path: operationPath(operationId),
    operationId,
  }));
}

/** camelCase method name of an operation. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}
