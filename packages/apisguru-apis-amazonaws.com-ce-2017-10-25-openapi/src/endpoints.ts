/**
 * The endpoint table of AWS Cost Explorer Service (2017-10-25).
 *
 * Every operation of this API is a POST to the same URL with an
 * `X-Amz-Target` selector in the fragment, so one row is just an operation id.
 * The SDK endpoint manifest and the MCP tool surface are both derived from
 * this table instead of being written out per endpoint.
 */
import type { EndpointSpec } from "@factory/core/kits/apisguru-apis-amazonaws.com-ce-2017-10-25-openapi/cost-explorer";

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_ROWS = [
  "CreateAnomalyMonitor",
  "CreateAnomalySubscription",
  "CreateCostCategoryDefinition",
  "DeleteAnomalyMonitor",
  "DeleteAnomalySubscription",
  "DeleteCostCategoryDefinition",
  "DescribeCostCategoryDefinition",
  "GetAnomalies",
  "GetAnomalyMonitors",
  "GetAnomalySubscriptions",
  "GetCostAndUsage",
  "GetCostAndUsageWithResources",
  "GetCostCategories",
  "GetCostForecast",
  "GetDimensionValues",
  "GetReservationCoverage",
  "GetReservationPurchaseRecommendation",
  "GetReservationUtilization",
  "GetRightsizingRecommendation",
  "GetSavingsPlanPurchaseRecommendationDetails",
  "GetSavingsPlansCoverage",
  "GetSavingsPlansPurchaseRecommendation",
  "GetSavingsPlansUtilization",
  "GetSavingsPlansUtilizationDetails",
  "GetTags",
  "GetUsageForecast",
  "ListCostAllocationTags",
  "ListCostCategoryDefinitions",
  "ListSavingsPlansPurchaseRecommendationGeneration",
  "ListTagsForResource",
  "ProvideAnomalyFeedback",
  "StartSavingsPlansPurchaseRecommendationGeneration",
  "TagResource",
  "UntagResource",
  "UpdateAnomalyMonitor",
  "UpdateAnomalySubscription",
  "UpdateCostAllocationTagsStatus",
  "UpdateCostCategoryDefinition",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_ROWS)[number];

/** Every operation id. */
export const OPERATION_IDS: readonly OperationId[] = OPERATION_ROWS;

/** Operations whose pagination parameters travel in the query string. */
export const PAGINATED: ReadonlySet<OperationId> = new Set<OperationId>([
  "GetSavingsPlansCoverage",
  "GetSavingsPlansUtilizationDetails",
  "ListCostAllocationTags",
  "ListCostCategoryDefinitions",
]);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=AWSInsightsIndexService.${operationId}`,
  operationId,
}));

/** camelCase SDK method name of an operation id. */
export function methodName(operationId: OperationId): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}
