/**
 * OAuth 2.0 client-credentials token provider with single-flight refresh.
 *
 * Concurrent callers share exactly one in-flight token request, so a burst of
 * 401 responses can never stampede the token endpoint. Failed refreshes clear
 * the in-flight slot so the next caller retries cleanly. Token values are
 * scrubbed from every error message and payload the provider throws, so a
 * hostile token endpoint can never leak a credential into a log.
 */
import { UNSAFE_CHARS, assertHeaderName, assertHeaderValue, redact } from "./trusthub-security";

/** Signature of a `fetch` compatible implementation. */
export type TokenFetch = (input: string, init?: RequestInit) => Promise<Response>;

/** Anything the SDK can ask for a bearer token. */
export interface TokenProvider {
  /** Resolve a valid bearer token, refreshing at most once across callers. */
  getToken(): Promise<string>;
  /** Drop a token that the API rejected so the next call refreshes. */
  invalidate(token?: string): void;
}

/** Configuration for {@link SingleFlightTokenProvider}. */
export interface OAuthTokenConfig {
  readonly tokenUrl: string;
  readonly fetch?: TokenFetch;
  readonly headers?: { readonly [key: string]: string };
  readonly initialToken?: string;
  readonly initialExpiresInMs?: number;
  readonly skewMs?: number;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly now?: () => number;
}

/** Shape of a successful OAuth token response. */
export interface TokenResponse {
  readonly access_token?: string;
  readonly expires_in?: number;
  readonly token_type?: string;
}

/** Error raised when the token endpoint cannot mint a token. */
export class OAuthError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "OAuthError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const DEFAULT_TTL_MS = 3_600_000;
/** Longest access token accepted from a token endpoint. */
const MAX_TOKEN_LENGTH = 8_192;
/** Longest error body kept on an {@link OAuthError}. */
const MAX_ERROR_BODY = 4_096;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Validate a token endpoint URL: http(s) only, no credentials, no controls. */
function assertTokenUrl(raw: string): string {
  if (UNSAFE_CHARS.test(raw)) throw new Error("Unsafe characters in token URL");
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid token URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported token URL protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Token URL must not embed credentials");
  }
  return url.toString();
}

/**
 * A token is usable only when it is non-empty, bounded and free of control
 * characters, so it can never split the `Authorization` header.
 */
function assertUsableToken(token: string): string {
  if (token.length === 0) throw new Error("OAuth token is empty");
  if (token.length > MAX_TOKEN_LENGTH) throw new Error("OAuth token is too long");
  if (UNSAFE_CHARS.test(token)) throw new Error("OAuth token contains unsafe characters");
  return token;
}

/** Keep an error body small so a hostile endpoint cannot bloat memory. */
function boundBody(text: string): string {
  return text.length > MAX_ERROR_BODY ? `${text.slice(0, MAX_ERROR_BODY)}[TRUNCATED]` : text;
}

/** Single-flight OAuth token provider shared by concurrent SDK requests. */
export class SingleFlightTokenProvider implements TokenProvider {
  private readonly tokenUrl: string;
  private readonly fetchImpl: TokenFetch;
  private readonly headers: { readonly [key: string]: string };
  private readonly secrets: readonly string[];
  private readonly skewMs: number;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly now: () => number;

  private token: string | undefined;
  private expiresAt = 0;
  private inflight: Promise<string> | undefined;
  private refreshes = 0;

  constructor(config: OAuthTokenConfig) {
    this.tokenUrl = assertTokenUrl(config.tokenUrl);
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    const headers: { [key: string]: string } = {};
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[assertHeaderName(key)] = assertHeaderValue(key, value);
    }
    this.headers = headers;
    this.secrets = Object.values(headers);
    this.skewMs = config.skewMs ?? 30_000;
    this.timeoutMs = config.timeoutMs ?? 10_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 25;
    this.now = config.now ?? (() => Date.now());
    if (config.initialToken !== undefined) {
      this.token = assertUsableToken(config.initialToken);
      this.expiresAt = this.now() + (config.initialExpiresInMs ?? DEFAULT_TTL_MS);
    }
  }

  /** How many token requests have completed successfully. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Whether a refresh is currently in flight. */
  get isRefreshing(): boolean {
    return this.inflight !== undefined;
  }

  /** Scrub every known credential from a message or payload. */
  private scrub(text: string, extra?: string): string {
    const secrets = this.token === undefined ? this.secrets : [this.token, ...this.secrets];
    return redact(text, extra === undefined ? secrets : [extra, ...secrets]);
  }

  async getToken(): Promise<string> {
    if (this.token !== undefined && this.now() < this.expiresAt - this.skewMs) return this.token;
    if (this.inflight !== undefined) return this.inflight;
    const pending = this.refresh().finally(() => {
      this.inflight = undefined;
    });
    this.inflight = pending;
    return pending;
  }

  invalidate(token?: string): void {
    if (token === undefined || token === this.token) {
      this.token = undefined;
      this.expiresAt = 0;
    }
  }

  private async refresh(): Promise<string> {
    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchImpl(this.tokenUrl, {
          method: "POST",
          headers: {
            accept: "application/json",
            "content-type": "application/x-www-form-urlencoded",
            ...this.headers,
          },
          body: "grant_type=client_credentials",
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          let parsed: unknown;
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            throw new OAuthError(
              "OAuth token endpoint returned invalid JSON",
              response.status,
              this.scrub(boundBody(text))
            );
          }
          const payload = parsed as TokenResponse | null;
          const accessToken = payload?.access_token;
          if (typeof accessToken !== "string" || accessToken.length === 0) {
            throw new OAuthError(
              "OAuth token response is missing access_token",
              response.status,
              this.scrub(boundBody(text))
            );
          }
          try {
            assertUsableToken(accessToken);
          } catch (error) {
            const reason = error instanceof Error ? error.message : "OAuth token is unusable";
            throw new OAuthError(reason, response.status, this.scrub(boundBody(text), accessToken));
          }
          const expiresIn = payload?.expires_in;
          const ttl = typeof expiresIn === "number" && expiresIn > 0 ? expiresIn * 1000 : DEFAULT_TTL_MS;
          this.token = accessToken;
          this.expiresAt = this.now() + ttl;
          this.refreshes += 1;
          return accessToken;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new OAuthError(
          `OAuth token request failed with status ${response.status}`,
          response.status,
          this.scrub(boundBody(text))
        );
      } catch (error) {
        if (error instanceof OAuthError) throw error;
        if (attempt >= this.maxRetries) {
          if (error instanceof Error) throw new Error(this.scrub(error.message));
          throw error;
        }
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }
}

/**
 * Wrap a `fetch` implementation so every request carries a bearer token from
 * `provider`. A 401 invalidates the token and retries the request exactly once,
 * which is the shape a refresh race appears in against a real API.
 */
export function createOAuthFetch(provider: TokenProvider, baseFetch: TokenFetch): TokenFetch {
  return async (input, init) => {
    const token = await provider.getToken();
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${assertHeaderValue("Authorization", token)}`);
    const response = await baseFetch(input, { ...init, headers });
    if (response.status !== 401) return response;
    provider.invalidate(token);
    const refreshed = await provider.getToken();
    const retryHeaders = new Headers(init?.headers);
    retryHeaders.set("Authorization", `Bearer ${assertHeaderValue("Authorization", refreshed)}`);
    return baseFetch(input, { ...init, headers: retryHeaders });
  };
}
