/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Shared path fragments. Every OpenAPI path of this document is a
 * concatenation of these pieces, so each long segment is stored once.
 */
const API = "/providers/Microsoft.PolicyInsights/policyStates/";
const SUB = "/subscriptions/{subscriptionId}";
const MG = "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}";
const AZ = "/providers/{authorizationNamespace}";
const RG = "/resourceGroups/{resourceGroupName}";
const RG_LC = "/resourcegroups/{resourceGroupName}";
const Q = "{policyStatesResource}/queryResults";
const S = "{policyStatesSummaryResource}/summarize";
const TRIGGER = "latest/triggerEvaluation";

function e(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

/**
 * Operation table: one row per `(METHOD, path)` of the OpenAPI document.
 * The SDK manifest, the typed methods and the MCP tool catalogue are all
 * derived from this single source of truth.
 */
export const OPS = {
  operations: e("GET", "/providers/Microsoft.PolicyInsights/operations", "Operations_List"),
  mgQuery: e("POST", MG + API + Q, "PolicyStates_ListQueryResultsForManagementGroup"),
  mgSummary: e("POST", MG + API + S, "PolicyStates_SummarizeForManagementGroup"),
  subTrigger: e("POST", SUB + API + TRIGGER, "PolicyStates_TriggerSubscriptionEvaluation"),
  subQuery: e("POST", SUB + API + Q, "PolicyStates_ListQueryResultsForSubscription"),
  subSummary: e("POST", SUB + API + S, "PolicyStates_SummarizeForSubscription"),
  subAssignmentQuery: e(
    "POST",
    SUB + AZ + "/policyAssignments/{policyAssignmentName}" + API + Q,
    "PolicyStates_ListQueryResultsForSubscriptionLevelPolicyAssignment"
  ),
  subAssignmentSummary: e(
    "POST",
    SUB + AZ + "/policyAssignments/{policyAssignmentName}" + API + S,
    "PolicyStates_SummarizeForSubscriptionLevelPolicyAssignment"
  ),
  definitionQuery: e(
    "POST",
    SUB + AZ + "/policyDefinitions/{policyDefinitionName}" + API + Q,
    "PolicyStates_ListQueryResultsForPolicyDefinition"
  ),
  definitionSummary: e(
    "POST",
    SUB + AZ + "/policyDefinitions/{policyDefinitionName}" + API + S,
    "PolicyStates_SummarizeForPolicyDefinition"
  ),
  setQuery: e(
    "POST",
    SUB + AZ + "/policySetDefinitions/{policySetDefinitionName}" + API + Q,
    "PolicyStates_ListQueryResultsForPolicySetDefinition"
  ),
  setSummary: e(
    "POST",
    SUB + AZ + "/policySetDefinitions/{policySetDefinitionName}" + API + S,
    "PolicyStates_SummarizeForPolicySetDefinition"
  ),
  rgTrigger: e("POST", SUB + RG + API + TRIGGER, "PolicyStates_TriggerResourceGroupEvaluation"),
  rgQuery: e("POST", SUB + RG + API + Q, "PolicyStates_ListQueryResultsForResourceGroup"),
  rgSummary: e("POST", SUB + RG + API + S, "PolicyStates_SummarizeForResourceGroup"),
  rgAssignmentQuery: e(
    "POST",
    SUB + RG_LC + AZ + "/policyAssignments/{policyAssignmentName}" + API + Q,
    "PolicyStates_ListQueryResultsForResourceGroupLevelPolicyAssignment"
  ),
  rgAssignmentSummary: e(
    "POST",
    SUB + RG_LC + AZ + "/policyAssignments/{policyAssignmentName}" + API + S,
    "PolicyStates_SummarizeForResourceGroupLevelPolicyAssignment"
  ),
  resourceQuery: e("POST", "/{resourceId}" + API + Q, "PolicyStates_ListQueryResultsForResource"),
  resourceSummary: e("POST", "/{resourceId}" + API + S, "PolicyStates_SummarizeForResource"),
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.values(OPS);
