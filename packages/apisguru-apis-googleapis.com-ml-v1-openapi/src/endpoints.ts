/**
 * Endpoint manifest for the AI Platform Training & Prediction API (v1),
 * generated from `specs/valid/apisguru-apis-googleapis.com-ml-v1-openapi.json`.
 *
 * Every `(METHOD, path)` pair of the OpenAPI document is listed exactly once.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact `[method, path, operationId]` table mirroring the OpenAPI document. */
const RAW: readonly (readonly [string, string, string])[] = [
  ["DELETE", "/v1/{name}", "ml.projects.models.versions.delete"],
  ["GET", "/v1/{name}", "ml.projects.operations.get"],
  ["PATCH", "/v1/{name}", "ml.projects.models.versions.patch"],
  ["GET", "/v1/{name}/operations", "ml.projects.operations.list"],
  ["POST", "/v1/{name}:addMeasurement", "ml.projects.locations.studies.trials.addMeasurement"],
  ["POST", "/v1/{name}:cancel", "ml.projects.operations.cancel"],
  ["POST", "/v1/{name}:checkEarlyStoppingState", "ml.projects.locations.studies.trials.checkEarlyStoppingState"],
  ["POST", "/v1/{name}:complete", "ml.projects.locations.studies.trials.complete"],
  ["POST", "/v1/{name}:explain", "ml.projects.explain"],
  ["GET", "/v1/{name}:getConfig", "ml.projects.getConfig"],
  ["POST", "/v1/{name}:predict", "ml.projects.predict"],
  ["POST", "/v1/{name}:setDefault", "ml.projects.models.versions.setDefault"],
  ["POST", "/v1/{name}:stop", "ml.projects.locations.studies.trials.stop"],
  ["GET", "/v1/{parent}/jobs", "ml.projects.jobs.list"],
  ["POST", "/v1/{parent}/jobs", "ml.projects.jobs.create"],
  ["GET", "/v1/{parent}/locations", "ml.projects.locations.list"],
  ["GET", "/v1/{parent}/models", "ml.projects.models.list"],
  ["POST", "/v1/{parent}/models", "ml.projects.models.create"],
  ["GET", "/v1/{parent}/studies", "ml.projects.locations.studies.list"],
  ["POST", "/v1/{parent}/studies", "ml.projects.locations.studies.create"],
  ["GET", "/v1/{parent}/trials", "ml.projects.locations.studies.trials.list"],
  ["POST", "/v1/{parent}/trials", "ml.projects.locations.studies.trials.create"],
  ["POST", "/v1/{parent}/trials:listOptimalTrials", "ml.projects.locations.studies.trials.listOptimalTrials"],
  ["POST", "/v1/{parent}/trials:suggest", "ml.projects.locations.studies.trials.suggest"],
  ["GET", "/v1/{parent}/versions", "ml.projects.models.versions.list"],
  ["POST", "/v1/{parent}/versions", "ml.projects.models.versions.create"],
  ["GET", "/v1/{resource}:getIamPolicy", "ml.projects.models.getIamPolicy"],
  ["POST", "/v1/{resource}:setIamPolicy", "ml.projects.models.setIamPolicy"],
  ["POST", "/v1/{resource}:testIamPermissions", "ml.projects.models.testIamPermissions"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = RAW.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
