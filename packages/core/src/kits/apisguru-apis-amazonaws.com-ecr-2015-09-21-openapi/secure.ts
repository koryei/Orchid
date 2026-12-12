/**
 * Hardened client factory.
 *
 * Wraps the {@link EcrClient} with the defensive layers: origin-pinned
 * transport, validated headers and single-flight credential refresh.
 */
import { DEFAULT_REGION, EcrClient } from "./client";
import { createTokenProvider, type TokenProvider } from "./auth";
import { sanitizeHeaders } from "./safety";
import { guardFetch } from "./transport";
import type { EcrClientConfig } from "./types";

/** Configuration for {@link createSecureClient}. */
export interface SecureClientConfig extends EcrClientConfig {
  /** Extra origin (besides the base URL) that requests may target. */
  allowedOrigin?: string;
}

/**
 * Creates a client whose transport refuses foreign origins and hostile
 * headers.
 *
 * @throws Error when a configured header contains control characters or a
 * forbidden name.
 */
export function createSecureClient(config: SecureClientConfig = {}): EcrClient {
  const { allowedOrigin, ...rest } = config;
  const region = rest.region ?? DEFAULT_REGION;
  const baseUrl = (rest.baseUrl ?? `https://api.ecr.${region}.amazonaws.com`).replace(/\/+$/, "");
  const origin = allowedOrigin ?? new URL(baseUrl).origin;
  return new EcrClient({
    ...rest,
    baseUrl,
    headers: sanitizeHeaders(rest.headers),
    fetch: guardFetch(rest.fetch ?? globalThis.fetch, origin),
  });
}

/**
 * Creates a single-flight credential provider.
 *
 * @param refresh Performs the actual credential refresh.
 */
export function createAuthProvider(refresh: () => Promise<string>): TokenProvider {
  return createTokenProvider(refresh);
}
