/**
 * Zero-dependency TypeScript SDK for the AWS Comprehend Medical API
 * (2018-10-30).
 *
 * The implementation lives in `@factory/core` so it can be shared with the
 * other generated AWS JSON packages; this module is the stable public entry
 * point of the package.
 */
export {
  ComprehendMedicalApiError,
  ComprehendMedicalClient,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  SERVICE_NAME,
  SERVICE_TARGET_PREFIX,
  appendQuery,
  createClient,
  encodePathParam,
  fillPath,
  resolveSameOrigin,
  signRequest,
  splitTemplate,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-comprehendmedical-2018-10-30-openapi/client";

export type {
  AwsCredentials,
  ComprehendMedicalClientConfig,
  ComprehendMedicalOperations,
  EndpointSpec,
  JsonObject,
  QueryParams,
  QueryValue,
  RequestOptions,
  TemplateParts,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-comprehendmedical-2018-10-30-openapi/client";

export type * from "@factory/core/kits/apisguru-apis-amazonaws.com-comprehendmedical-2018-10-30-openapi/types";
