/**
 * The AWS Security Hub operation table.
 *
 * Every OpenAPI operation is one short row: the HTTP method, the REST path
 * template, and the positional argument kinds of the generated SDK method
 * (`P` path value, `B` request body, `Q` query map, `T` tag-key query list).
 * `SDK_ENDPOINTS` and the SDK method surface are both derived from this table,
 * so endpoint parity is structural rather than hand-maintained.
 */

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One row of the operation table: method, path template and argument kinds. */
type OperationRow = readonly [method: string, path: string, kinds?: string];

/** Every operation of the Security Hub API, keyed by operation ID. */
export const OPERATIONS = {
  AcceptAdministratorInvitation: ["POST", "/administrator", "B"],
  GetAdministratorAccount: ["GET", "/administrator"],
  AcceptInvitation: ["POST", "/master", "B"],
  GetMasterAccount: ["GET", "/master"],
  BatchDeleteAutomationRules: ["POST", "/automationrules/delete", "B"],
  BatchDisableStandards: ["POST", "/standards/deregister", "B"],
  BatchEnableStandards: ["POST", "/standards/register", "B"],
  BatchGetAutomationRules: ["POST", "/automationrules/get", "B"],
  BatchGetSecurityControls: ["POST", "/securityControls/batchGet", "B"],
  BatchGetStandardsControlAssociations: ["POST", "/associations/batchGet", "B"],
  BatchImportFindings: ["POST", "/findings/import", "B"],
  BatchUpdateAutomationRules: ["PATCH", "/automationrules/update", "B"],
  BatchUpdateFindings: ["PATCH", "/findings/batchupdate", "B"],
  BatchUpdateStandardsControlAssociations: ["PATCH", "/associations", "B"],
  CreateActionTarget: ["POST", "/actionTargets", "B"],
  CreateAutomationRule: ["POST", "/automationrules/create", "B"],
  CreateFindingAggregator: ["POST", "/findingAggregator/create", "B"],
  CreateInsight: ["POST", "/insights", "B"],
  CreateMembers: ["POST", "/members", "B"],
  ListMembers: ["GET", "/members", "Q"],
  DeclineInvitations: ["POST", "/invitations/decline", "B"],
  DeleteActionTarget: ["DELETE", "/actionTargets/{ActionTargetArn}", "P"],
  UpdateActionTarget: ["PATCH", "/actionTargets/{ActionTargetArn}", "PB"],
  DeleteFindingAggregator: ["DELETE", "/findingAggregator/delete/{FindingAggregatorArn}", "P"],
  DeleteInsight: ["DELETE", "/insights/{InsightArn}", "P"],
  UpdateInsight: ["PATCH", "/insights/{InsightArn}", "PB"],
  DeleteInvitations: ["POST", "/invitations/delete", "B"],
  DeleteMembers: ["POST", "/members/delete", "B"],
  DescribeActionTargets: ["POST", "/actionTargets/get", "BQ"],
  DescribeHub: ["GET", "/accounts", "Q"],
  DisableSecurityHub: ["DELETE", "/accounts"],
  EnableSecurityHub: ["POST", "/accounts", "B"],
  UpdateSecurityHubConfiguration: ["PATCH", "/accounts", "B"],
  DescribeOrganizationConfiguration: ["GET", "/organization/configuration"],
  UpdateOrganizationConfiguration: ["POST", "/organization/configuration", "B"],
  DescribeProducts: ["GET", "/products", "Q"],
  DescribeStandards: ["GET", "/standards", "Q"],
  DescribeStandardsControls: ["GET", "/standards/controls/{StandardsSubscriptionArn}", "PQ"],
  DisableImportFindingsForProduct: ["DELETE", "/productSubscriptions/{ProductSubscriptionArn}", "P"],
  DisableOrganizationAdminAccount: ["POST", "/organization/admin/disable", "B"],
  DisassociateFromAdministratorAccount: ["POST", "/administrator/disassociate"],
  DisassociateFromMasterAccount: ["POST", "/master/disassociate"],
  DisassociateMembers: ["POST", "/members/disassociate", "B"],
  EnableImportFindingsForProduct: ["POST", "/productSubscriptions", "B"],
  ListEnabledProductsForImport: ["GET", "/productSubscriptions", "Q"],
  EnableOrganizationAdminAccount: ["POST", "/organization/admin/enable", "B"],
  GetEnabledStandards: ["POST", "/standards/get", "BQ"],
  GetFindingAggregator: ["GET", "/findingAggregator/get/{FindingAggregatorArn}", "P"],
  GetFindingHistory: ["POST", "/findingHistory/get", "BQ"],
  GetFindings: ["POST", "/findings", "BQ"],
  UpdateFindings: ["PATCH", "/findings", "B"],
  GetInsightResults: ["GET", "/insights/results/{InsightArn}", "P"],
  GetInsights: ["POST", "/insights/get", "BQ"],
  GetInvitationsCount: ["GET", "/invitations/count"],
  GetMembers: ["POST", "/members/get", "B"],
  InviteMembers: ["POST", "/members/invite", "B"],
  ListAutomationRules: ["GET", "/automationrules/list", "Q"],
  ListFindingAggregators: ["GET", "/findingAggregator/list", "Q"],
  ListInvitations: ["GET", "/invitations", "Q"],
  ListOrganizationAdminAccounts: ["GET", "/organization/admin", "Q"],
  ListSecurityControlDefinitions: ["GET", "/securityControls/definitions", "Q"],
  ListStandardsControlAssociations: ["GET", "/associations#SecurityControlId", "Q"],
  ListTagsForResource: ["GET", "/tags/{ResourceArn}", "P"],
  TagResource: ["POST", "/tags/{ResourceArn}", "PB"],
  UntagResource: ["DELETE", "/tags/{ResourceArn}#tagKeys", "PT"],
  UpdateFindingAggregator: ["PATCH", "/findingAggregator/update", "B"],
  UpdateStandardsControl: ["PATCH", "/standards/control/{StandardsControlArn}", "PB"],
} as const satisfies Record<string, OperationRow>;

/** Every operation ID of the Security Hub API. */
export type OperationId = keyof typeof OPERATIONS;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (
  Object.keys(OPERATIONS) as OperationId[]
).map((operationId) => {
  const [method, path] = OPERATIONS[operationId];
  return { method, path, operationId };
});

const ENDPOINTS_BY_OPERATION: Record<string, EndpointSpec> = {};
for (const endpoint of SDK_ENDPOINTS) {
  ENDPOINTS_BY_OPERATION[endpoint.operationId] = endpoint;
}

/** Returns the endpoint declaration for an operation ID, if any. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return ENDPOINTS_BY_OPERATION[operationId];
}

/** Path parameter names of a path template, in template order. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([A-Za-z0-9_]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}

/** Positional argument kinds declared by an operation row. */
export function operationKinds(operationId: OperationId): string {
  const row = OPERATIONS[operationId] as OperationRow;
  return row[2] ?? "";
}

/** SDK method name for an operation ID (`GetFindings` -> `getFindings`). */
export function methodName(operationId: OperationId): Uncapitalize<OperationId> {
  const name = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  return name as Uncapitalize<OperationId>;
}
