/**
 * Endpoint manifest for the Cloud OS Login API (v1alpha), generated from
 * `specs/valid/apisguru-apis-googleapis.com-oslogin-v1alpha-openapi.json`.
 *
 * Every `(METHOD, path)` pair of the OpenAPI document appears exactly once, so
 * `SDK_ENDPOINTS.length` equals the number of operations in the specification.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  /** Upper-case HTTP method. */
  readonly method: string;
  /** Path template exactly as written in the OpenAPI document. */
  readonly path: string;
  /** `operationId` of the operation. */
  readonly operationId: string;
  /** Query parameter names accepted by the operation. */
  readonly query?: readonly string[];
  /** Whether the operation accepts a JSON request body. */
  readonly body?: boolean;
}

/** API root taken from the `servers` entry of the OpenAPI document. */
export const BASE_URL = "https://oslogin.googleapis.com";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: "/v1alpha/{name}",
    operationId: "oslogin.users.sshPublicKeys.delete",
    query: ["operatingSystemType"],
  },
  {
    method: "GET",
    path: "/v1alpha/{name}",
    operationId: "oslogin.users.sshPublicKeys.get",
  },
  {
    method: "PATCH",
    path: "/v1alpha/{name}",
    operationId: "oslogin.users.sshPublicKeys.patch",
    query: ["updateMask"],
    body: true,
  },
  {
    method: "GET",
    path: "/v1alpha/{name}/loginProfile",
    operationId: "oslogin.users.getLoginProfile",
    query: ["operatingSystemType", "projectId", "systemId", "view"],
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/sshPublicKeys",
    operationId: "oslogin.users.sshPublicKeys.create",
    body: true,
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}:importSshPublicKey",
    operationId: "oslogin.users.importSshPublicKey",
    query: ["projectId", "regions", "view"],
    body: true,
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}:signSshPublicKey",
    operationId: "oslogin.users.projects.zones.signSshPublicKey",
    body: true,
  },
];

/** Operation ids of the manifest as a union type. */
export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

/** Look up a single endpoint by operation id. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
}
