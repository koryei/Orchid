/**
 * Path-template helpers of the SSO Admin SDK.
 *
 * The implementations live in the shared @factory/core kit (they are identical
 * for every target-multiplexed AWS JSON service); this module only re-exports
 * them so existing relative imports keep working.
 */
export { encodePathParam, fillPath, splitTemplate } from "@factory/core/kits/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi/sso-admin";
