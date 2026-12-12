/**
 * Public surface of the token/authentication layer.
 *
 * `auth.ts` holds the re-exported implementation; this barrel is what
 * `src/index.ts` re-exports so consumers depend on one stable module path.
 */
export {
  TokenManager,
  bearerHeader,
  bearerSigner,
  createTokenManager,
} from "./auth";

export type { TokenAuth, TokenProvider } from "./auth";
