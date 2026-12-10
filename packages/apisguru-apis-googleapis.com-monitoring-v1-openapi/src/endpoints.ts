/**
 * Endpoint manifest for the Cloud Monitoring API (v1), generated from
 * `specs/valid/apisguru-apis-googleapis.com-monitoring-v1-openapi.json`.
 *
 * Every `(METHOD, path)` pair declared by the OpenAPI document is listed here
 * exactly once, so consumers can verify 100% endpoint parity at runtime.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/v1/locations/global/metricsScopes:listMetricsScopesByMonitoredProject",
    operationId: "monitoring.locations.global.metricsScopes.listMetricsScopesByMonitoredProject",
  },
  { method: "DELETE", path: "/v1/{name}", operationId: "monitoring.projects.dashboards.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "monitoring.projects.dashboards.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "monitoring.projects.dashboards.patch" },
  {
    method: "GET",
    path: "/v1/{name}/location/{location}/prometheus/api/v1/label/{label}/values",
    operationId: "monitoring.projects.location.prometheus.api.v1.label.values",
  },
  {
    method: "POST",
    path: "/v1/{name}/location/{location}/prometheus/api/v1/labels",
    operationId: "monitoring.projects.location.prometheus.api.v1.labels",
  },
  {
    method: "GET",
    path: "/v1/{name}/location/{location}/prometheus/api/v1/metadata",
    operationId: "monitoring.projects.location.prometheus.api.v1.metadata.list",
  },
  {
    method: "POST",
    path: "/v1/{name}/location/{location}/prometheus/api/v1/query",
    operationId: "monitoring.projects.location.prometheus.api.v1.query",
  },
  {
    method: "POST",
    path: "/v1/{name}/location/{location}/prometheus/api/v1/query_exemplars",
    operationId: "monitoring.projects.location.prometheus.api.v1.query_exemplars",
  },
  {
    method: "POST",
    path: "/v1/{name}/location/{location}/prometheus/api/v1/query_range",
    operationId: "monitoring.projects.location.prometheus.api.v1.query_range",
  },
  {
    method: "POST",
    path: "/v1/{name}/location/{location}/prometheus/api/v1/series",
    operationId: "monitoring.projects.location.prometheus.api.v1.series",
  },
  { method: "GET", path: "/v1/{parent}/dashboards", operationId: "monitoring.projects.dashboards.list" },
  { method: "POST", path: "/v1/{parent}/dashboards", operationId: "monitoring.projects.dashboards.create" },
  {
    method: "POST",
    path: "/v1/{parent}/projects",
    operationId: "monitoring.locations.global.metricsScopes.projects.create",
  },
];

/** Look up an endpoint by operation id. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
}
