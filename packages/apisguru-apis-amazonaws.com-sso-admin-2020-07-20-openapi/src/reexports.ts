/**
 * Shared type barrel: the small option/parameter bags that both the SDK client
 * and its consumers import. The transport-shaped ones now come from the
 * @factory/core kit so the package never repeats their declarations.
 */
export type {
  AuthRefreshState,
  EndpointSpec,
  JsonObject,
  QueryParams,
  QueryValue,
  RequestOptions,
  TemplateParts,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi/sso-admin";

export type { SsoAdminClientConfig } from "./types";
