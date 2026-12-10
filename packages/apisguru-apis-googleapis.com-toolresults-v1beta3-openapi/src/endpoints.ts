/**
 * Endpoint manifest for the Cloud Tool Results API (v1beta3), derived from
 * `specs/valid/apisguru-apis-googleapis.com-toolresults-v1beta3-openapi.json`.
 *
 * Paths are shared through prefix constants so the full manifest stays small
 * enough for the gzipped bundle budget.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE = "/toolresults/v1beta3";
const HISTORIES = `${BASE}/projects/{projectId}/histories`;
const EXECUTIONS = `${HISTORIES}/{historyId}/executions`;
const STEPS = `${EXECUTIONS}/{executionId}/steps`;
const SERIES = `${STEPS}/{stepId}/perfSampleSeries`;

const TABLE: readonly (readonly [string, string, string])[] = [
  ["GET", HISTORIES, "toolresults.projects.histories.list"],
  ["POST", HISTORIES, "toolresults.projects.histories.create"],
  ["GET", `${HISTORIES}/{historyId}`, "toolresults.projects.histories.get"],
  ["GET", EXECUTIONS, "toolresults.projects.histories.executions.list"],
  ["POST", EXECUTIONS, "toolresults.projects.histories.executions.create"],
  ["GET", `${EXECUTIONS}/{executionId}`, "toolresults.projects.histories.executions.get"],
  ["PATCH", `${EXECUTIONS}/{executionId}`, "toolresults.projects.histories.executions.patch"],
  ["GET", `${EXECUTIONS}/{executionId}/clusters`, "toolresults.projects.histories.executions.clusters.list"],
  ["GET", `${EXECUTIONS}/{executionId}/clusters/{clusterId}`, "toolresults.projects.histories.executions.clusters.get"],
  ["GET", `${EXECUTIONS}/{executionId}/environments`, "toolresults.projects.histories.executions.environments.list"],
  ["GET", `${EXECUTIONS}/{executionId}/environments/{environmentId}`, "toolresults.projects.histories.executions.environments.get"],
  ["GET", STEPS, "toolresults.projects.histories.executions.steps.list"],
  ["POST", STEPS, "toolresults.projects.histories.executions.steps.create"],
  ["GET", `${STEPS}/{stepId}`, "toolresults.projects.histories.executions.steps.get"],
  ["PATCH", `${STEPS}/{stepId}`, "toolresults.projects.histories.executions.steps.patch"],
  ["GET", `${STEPS}/{stepId}/perfMetricsSummary`, "toolresults.projects.histories.executions.steps.getPerfMetricsSummary"],
  ["POST", `${STEPS}/{stepId}/perfMetricsSummary`, "toolresults.projects.histories.executions.steps.perfMetricsSummary.create"],
  ["GET", SERIES, "toolresults.projects.histories.executions.steps.perfSampleSeries.list"],
  ["POST", SERIES, "toolresults.projects.histories.executions.steps.perfSampleSeries.create"],
  ["GET", `${SERIES}/{sampleSeriesId}`, "toolresults.projects.histories.executions.steps.perfSampleSeries.get"],
  ["GET", `${SERIES}/{sampleSeriesId}/samples`, "toolresults.projects.histories.executions.steps.perfSampleSeries.samples.list"],
  ["POST", `${SERIES}/{sampleSeriesId}/samples:batchCreate`, "toolresults.projects.histories.executions.steps.perfSampleSeries.samples.batchCreate"],
  ["GET", `${STEPS}/{stepId}/testCases`, "toolresults.projects.histories.executions.steps.testCases.list"],
  ["GET", `${STEPS}/{stepId}/testCases/{testCaseId}`, "toolresults.projects.histories.executions.steps.testCases.get"],
  ["GET", `${STEPS}/{stepId}/thumbnails`, "toolresults.projects.histories.executions.steps.thumbnails.list"],
  ["POST", `${STEPS}/{stepId}:publishXunitXmlFiles`, "toolresults.projects.histories.executions.steps.publishXunitXmlFiles"],
  ["GET", `${BASE}/projects/{projectId}/settings`, "toolresults.projects.getSettings"],
  ["POST", `${BASE}/projects/{projectId}:initializeSettings`, "toolresults.projects.initializeSettings"],
  ["GET", `${BASE}/{name}:accessibilityClusters`, "toolresults.projects.histories.executions.steps.accessibilityClusters"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
