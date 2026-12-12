/**
 * Hardened OAuth token cache for the MSK SDK.
 *
 * {@link SecureOAuthTokenProvider} extends the single-flight
 * {@link OAuthTokenProvider} with hostile-response guards: a token carrying
 * CRLF is refused (header injection), an absurd expiry is clamped (cache
 * poisoning), and a failed refresh is rethrown with every credential redacted
 * so a token can never reach a log or an error message. The single-flight
 * behaviour is inherited unchanged, so a burst of concurrent callers still
 * performs exactly one refresh.
 */
import { UnsafeInputError, redactSecrets } from "./hardening";
import { OAuthTokenProvider } from "./oauth";
import type { OAuthToken } from "./oauth";
import { sanitizeError } from "./secure";

/** Longest token lifetime accepted from a refresh response. */
export const MAX_TOKEN_LIFETIME_MS = 12 * 60 * 60 * 1000;

/** Options of a {@link SecureOAuthTokenProvider}. */
export interface SecureTokenProviderOptions {
  readonly refresh: (signal?: AbortSignal) => Promise<OAuthToken>;
  readonly now?: () => number;
  readonly skewMs?: number;
  readonly maxTokenLifetimeMs?: number;
  readonly secrets?: readonly string[];
}

/** Refuses an access token that could inject a header or leak through a log. */
export function assertSafeToken(accessToken: string): string {
  if (/[\r\n\u0000]/.test(accessToken)) {
    throw new UnsafeInputError("Unsafe access token: control characters refused");
  }
  if (accessToken.length > 4096) {
    throw new UnsafeInputError("Unsafe access token: too long");
  }
  return accessToken;
}

/** Single-flight OAuth cache that validates and clamps every refreshed token. */
export class SecureOAuthTokenProvider extends OAuthTokenProvider {
  private readonly secrets: readonly string[];
  private readonly maxLifetimeMs: number;

  constructor(options: SecureTokenProviderOptions) {
    const secrets = options.secrets ?? [];
    const maxLifetimeMs = options.maxTokenLifetimeMs ?? MAX_TOKEN_LIFETIME_MS;
    const now = options.now ?? ((): number => Date.now());
    super({
      now,
      skewMs: options.skewMs,
      refresh: async (signal?: AbortSignal): Promise<OAuthToken> => {
        try {
          const token = await options.refresh(signal);
          assertSafeToken(token.accessToken);
          const lifetime = Math.min(Math.max(0, token.expiresAt - now()), maxLifetimeMs);
          return { ...token, expiresAt: now() + lifetime };
        } catch (error) {
          throw sanitizeError(error, [...secrets]) as Error;
        }
      },
    });
    this.secrets = secrets;
    this.maxLifetimeMs = maxLifetimeMs;
  }

  /** Maximum token lifetime this provider accepts. */
  get maxLifetime(): number {
    return this.maxLifetimeMs;
  }

  /** Redacts a message with the configured secrets. */
  redact(text: string): string {
    return redactSecrets(text, this.secrets);
  }
}
