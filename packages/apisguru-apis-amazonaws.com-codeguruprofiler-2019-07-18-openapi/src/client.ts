/**
 * Zero-dependency TypeScript SDK for the Amazon CodeGuru Profiler API
 * (2019-07-18).
 *
 * Every operation of the specification is one row of the route table, and the
 * table, the transport, the typed endpoint surface and the URL guards live in
 * `@factory/core/kits/.../` so this package keeps no duplicated code. Uses only
 * Web Standards: fetch, URL, URLSearchParams, Headers and AbortController.
 */
export {
  CodeGuruProfilerApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  createClient,
  parseBody,
  redactSecrets,
  serviceHost,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi/client";
export { CodeGuruProfilerClient } from "@factory/core/kits/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi/client";
export { ROUTE_ROWS, methodName, pathNames } from "@factory/core/kits/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi/routes";
export type {
  CodeGuruProfilerClientConfig,
  QueryParams,
  QueryValue,
  SdkEndpoint,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi/client";
export type { Row } from "@factory/core/kits/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi/routes";
export type * from "@factory/core/kits/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi/models";
