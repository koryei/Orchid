/**
 * Endpoint manifest for the Google Cloud Run Admin API v1, generated from
 * `specs/valid/apisguru-apis-googleapis.com-run-v1-openapi.json`.
 *
 * Every `(METHOD, path)` pair of the OpenAPI document is listed exactly once,
 * together with its `operationId`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact table rows: `[method, path, operationId]`. */
const TABLE: readonly (readonly [string, string, string])[] = [
  ["DELETE", "/apis/domains.cloudrun.com/v1/{name}", "run.namespaces.domainmappings.delete"],
  ["GET", "/apis/domains.cloudrun.com/v1/{name}", "run.namespaces.domainmappings.get"],
  ["GET", "/apis/domains.cloudrun.com/v1/{parent}/authorizeddomains", "run.namespaces.authorizeddomains.list"],
  ["GET", "/apis/domains.cloudrun.com/v1/{parent}/domainmappings", "run.namespaces.domainmappings.list"],
  ["POST", "/apis/domains.cloudrun.com/v1/{parent}/domainmappings", "run.namespaces.domainmappings.create"],
  ["DELETE", "/apis/run.googleapis.com/v1/{name}", "run.namespaces.jobs.delete"],
  ["GET", "/apis/run.googleapis.com/v1/{name}", "run.namespaces.tasks.get"],
  ["PUT", "/apis/run.googleapis.com/v1/{name}", "run.namespaces.jobs.replaceJob"],
  ["POST", "/apis/run.googleapis.com/v1/{name}:cancel", "run.namespaces.executions.cancel"],
  ["POST", "/apis/run.googleapis.com/v1/{name}:run", "run.namespaces.jobs.run"],
  ["GET", "/apis/run.googleapis.com/v1/{parent}/executions", "run.namespaces.executions.list"],
  ["GET", "/apis/run.googleapis.com/v1/{parent}/jobs", "run.namespaces.jobs.list"],
  ["POST", "/apis/run.googleapis.com/v1/{parent}/jobs", "run.namespaces.jobs.create"],
  ["GET", "/apis/run.googleapis.com/v1/{parent}/tasks", "run.namespaces.tasks.list"],
  ["DELETE", "/apis/serving.knative.dev/v1/{name}", "run.namespaces.services.delete"],
  ["GET", "/apis/serving.knative.dev/v1/{name}", "run.namespaces.services.get"],
  ["PUT", "/apis/serving.knative.dev/v1/{name}", "run.namespaces.services.replaceService"],
  ["GET", "/apis/serving.knative.dev/v1/{parent}/configurations", "run.namespaces.configurations.list"],
  ["GET", "/apis/serving.knative.dev/v1/{parent}/revisions", "run.namespaces.revisions.list"],
  ["GET", "/apis/serving.knative.dev/v1/{parent}/routes", "run.namespaces.routes.list"],
  ["GET", "/apis/serving.knative.dev/v1/{parent}/services", "run.namespaces.services.list"],
  ["POST", "/apis/serving.knative.dev/v1/{parent}/services", "run.namespaces.services.create"],
  ["DELETE", "/v1/{name}", "run.projects.locations.services.delete"],
  ["GET", "/v1/{name}", "run.projects.locations.services.get"],
  ["PUT", "/v1/{name}", "run.projects.locations.services.replaceService"],
  ["GET", "/v1/{name}/locations", "run.projects.locations.list"],
  ["GET", "/v1/{name}/operations", "run.projects.locations.operations.list"],
  ["POST", "/v1/{name}:wait", "run.projects.locations.operations.wait"],
  ["GET", "/v1/{parent}/authorizeddomains", "run.projects.locations.authorizeddomains.list"],
  ["GET", "/v1/{parent}/configurations", "run.projects.locations.configurations.list"],
  ["GET", "/v1/{parent}/domainmappings", "run.projects.locations.domainmappings.list"],
  ["POST", "/v1/{parent}/domainmappings", "run.projects.locations.domainmappings.create"],
  ["GET", "/v1/{parent}/revisions", "run.projects.locations.revisions.list"],
  ["GET", "/v1/{parent}/routes", "run.projects.locations.routes.list"],
  ["GET", "/v1/{parent}/services", "run.projects.locations.services.list"],
  ["POST", "/v1/{parent}/services", "run.projects.locations.services.create"],
  ["GET", "/v1/{resource}:getIamPolicy", "run.projects.locations.services.getIamPolicy"],
  ["POST", "/v1/{resource}:setIamPolicy", "run.projects.locations.services.setIamPolicy"],
  ["POST", "/v1/{resource}:testIamPermissions", "run.projects.locations.services.testIamPermissions"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
