/**
 * Zero-dependency TypeScript SDK for the Amazon Cognito Identity API
 * (`apisguru-apis-amazonaws.com-cognito-identity-2014-06-30-openapi`).
 *
 * Every operation is an AWS JSON protocol `POST` against a target path of the
 * form `/#X-Amz-Target=AWSCognitoIdentityService.<OperationId>`; the operation
 * is additionally carried in the `X-Amz-Target` header.
 *
 * The whole surface is table driven: one compact string lists every operation
 * id, the SDK method name is derived from it, and a single generic request
 * function does the work. That keeps 100% OpenAPI parity and a sub-5 KB
 * gzipped bundle at the same time.
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * All untrusted input passes through the guards in `./guard` first.
 */
import {
  assertOperationId,
  assertPublicHost,
  assertSafePath,
  inspectInput,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePayload,
} from "./guard";
import type { CognitoIdentityApi } from "./api";
import type { ClientOptions, EndpointSpec, FetchLike, QueryValue, RequestOptions } from "./types";

/** The full type surface lives in `./exported-types` (erased at build time). */
export type * from "./exported-types";

/**
 * Every operation of the OpenAPI document, in one table. The SDK method name
 * is the operation id with a lower-cased first letter, so no row needs a
 * second field.
 */
const OPS = (
  "CreateIdentityPool DeleteIdentities DeleteIdentityPool DescribeIdentity DescribeIdentityPool " +
  "GetCredentialsForIdentity GetId GetIdentityPoolRoles GetOpenIdToken " +
  "GetOpenIdTokenForDeveloperIdentity GetPrincipalTagAttributeMap ListIdentities ListIdentityPools " +
  "ListTagsForResource LookupDeveloperIdentity MergeDeveloperIdentities SetIdentityPoolRoles " +
  "SetPrincipalTagAttributeMap TagResource UnlinkDeveloperIdentity UnlinkIdentity UntagResource " +
  "UpdateIdentityPool"
).split(" ");

/** Operations whose response carries no document (their promise resolves void). */
const VOID = new Set(
  "DeleteIdentityPool SetIdentityPoolRoles UnlinkDeveloperIdentity UnlinkIdentity".split(" ")
);

const TARGET_PREFIX = "AWSCognitoIdentityService";
const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const MAX_BODY_CHARS = 4e6;
const MAX_BODY_DEPTH = 64;
const MAX_BACKOFF_MS = 2e3;

const methodName = (operationId: string): string =>
  operationId.charAt(0).toLowerCase() + operationId.slice(1);

