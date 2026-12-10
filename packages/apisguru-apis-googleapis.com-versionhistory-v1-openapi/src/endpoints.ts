/**
 * Endpoint manifest for the Version History API, generated from
 * `specs/valid/apisguru-apis-googleapis.com-versionhistory-v1-openapi.json`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/{parent}/channels", operationId: "versionhistory.platforms.channels.list" },
  { method: "GET", path: "/v1/{parent}/platforms", operationId: "versionhistory.platforms.list" },
  { method: "GET", path: "/v1/{parent}/releases", operationId: "versionhistory.platforms.channels.versions.releases.list" },
  { method: "GET", path: "/v1/{parent}/versions", operationId: "versionhistory.platforms.channels.versions.list" },
];
