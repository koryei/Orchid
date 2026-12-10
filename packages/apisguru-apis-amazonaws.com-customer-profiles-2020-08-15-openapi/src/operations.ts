/**
 * Operation table for Amazon Connect Customer Profiles (2020-08-15).
 *
 * Each row mirrors exactly one (METHOD, path) pair of the OpenAPI document.
 * Path parameters are derived from the path template, query parameters are
 * listed per operation (a trailing `!` marks a required query parameter), and
 * the last flag records whether the operation accepts a JSON request body.
 */

/** HTTP methods used by the Customer Profiles REST API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

const TABLE = [
  ["AddProfileKey", "POST", "/domains/{DomainName}/profiles/keys", "", true],
  [
    "CreateCalculatedAttributeDefinition",
    "POST",
    "/domains/{DomainName}/calculated-attributes/{CalculatedAttributeName}",
    "",
    true,
  ],
  [
    "DeleteCalculatedAttributeDefinition",
    "DELETE",
    "/domains/{DomainName}/calculated-attributes/{CalculatedAttributeName}",
    "",
    false,
  ],
  [
    "GetCalculatedAttributeDefinition",
    "GET",
    "/domains/{DomainName}/calculated-attributes/{CalculatedAttributeName}",
    "",
    false,
  ],
  [
    "UpdateCalculatedAttributeDefinition",
    "PUT",
    "/domains/{DomainName}/calculated-attributes/{CalculatedAttributeName}",
    "",
    true,
  ],
  ["CreateDomain", "POST", "/domains/{DomainName}", "", true],
  ["DeleteDomain", "DELETE", "/domains/{DomainName}", "", false],
  ["GetDomain", "GET", "/domains/{DomainName}", "", false],
  ["UpdateDomain", "PUT", "/domains/{DomainName}", "", true],
  [
    "CreateEventStream",
    "POST",
    "/domains/{DomainName}/event-streams/{EventStreamName}",
    "",
    true,
  ],
  [
    "DeleteEventStream",
    "DELETE",
    "/domains/{DomainName}/event-streams/{EventStreamName}",
    "",
    false,
  ],
  ["GetEventStream", "GET", "/domains/{DomainName}/event-streams/{EventStreamName}", "", false],
  [
    "CreateIntegrationWorkflow",
    "POST",
    "/domains/{DomainName}/workflows/integrations",
    "",
    true,
  ],
  ["CreateProfile", "POST", "/domains/{DomainName}/profiles", "", true],
  ["UpdateProfile", "PUT", "/domains/{DomainName}/profiles", "", true],
  ["DeleteIntegration", "POST", "/domains/{DomainName}/integrations/delete", "", true],
  ["DeleteProfile", "POST", "/domains/{DomainName}/profiles/delete", "", true],
  ["DeleteProfileKey", "POST", "/domains/{DomainName}/profiles/keys/delete", "", true],
  ["DeleteProfileObject", "POST", "/domains/{DomainName}/profiles/objects/delete", "", true],
  [
    "DeleteProfileObjectType",
    "DELETE",
    "/domains/{DomainName}/object-types/{ObjectTypeName}",
    "",
    false,
  ],
  ["GetProfileObjectType", "GET", "/domains/{DomainName}/object-types/{ObjectTypeName}", "", false],
  ["PutProfileObjectType", "PUT", "/domains/{DomainName}/object-types/{ObjectTypeName}", "", true],
  ["DeleteWorkflow", "DELETE", "/domains/{DomainName}/workflows/{WorkflowId}", "", false],
  ["GetWorkflow", "GET", "/domains/{DomainName}/workflows/{WorkflowId}", "", false],
  [
    "GetAutoMergingPreview",
    "POST",
    "/domains/{DomainName}/identity-resolution-jobs/auto-merging-preview",
    "",
    true,
  ],
  [
    "GetCalculatedAttributeForProfile",
    "GET",
    "/domains/{DomainName}/profile/{ProfileId}/calculated-attributes/{CalculatedAttributeName}",
    "",
    false,
  ],
  [
    "GetIdentityResolutionJob",
    "GET",
    "/domains/{DomainName}/identity-resolution-jobs/{JobId}",
    "",
    false,
  ],
  ["GetIntegration", "POST", "/domains/{DomainName}/integrations", "", true],
  [
    "ListIntegrations",
    "GET",
    "/domains/{DomainName}/integrations",
    "next-token,max-results,include-hidden",
    false,
  ],
  ["PutIntegration", "PUT", "/domains/{DomainName}/integrations", "", true],
  ["GetMatches", "GET", "/domains/{DomainName}/matches", "next-token,max-results", false],
  ["GetSimilarProfiles", "POST", "/domains/{DomainName}/matches", "next-token,max-results", true],
  ["GetProfileObjectTypeTemplate", "GET", "/templates/{TemplateId}", "", false],
  [
    "GetWorkflowSteps",
    "GET",
    "/domains/{DomainName}/workflows/{WorkflowId}/steps",
    "next-token,max-results",
    false,
  ],
  [
    "ListAccountIntegrations",
    "POST",
    "/integrations",
    "next-token,max-results,include-hidden",
    true,
  ],
  [
    "ListCalculatedAttributeDefinitions",
    "GET",
    "/domains/{DomainName}/calculated-attributes",
    "next-token,max-results",
    false,
  ],
  [
    "ListCalculatedAttributesForProfile",
    "GET",
    "/domains/{DomainName}/profile/{ProfileId}/calculated-attributes",
    "next-token,max-results",
    false,
  ],
  ["ListDomains", "GET", "/domains", "next-token,max-results", false],
  [
    "ListEventStreams",
    "GET",
    "/domains/{DomainName}/event-streams",
    "next-token,max-results,MaxResults,NextToken",
    false,
  ],
  [
    "ListIdentityResolutionJobs",
    "GET",
    "/domains/{DomainName}/identity-resolution-jobs",
    "next-token,max-results",
    false,
  ],
  ["ListProfileObjectTypeTemplates", "GET", "/templates", "next-token,max-results", false],
  [
    "ListProfileObjectTypes",
    "GET",
    "/domains/{DomainName}/object-types",
    "next-token,max-results",
    false,
  ],
  [
    "ListProfileObjects",
    "POST",
    "/domains/{DomainName}/profiles/objects",
    "next-token,max-results",
    true,
  ],
  ["PutProfileObject", "PUT", "/domains/{DomainName}/profiles/objects", "", true],
  [
    "ListRuleBasedMatches",
    "GET",
    "/domains/{DomainName}/profiles/ruleBasedMatches",
    "next-token,max-results",
    false,
  ],
  ["ListTagsForResource", "GET", "/tags/{resourceArn}", "", false],
  ["TagResource", "POST", "/tags/{resourceArn}", "", true],
  ["ListWorkflows", "POST", "/domains/{DomainName}/workflows", "next-token,max-results", true],
  ["MergeProfiles", "POST", "/domains/{DomainName}/profiles/objects/merge", "", true],
  ["SearchProfiles", "POST", "/domains/{DomainName}/profiles/search", "next-token,max-results", true],
  ["UntagResource", "DELETE", "/tags/{resourceArn}#tagKeys", "tagKeys!", false],
] as const;

/** Identifier of one operation, for example `CreateDomain`. */
export type OperationId = (typeof TABLE)[number][0];

