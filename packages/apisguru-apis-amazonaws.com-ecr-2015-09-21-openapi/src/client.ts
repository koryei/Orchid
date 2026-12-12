/**
 * Zero-dependency TypeScript SDK for Amazon Elastic Container Registry
 * (2015-09-21).
 *
 * The transport, the operation table and the domain types live in the shared
 * kit, so this package only re-exports them under its own names.
 */
export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  EcrApiError,
  EcrClient,
  SERVICE_TARGET_PREFIX,
  createClient,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/client";
export type {
  EcrClientConfig,
  EndpointSpec,
  JsonObject,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/types";
export { OPERATION_IDS, SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/operations";
export type { OperationId } from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/operations";
export type * from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/models";
