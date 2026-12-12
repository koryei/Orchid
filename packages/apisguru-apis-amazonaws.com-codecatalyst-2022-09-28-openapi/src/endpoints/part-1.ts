/**
 * Operation table of the Amazon CodeCatalyst API, part 1 of 2.
 *
 * One row per OpenAPI operation: `"<METHOD> <path> <operationId>"`, followed by
 * `body` when the operation accepts a JSON request body and by `?name,name`
 * when it accepts query parameters.
 */
export const OPERATION_ROWS_PART_1: readonly string[] = [
  "PUT /v1/accessTokens CreateAccessToken body",
  "POST /v1/accessTokens ListAccessTokens body",
  "DELETE /v1/accessTokens/{id} DeleteAccessToken",
  "PUT /v1/spaces/{spaceName}/projects CreateProject body",
  "POST /v1/spaces/{spaceName}/projects ListProjects body",
  "DELETE /v1/spaces/{spaceName}/projects/{name} DeleteProject",
  "GET /v1/spaces/{spaceName}/projects/{name} GetProject",
  "PATCH /v1/spaces/{spaceName}/projects/{name} UpdateProject body",
  "DELETE /v1/spaces/{name} DeleteSpace",
  "GET /v1/spaces/{name} GetSpace",
  "PATCH /v1/spaces/{name} UpdateSpace body",
  "POST /v1/spaces ListSpaces body",
  "GET /v1/spaces/{spaceName}/subscription GetSubscription",
  "GET /userDetails GetUserDetails ?id,userName",
  "GET /session VerifySession",
  "PUT /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments CreateDevEnvironment body",
  "POST /v1/spaces/{spaceName}/projects/{projectName}/devEnvironments ListDevEnvironments body",
];
