/**
 * Endpoint manifest of the Amazon Lookout for Equipment API (2020-12-15).
 *
 * Every operation of the AWS JSON API is a POST to the service root whose
 * `X-Amz-Target` fragment selects the operation, so one row is just the
 * operation id and its path is derived from it.
 */

/** Fragment prefix identifying the Lookout for Equipment service. */
export const SERVICE_TARGET_PREFIX = "AWSLookoutEquipmentFrontendService";

/** Path of one operation, e.g. `/#X-Amz-Target=...DescribeDataset`. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every operation of the OpenAPI document, in declaration order. */
export const OPERATION_IDS = [
  "CreateDataset",
  "CreateInferenceScheduler",
  "CreateLabel",
  "CreateLabelGroup",
  "CreateModel",
  "DeleteDataset",
  "DeleteInferenceScheduler",
  "DeleteLabel",
  "DeleteLabelGroup",
  "DeleteModel",
  "DeleteResourcePolicy",
  "DescribeDataIngestionJob",
  "DescribeDataset",
  "DescribeInferenceScheduler",
  "DescribeLabel",
  "DescribeLabelGroup",
  "DescribeModel",
  "DescribeModelVersion",
  "DescribeResourcePolicy",
  "ImportDataset",
  "ImportModelVersion",
  "ListDataIngestionJobs",
  "ListDatasets",
  "ListInferenceEvents",
  "ListInferenceExecutions",
  "ListInferenceSchedulers",
  "ListLabelGroups",
  "ListLabels",
  "ListModelVersions",
  "ListModels",
  "ListSensorStatistics",
  "ListTagsForResource",
  "PutResourcePolicy",
  "StartDataIngestionJob",
  "StartInferenceScheduler",
  "StopInferenceScheduler",
  "TagResource",
  "UntagResource",
  "UpdateActiveModelVersion",
  "UpdateInferenceScheduler",
  "UpdateLabelGroup",
] as const;

/** One operation id paired with the path it is dispatched to. */
export const ENDPOINT_ROWS = OPERATION_IDS.map((operationId) => ({
  operationId,
  path: operationPath(operationId),
}));

/** Operations whose pagination fields travel in the query string. */
export const PAGING_OPERATIONS: ReadonlySet<string> = new Set([
  "ListDataIngestionJobs",
  "ListDatasets",
  "ListInferenceEvents",
  "ListInferenceExecutions",
  "ListInferenceSchedulers",
  "ListLabelGroups",
  "ListLabels",
  "ListModelVersions",
  "ListModels",
  "ListSensorStatistics",
]);
