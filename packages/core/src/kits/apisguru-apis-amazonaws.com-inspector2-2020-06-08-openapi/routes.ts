/**
 * The Inspector2 route table.
 *
 * Every OpenAPI operation is one short row:
 * `[methodName, httpMethod, pathTemplate, mode]`.
 *
 * Modes keep the per-endpoint wiring declarative:
 * `b` body, `p` path parameters, `pb` path + body, `q` query,
 * `pq` path + query, `g` paginated (maxResults/nextToken to the query),
 * `n` no input (the first argument is {@link RequestOptions}).
 *
 * {@link SDK_ENDPOINTS} and the client method surface are both derived from
 * this table, so no path or operation name is duplicated by hand.
 */

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One route row: SDK method name, HTTP method, path template and input mode. */
export type Route = readonly [name: string, method: string, path: string, mode: string];

/** Every operation of the Inspector2 API. */
export const ROUTES: readonly Route[] = [
  ["associateMember", "POST", "/members/associate", "b"],
  ["batchGetAccountStatus", "POST", "/status/batch/get", "b"],
  ["batchGetCodeSnippet", "POST", "/codesnippet/batchget", "b"],
  ["batchGetFindingDetails", "POST", "/findings/details/batch/get", "b"],
  ["batchGetFreeTrialInfo", "POST", "/freetrialinfo/batchget", "b"],
  ["batchGetMemberEc2DeepInspectionStatus", "POST", "/ec2deepinspectionstatus/member/batch/get", "b"],
  ["batchUpdateMemberEc2DeepInspectionStatus", "POST", "/ec2deepinspectionstatus/member/batch/update", "b"],
  ["cancelFindingsReport", "POST", "/reporting/cancel", "b"],
  ["cancelSbomExport", "POST", "/sbomexport/cancel", "b"],
  ["createFilter", "POST", "/filters/create", "b"],
  ["createFindingsReport", "POST", "/reporting/create", "b"],
  ["createSbomExport", "POST", "/sbomexport/create", "b"],
  ["deleteFilter", "POST", "/filters/delete", "b"],
  ["describeOrganizationConfiguration", "POST", "/organizationconfiguration/describe", "n"],
  ["disable", "POST", "/disable", "b"],
  ["disableDelegatedAdminAccount", "POST", "/delegatedadminaccounts/disable", "b"],
  ["disassociateMember", "POST", "/members/disassociate", "b"],
  ["enable", "POST", "/enable", "b"],
  ["enableDelegatedAdminAccount", "POST", "/delegatedadminaccounts/enable", "b"],
  ["getConfiguration", "POST", "/configuration/get", "n"],
  ["getDelegatedAdminAccount", "POST", "/delegatedadminaccounts/get", "n"],
  ["getEc2DeepInspectionConfiguration", "POST", "/ec2deepinspectionconfiguration/get", "n"],
  ["getEncryptionKey", "GET", "/encryptionkey/get#resourceType&scanType", "q"],
  ["getFindingsReportStatus", "POST", "/reporting/status/get", "b"],
  ["getMember", "POST", "/members/get", "b"],
  ["getSbomExport", "POST", "/sbomexport/get", "b"],
  ["listAccountPermissions", "POST", "/accountpermissions/list", "g"],
  ["listCoverage", "POST", "/coverage/list", "g"],
  ["listCoverageStatistics", "POST", "/coverage/statistics/list", "g"],
  ["listDelegatedAdminAccounts", "POST", "/delegatedadminaccounts/list", "g"],
  ["listFilters", "POST", "/filters/list", "g"],
  ["listFindingAggregations", "POST", "/findings/aggregation/list", "g"],
  ["listFindings", "POST", "/findings/list", "g"],
  ["listMembers", "POST", "/members/list", "g"],
  ["listTagsForResource", "GET", "/tags/{resourceArn}", "p"],
  ["tagResource", "POST", "/tags/{resourceArn}", "pb"],
  ["listUsageTotals", "POST", "/usage/list", "g"],
  ["resetEncryptionKey", "PUT", "/encryptionkey/reset", "b"],
  ["searchVulnerabilities", "POST", "/vulnerabilities/search", "g"],
  ["untagResource", "DELETE", "/tags/{resourceArn}#tagKeys", "pq"],
  ["updateConfiguration", "POST", "/configuration/update", "b"],
  ["updateEc2DeepInspectionConfiguration", "POST", "/ec2deepinspectionconfiguration/update", "b"],
  ["updateEncryptionKey", "PUT", "/encryptionkey/update", "b"],
  ["updateFilter", "POST", "/filters/update", "b"],
  ["updateOrgEc2DeepInspectionConfiguration", "POST", "/ec2deepinspectionconfiguration/org/update", "b"],
  ["updateOrganizationConfiguration", "POST", "/organizationconfiguration/update", "b"],
];

/** `getMember` becomes the operation ID `GetMember`. */
export function operationIdOf(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([name, method, path]) => ({
  method,
  path,
  operationId: operationIdOf(name),
}));

/** One endpoint declaration of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];
