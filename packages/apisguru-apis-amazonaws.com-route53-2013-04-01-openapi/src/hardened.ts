/**
 * Hardened transport wrapper for the Route 53 SDK.
 *
 * {@link Route53Client} already locks every request to one origin. This layer
 * adds the remaining red-team defences without duplicating the transport:
 * header injection is refused before a request is built, credentials are
 * scrubbed from any error that escapes fetch, and concurrent token refreshes
 * are collapsed into a single provider call.
 */
import { Route53Client } from "./client";
import type { RequestOptions, Route53ClientConfig } from "./client";
import {
  SingleFlight,
  assertSafeHeaders,
  redactSecrets,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-route53-2013-04-01-openapi/security";

/** Shortest header value that is treated as a possible credential. */
const MIN_SECRET_LENGTH = 8;

function secretsOf(headers: Record<string, string> | undefined): string[] {
  if (headers === undefined) {
    return [];
  }
  return Object.values(headers).filter((value) => value.length >= MIN_SECRET_LENGTH);
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Wraps a fetch implementation so credentials never reach an error message
 * and no request leaves with a control character in a header.
 */
export function guardedFetch(
  inner: typeof globalThis.fetch,
  secrets: readonly string[]
): typeof globalThis.fetch {
  const guarded = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    for (const [name, value] of headers.entries()) {
      assertSafeHeaders({ [name]: value });
    }
    try {
      return await inner(input, init);
    } catch (error) {
      throw new Error(redactSecrets(messageOf(error), secrets));
    }
  };
  return guarded as typeof globalThis.fetch;
}

/**
 * {@link Route53Client} that refuses CRLF/NUL header injection at
 * construction and at call time, scrubs credentials from surfaced errors, and
 * serialises token refresh so a race cannot leak or clobber a token.
 */
export class HardenedRoute53Client extends Route53Client {
  private readonly secrets: string[];
  private readonly refreshFlight = new SingleFlight<string>();
  private accessToken: string | null;

  constructor(config: Route53ClientConfig = {}) {
    const headers = assertSafeHeaders(config.headers ?? {});
    const baseFetch = config.fetch ?? globalThis.fetch;
    super({ ...config, headers, fetch: guardedFetch(baseFetch, secretsOf(headers)) });
    this.secrets = secretsOf(headers);
    this.accessToken = headers.Authorization ?? null;
  }

  /** The credential currently used for requests, if any. */
  get token(): string | null {
    return this.accessToken;
  }

  /**
   * Refreshes the access token, collapsing concurrent callers into one
   * provider call.
   *
   * @throws Error when the refresh fails; the message is redacted.
   */
  async refreshToken(provider: () => Promise<string>): Promise<string> {
    try {
      const token = await this.refreshFlight.run(provider);
      assertSafeHeaders({ Authorization: `Bearer ${token}` });
      this.accessToken = token;
      return token;
    } catch (error) {
      throw new Error(redactSecrets(messageOf(error), this.secrets));
    }
  }

  /**
   * Validates per-call headers, then runs the request.
   *
   * @throws Error when a header name or value is unsafe.
   */
  async request<T>(
    run: (options: RequestOptions) => Promise<T>,
    options: RequestOptions = {}
  ): Promise<T> {
    const headers = assertSafeHeaders(options.headers ?? {});
    try {
      return await run({ ...options, headers });
    } catch (error) {
      throw new Error(redactSecrets(messageOf(error), this.secrets));
    }
  }
}

/** Creates a hardened client. */
export function createHardenedClient(config: Route53ClientConfig = {}): HardenedRoute53Client {
  return new HardenedRoute53Client(config);
}
