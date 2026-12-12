/**
 * Operation table of the Amazon CodeCatalyst API, part 2 of 2.
 *
 * One row per OpenAPI operation: `"<METHOD> <path> <operationId>"`, followed by
 * `body` when the operation accepts a JSON request body and by `?name,name`
 * when it accepts query parameters.
 */
export const OPERATION_ROWS_PART_2: readonly string[] = [
  "DELETE /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id} DeleteDevEnvironment",
  "GET /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id} GetDevEnvironment",
  "PATCH /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id} UpdateDevEnvironment body",
  "POST /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{devEnvironmentId}/sessions ListDevEnvironmentSessions body",
  "PUT /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/start StartDevEnvironment body",
  "PUT /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/session StartDevEnvironmentSession body",
  "PUT /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/stop StopDevEnvironment",
  "DELETE /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/session/{sessionId} StopDevEnvironmentSession",
  "PUT /v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name} CreateSourceRepository body",
  "DELETE /v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name} DeleteSourceRepository",
  "GET /v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name} GetSourceRepository",
  "GET /v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{sourceRepositoryName}/cloneUrls GetSourceRepositoryCloneUrls",
  "PUT /v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{sourceRepositoryName}/branches/{name} CreateSourceRepositoryBranch body",
  "POST /v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories ListSourceRepositories body",
  "POST /v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{sourceRepositoryName}/branches ListSourceRepositoryBranches body",
  "POST /v1/spaces/{spaceName}/eventLogs ListEventLogs body",
];
