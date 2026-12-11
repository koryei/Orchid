/**
 * Compact route table for the Amazon Macie 2 API.
 *
 * One row per OpenAPI operation: `<METHOD> <path template> <operationId>` and an
 * optional flags token (`b` = JSON request body, `q` = query parameters). The
 * SDK client, the endpoint manifest and the MCP server all derive from this
 * single table, so the whole surface is described once and the minified bundle
 * stays small: every row shares its structure and compresses as one block.
 */
export interface Endpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  /** camelCase method name exposed by the SDK client. */
  readonly name: string;
  /** The operation accepts a JSON request body. */
  readonly body: boolean;
  /** The operation accepts query parameters. */
  readonly query: boolean;
}

const TABLE = `POST /invitations/accept AcceptInvitation b
POST /custom-data-identifiers/get BatchGetCustomDataIdentifiers b
POST /allow-lists CreateAllowList b
GET /allow-lists ListAllowLists q
POST /jobs CreateClassificationJob b
POST /custom-data-identifiers CreateCustomDataIdentifier b
POST /findingsfilters CreateFindingsFilter b
GET /findingsfilters ListFindingsFilters q
POST /invitations CreateInvitations b
GET /invitations ListInvitations q
POST /members CreateMember b
GET /members ListMembers q
POST /findings/sample CreateSampleFindings b
POST /invitations/decline DeclineInvitations b
DELETE /allow-lists/{id} DeleteAllowList q
GET /allow-lists/{id} GetAllowList
PUT /allow-lists/{id} UpdateAllowList b
DELETE /custom-data-identifiers/{id} DeleteCustomDataIdentifier
GET /custom-data-identifiers/{id} GetCustomDataIdentifier
DELETE /findingsfilters/{id} DeleteFindingsFilter
GET /findingsfilters/{id} GetFindingsFilter
PATCH /findingsfilters/{id} UpdateFindingsFilter b
POST /invitations/delete DeleteInvitations b
DELETE /members/{id} DeleteMember
GET /members/{id} GetMember
POST /datasources/s3 DescribeBuckets bq
GET /jobs/{jobId} DescribeClassificationJob
PATCH /jobs/{jobId} UpdateClassificationJob b
GET /admin/configuration DescribeOrganizationConfiguration
PATCH /admin/configuration UpdateOrganizationConfiguration b
DELETE /macie DisableMacie
POST /macie EnableMacie b
GET /macie GetMacieSession
PATCH /macie UpdateMacieSession b
DELETE /admin#adminAccountId DisableOrganizationAdminAccount q
POST /administrator/disassociate DisassociateFromAdministratorAccount
POST /master/disassociate DisassociateFromMasterAccount
POST /members/disassociate/{id} DisassociateMember
POST /admin EnableOrganizationAdminAccount b
GET /admin ListOrganizationAdminAccounts q
GET /administrator GetAdministratorAccount
GET /automated-discovery/configuration GetAutomatedDiscoveryConfiguration
PUT /automated-discovery/configuration UpdateAutomatedDiscoveryConfiguration b
POST /datasources/s3/statistics GetBucketStatistics b
GET /classification-export-configuration GetClassificationExportConfiguration
PUT /classification-export-configuration PutClassificationExportConfiguration b
GET /classification-scopes/{id} GetClassificationScope
PATCH /classification-scopes/{id} UpdateClassificationScope b
POST /findings/statistics GetFindingStatistics b
POST /findings/describe GetFindings b
GET /findings-publication-configuration GetFindingsPublicationConfiguration
PUT /findings-publication-configuration PutFindingsPublicationConfiguration b
GET /invitations/count GetInvitationsCount
GET /master GetMasterAccount
GET /resource-profiles#resourceArn GetResourceProfile q
PATCH /resource-profiles#resourceArn UpdateResourceProfile bq
GET /reveal-configuration GetRevealConfiguration
PUT /reveal-configuration UpdateRevealConfiguration b
GET /findings/{findingId}/reveal GetSensitiveDataOccurrences
GET /findings/{findingId}/reveal/availability GetSensitiveDataOccurrencesAvailability
GET /templates/sensitivity-inspections/{id} GetSensitivityInspectionTemplate
PUT /templates/sensitivity-inspections/{id} UpdateSensitivityInspectionTemplate b
POST /usage/statistics GetUsageStatistics bq
GET /usage GetUsageTotals q
POST /jobs/list ListClassificationJobs bq
GET /classification-scopes ListClassificationScopes q
POST /custom-data-identifiers/list ListCustomDataIdentifiers bq
POST /findings ListFindings bq
POST /managed-data-identifiers/list ListManagedDataIdentifiers bq
GET /resource-profiles/artifacts#resourceArn ListResourceProfileArtifacts q
GET /resource-profiles/detections#resourceArn ListResourceProfileDetections q
PATCH /resource-profiles/detections#resourceArn UpdateResourceProfileDetections bq
GET /templates/sensitivity-inspections ListSensitivityInspectionTemplates q
GET /tags/{resourceArn} ListTagsForResource
POST /tags/{resourceArn} TagResource b
POST /datasources/search-resources SearchResources bq
POST /custom-data-identifiers/test TestCustomDataIdentifier b
DELETE /tags/{resourceArn}#tagKeys UntagResource q
PATCH /macie/members/{id} UpdateMemberSession b`;

function parseRow(row: string): Endpoint {
  const [method = "", path = "", token = "", flags = ""] = row.split(" ");
  const operationId = token;
  return {
    method,
    path,
    operationId,
    name: `${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}`,
    body: flags.includes("b"),
    query: flags.includes("q"),
  };
}

/** Every operation of the API, in OpenAPI document order. */
export const ENDPOINTS: readonly Endpoint[] = TABLE.split("\n").map(parseRow);

/** Path placeholder names of an endpoint template (fragment markers included). */
export function paramNames(pathTemplate: string): readonly string[] {
  const [target = pathTemplate, ...fragments] = pathTemplate.split("#");
  const names: string[] = [];
  for (const match of target.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  for (const fragment of fragments) {
    if (fragment.length > 0 && !names.includes(fragment)) {
      names.push(fragment);
    }
  }
  return names;
}
