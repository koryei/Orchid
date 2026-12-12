/**
 * Credential plumbing of the Lake Formation SDK. The cache itself is shared and
 * lives in `@factory/core`; this module only re-exports it for the package.
 */
export { TokenCache } from "@factory/core/kits/apisguru-apis-amazonaws.com-lakeformation-2017-03-31-openapi/token";
export type { AuthToken, TokenProvider } from "./token";
