import { IntuneClient, type ClientOptions, type FetchLike, type RequestOptions } from "./client";
import { OAuthTokenProvider } from "./oauth";

/** Options for {@link createOAuthClient}. */
export interface OAuthClientOptions extends ClientOptions {
  /** OAuth refresh implementation returning a bearer token. */
  refresh: () => Promise<{ accessToken: string; expiresInMs?: number }>;
  /** Clock injected into the token provider (tests). */
  now?: () => number;
  /** Default token lifetime in milliseconds. */
  defaultTtlMs?: number;
}

/** A client plus the token provider it consults before every attempt. */
export interface OAuthClient {
  readonly client: IntuneClient;
  readonly tokens: OAuthTokenProvider;
}

/** Build an {@link IntuneClient} that authenticates through single-flight OAuth. */
export function createOAuthClient(options: OAuthClientOptions): OAuthClient {
  const { refresh, now, defaultTtlMs, ...clientOptions } = options;
  const tokens = new OAuthTokenProvider({ refresh, now, defaultTtlMs });
  const client = new IntuneClient({ ...clientOptions, tokenProvider: tokens });
  return { client, tokens };
}

/** Deterministic in-memory fetch used by benchmarks and smoke tests. */
export function createStubFetch(): FetchLike {
  return async () => new Response(JSON.stringify({ value: [{ id: "1", name: "stub" }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

/** Convenience alias so callers can pass per-call options explicitly. */
export type CallOptions = RequestOptions;
