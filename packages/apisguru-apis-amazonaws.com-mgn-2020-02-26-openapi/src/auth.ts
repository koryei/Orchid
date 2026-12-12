/**
 * Bearer token plumbing for the MGN SDK.
 *
 * AWS credentials expire, so long-running migrations must refresh them. A
 * single in-flight refresh is shared by every concurrent caller: a burst of
 * parallel requests refreshes the token exactly once instead of stampeding the
 * identity endpoint. A rejected refresh is never cached, so a poisoned promise
 * cannot brick the manager for the rest of the process.
 */
export {
  TokenManager,
  bearerHeader,
  bearerSigner,
  createTokenManager,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/auth";

export type {
  TokenAuth,
  TokenProvider,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/auth";
