/**
 * Route table of the Microcks SDK.
 *
 * Kept in its own module so the client stays a thin dispatcher: each endpoint
 * literal is written exactly once, and `SDK_ENDPOINTS` is projected from it.
 */

/** `[method, path, operationId]` of one operation. Index = route id used by the client. */
export type Route = readonly [method: string, path: string, operationId: string];

/** Every operation of the OpenAPI document (44), in the order of the client methods. */
export const ROUTES: readonly Route[] = [
  ["POST", "/artifact/upload", "uploadArtifact"],
  ["GET", "/export", "exportSnapshot"],
  ["GET", "/features/config", "GetFeaturesConfiguration"],
  ["POST", "/import", "importSnapshot"],
  ["GET", "/jobs", "GetImportJobs"],
  ["POST", "/jobs", "CreateImportJob"],
  ["GET", "/jobs/count", "GetImportJobCounter"],
  ["DELETE", "/jobs/{id}", "DeleteImportJob"],
  ["GET", "/jobs/{id}", "GetImportJob"],
  ["POST", "/jobs/{id}", "UpdateImportJob"],
  ["PUT", "/jobs/{id}/activate", "ActivateImportJob"],
  ["PUT", "/jobs/{id}/start", "StartImportJob"],
  ["PUT", "/jobs/{id}/stop", "StopImportJob"],
  ["GET", "/keycloak/config", "GetKeycloakConfig"],
  ["GET", "/metrics/conformance/aggregate", "GetConformanceMetricsAggregation"],
  ["GET", "/metrics/conformance/service/{serviceId}", "GetServiceTestConformanceMetric"],
  ["GET", "/metrics/invocations/global", "GetAggregatedInvocationsStats"],
  ["GET", "/metrics/invocations/global/latest", "GetLatestAggregatedInvocationsStats"],
  ["GET", "/metrics/invocations/top", "GetTopIvnocationsStatsByDay"],
  ["GET", "/metrics/invocations/{serviceName}/{serviceVersion}", "GetInvocationStatsByService"],
  ["GET", "/metrics/tests/latest", "GetLatestTestResults"],
  ["GET", "/resources/service/{serviceId}", "GetResourcesByService"],
  ["GET", "/resources/{name}", "GetResource"],
  ["GET", "/secrets", "GetSecrets"],
  ["POST", "/secrets", "CreateSecret"],
  ["GET", "/secrets/count", "GetSecretsCounter"],
  ["DELETE", "/secrets/{id}", "DeleteSecret"],
  ["GET", "/secrets/{id}", "GetSecret"],
  ["PUT", "/secrets/{id}", "UpdateSecret"],
  ["GET", "/services", "GetServices"],
  ["GET", "/services/count", "GetServicesCounter"],
  ["GET", "/services/labels", "GetServicesLabels"],
  ["GET", "/services/search", "SearchServices"],
  ["DELETE", "/services/{id}", "DeleteService"],
  ["GET", "/services/{id}", "GetService"],
  ["PUT", "/services/{id}/metadata", "UpdateServiceMetadata"],
  ["PUT", "/services/{id}/operation", "OverrideServiceOperation"],
  ["POST", "/tests", "CreateTest"],
  ["GET", "/tests/service/{serviceId}", "GetTestResultsByService"],
  ["GET", "/tests/service/{serviceId}/count", "GetTestResultsByServiceCounter"],
  ["GET", "/tests/{id}", "GetTestResult"],
  ["GET", "/tests/{id}/events/{testCaseId}", "GetEventsByTestCase"],
  ["GET", "/tests/{id}/messages/{testCaseId}", "GetMessagesByTestCase"],
  ["POST", "/tests/{id}/testCaseResult", "ReportTestCaseResult"],
];