const targetPath = (operationId: string): string => `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Aborted during backoff"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Aborted during backoff"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Decode a response body; malformed JSON is returned as raw text. */
function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return sanitizePayload(JSON.parse(text));
  } catch {
    return text;
  }
}

/**
 * Typed client for the Amazon Cognito Identity API.
 *
 * @example
 * const client = new CognitoIdentityClient({ region: "eu-west-1" });
 * const { IdentityId } = await client.getId({ IdentityPoolId: "eu-west-1:0f0f0f0f" });
 */
export class CognitoIdentityClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly extraHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly allowPrivateHosts: boolean;
  private bearerToken: string | null = null;
  private refreshPromise: Promise<string> | null = null;
  private refreshFn: (() => Promise<string>) | null = null;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? "us-east-1";
    this.baseUrl = options.baseUrl ?? `https://cognito-identity.${this.region}.amazonaws.com`;
    this.extraHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.allowPrivateHosts = options.allowPrivateHosts ?? false;
    assertPublicHost(new URL(this.baseUrl).hostname, this.allowPrivateHosts);
  }

  /**
   * Install an OAuth refresh callback. Concurrent 401s share ONE refresh
   * promise, so a burst of failing calls can never stampede the token server.
   */
  setRefreshCallback(refresh: () => Promise<string>): void {
    this.refreshFn = refresh;
  }

  /** The currently held bearer token (never included in error messages). */
  get authToken(): string | null {
    return this.bearerToken;
  }

  /** Store a bearer token, rejecting CRLF injection attempts. */
  setAuthToken(token: string | null): void {
    this.bearerToken = token === null ? null : sanitizeHeaderValue(token);
  }

  /** Refresh the bearer token, coalescing concurrent callers. */
  refreshAuth(): Promise<string> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }
    const refresh = this.refreshFn;
    if (!refresh) {
      return Promise.reject(new Error("No refresh callback configured"));
    }
    this.refreshPromise = refresh()
      .then((token) => {
        this.setAuthToken(token);
        return token;
      })
      .finally(() => {
        this.refreshPromise = null;
      });
    return this.refreshPromise;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * OpenAPI paths here carry a `#X-Amz-Target=...` marker; the fragment is
   * dropped from the request target because the operation travels in the
   * `X-Amz-Target` header.
   */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    assertPublicHost(origin.hostname, this.allowPrivateHosts);
    const rawPath = assertSafePath(path.split("#")[0] ?? path);
    const url = new URL(`${base}${rawPath.startsWith("/") ? rawPath : `/${rawPath}`}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Backoff for one attempt: capped exponential growth. */
  private backoff(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, MAX_BACKOFF_MS);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter, 2) * 1000;
    }
    return this.backoff(attempt);
  }

  /** Build the request headers for one call, validating every name/value. */
  private buildHeaders(target: string, extra: Readonly<Record<string, string>>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.extraHeaders, ...extra })) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    headers.set("Content-Type", "application/x-amz-json-1.1");
    headers.set("Accept", "application/json");
    headers.set("X-Amz-Target", assertOperationId(target));
    if (this.bearerToken !== null) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
    }
    return headers;
  }

  /** Serialise a payload after stripping prototype-polluting keys. */
  private serialize(body: unknown): string {
    const clean = sanitizePayload(body ?? {});
    const stats = inspectInput(clean);
    if (stats.depth > MAX_BODY_DEPTH || stats.unbounded) {
      throw new Error("Request payload rejected: too deep or unbounded");
    }
    const text = JSON.stringify(clean);
    if (text.length > MAX_BODY_CHARS) {
      throw new Error("Request payload rejected: exceeds maximum size");
    }
    return text;
  }

  /** The one generic request function every SDK method delegates to. */
  async call(operationId: string, body: unknown, options: RequestOptions = {}): Promise<unknown> {
    const target = `${TARGET_PREFIX}.${assertOperationId(operationId)}`;
    const fields = body as Record<string, QueryValue>;
    const url = this.buildUrl(
      targetPath(operationId),
      operationId === "ListIdentityPools"
        ? { MaxResults: fields.MaxResults, NextToken: fields.NextToken }
        : undefined
    );
    const payload = this.serialize(body);
    const extra = options.headers ?? {};
    const signal = options.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (signal?.aborted) {
        forwardAbort();
      }
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers: this.buildHeaders(target, extra),
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && this.refreshFn && attempt < this.maxRetries) {
          try {
            await this.refreshAuth();
          } catch {
            throw new ApiError(`HTTP 401 for POST ${target}`, 401, parsed);
          }
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for POST ${target}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.backoff(attempt), signal);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/**
 * The instance also carries one typed method per operation: they are installed
 * on the prototype from the same table, so parity can never drift.
 */
export interface CognitoIdentityClient extends CognitoIdentityApi {}

const proto = CognitoIdentityClient.prototype as unknown as Record<string, unknown>;
for (const operationId of OPS) {
  proto[methodName(operationId)] = function (
    this: CognitoIdentityClient,
    input: unknown,
    options?: RequestOptions
  ): Promise<unknown> {
    return this.call(operationId, input, options).then((result) =>
      VOID.has(operationId) ? undefined : result ?? {}
    );
  };
}

/** Convenience factory mirroring `new CognitoIdentityClient(options)`. */
export function createClient(options: ClientOptions = {}): CognitoIdentityClient {
  return new CognitoIdentityClient(options);
}
