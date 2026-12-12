/**
 * Zero-dependency TypeScript SDK for Amazon WorkSpaces (2015-04-08).
 *
 * The transport, operation table and hardening live in `@factory/core`; this
 * module re-exports them as the package's public client surface.
 */
import {
  WorkspacesClient,
  WorkspacesApiError,
  createClient,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  operationPath,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/transport";
import {
  OPERATION_IDS,
  QUERY_OPERATION_IDS,
  SERVICE_TARGET_PREFIX,
  operationEndpoints,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/operations";
import "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/hardened";
import type { EndpointSpec } from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/requests";

export {
  WorkspacesClient,
  WorkspacesApiError,
  createClient,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATION_IDS,
  QUERY_OPERATION_IDS,
  SERVICE_TARGET_PREFIX,
  operationPath,
};

export { appendQuery } from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/query";
export { resolveSameOrigin } from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/url";

export type {
  JsonObject,
  RequestOptions,
  WorkspacesClientConfig,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/transport";

export type { OperationId } from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/operations";

export type * from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/requests";
export type * from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/wire";

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = operationEndpoints();