/** One (method, path, operationId) triple, as published by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Full description of one operation, including its parameters. */
export interface OperationSpec extends EndpointSpec {
  readonly operationId: OperationId;
  readonly pathParams: readonly string[];
  readonly queryParams: readonly string[];
  readonly requiredQueryParams: readonly string[];
  readonly hasBody: boolean;
}

function pathParamsOf(template: string): string[] {
  const head = template.split("#")[0] ?? template;
  return Array.from(head.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);
}

function queryParamsOf(csv: string): {
  queryParams: string[];
  requiredQueryParams: string[];
} {
  const queryParams: string[] = [];
  const requiredQueryParams: string[] = [];
  for (const raw of csv.split(",")) {
    const token = raw.trim();
    if (token.length === 0) {
      continue;
    }
    if (token.endsWith("!")) {
      const name = token.slice(0, -1);
      queryParams.push(name);
      requiredQueryParams.push(name);
    } else {
      queryParams.push(token);
    }
  }
  return { queryParams, requiredQueryParams };
}

/** Every operation of the OpenAPI document. */
export const OPERATIONS: readonly OperationSpec[] = TABLE.map(
  ([operationId, method, path, query, hasBody]) => ({
    operationId,
    method,
    path,
    pathParams: pathParamsOf(path),
    ...queryParamsOf(query),
    hasBody,
  }),
);

/** Every operation identifier, in table order. */
export const OPERATION_IDS: readonly OperationId[] = TABLE.map(([operationId]) => operationId);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = TABLE.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

/** Operations indexed by identifier. */
export const OPERATIONS_BY_ID: Record<string, OperationSpec> = Object.fromEntries(
  OPERATIONS.map((operation) => [operation.operationId, operation]),
);

/** Looks up an operation, throwing for unknown identifiers. */
export function operationFor(operationId: OperationId): OperationSpec {
  const operation = OPERATIONS_BY_ID[operationId];
  if (operation === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return operation;
}
