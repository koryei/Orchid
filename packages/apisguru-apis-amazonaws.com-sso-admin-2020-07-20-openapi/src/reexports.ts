/**
 * Shared type barrel: the small option/parameter bags that both the SDK client
 * and its consumers import. Keeping them in one module means the client can
 * re-export them without repeating each name.
 */
export type {
  AuthRefreshState,
  EndpointSpec,
  JsonObject,
  QueryParams,
  QueryValue,
  RequestOptions,
  SsoAdminClientConfig,
  TemplateParts,
} from "./types";
