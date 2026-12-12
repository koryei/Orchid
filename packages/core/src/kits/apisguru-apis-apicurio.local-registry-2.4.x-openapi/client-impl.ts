import {
  SecurityError,
  assertBodySize,
  assertNoPrototypePollution,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathParam,
  assertSafeQueryKey,
  assertSafeQueryValue,
  redactSecrets,
  sensitiveHeaderValues,
  stripPollutionInPlace,
} from "./guards";
import { ROUTES } from "./routes";
import type {
  ArtifactHeaders,
  ClientOptions,
  Dispatch,
  FetchLike,
  HeaderParams,
  PathParams,
  QueryInput,
  QueryValue,
  RequestOptions,
} from "./types";

/** Error thrown for non-2xx responses (message is redacted of credentials). */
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

/** Public Apicurio Registry v2 root. */
export const BASE_URL = "https://registry.apicurio.io/apis/registry/v2";

const MAX_RESPONSE = 8388608;
const MAX_RETRY_AFTER_MS = 2000;
const SSRF = " (SSRF blocked)";
const X_REGISTRY = "X-Registry-";
const JSON_TYPE = "application/json";

const ROUTE_INDEX: ReadonlyMap<string, readonly [string, string]> = new Map(
  ROUTES.map(([method, path, operationId]) => [operationId, [method, path] as const])
);

/** Method and path template of one operation, by operation id. */
export function route(operationId: string): readonly [string, string] {
  const found = ROUTE_INDEX.get(operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

/** Unique `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, values: PathParams | undefined): string {
  if (!values) {
    return template;
  }
  let index = 0;
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = values[index];
    index += 1;
    if (value === undefined) {
      return match;
    }
    const raw = String(value);
    assertSafePathParam(key, raw);
    return encodeURIComponent(raw);
  });
}

function parseText(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    stripPollutionInPlace(parsed);
    return parsed;
  } catch {
    return text;
  }
}

function serializeBody(body: unknown): string {
  if (typeof body === "string") {
    return assertBodySize(body);
  }
  assertNoPrototypePollution(body);
  return assertBodySize(JSON.stringify(body));
}

/** Header names of the artifact metadata headers, keyed by SDK option. */
const HEADER_NAMES: Record<string, string> = {
  artifactType: "ArtifactType",
  artifactId: "ArtifactId",
  version: "Version",
  name: "Name",
  nameEncoded: "Name-Encoded",
  description: "Description",
  descriptionEncoded: "Description-Encoded",
  contentHash: "Content-Hash",
  hashAlgorithm: "Hash-Algorithm",
};

/** Keys of the artifact metadata headers accepted by the SDK. */
export const ARTIFACT_HEADER_KEYS: readonly string[] = Object.keys(HEADER_NAMES);

/** Translate artifact metadata options into `X-Registry-*` headers. */
export function toHeaders(values: ArtifactHeaders): HeaderParams {
  const headers: HeaderParams = {};
  for (const [key, value] of Object.entries(values)) {
    const header = HEADER_NAMES[key];
    if (value !== undefined && header !== undefined) {
      headers[X_REGISTRY + header] = String(value);
    }
  }
  return headers;
}

/** True when `child` is `parent` or nested below it, segment by segment. */
function isWithinPath(parent: string, child: string): boolean {
  const base = parent.replace(/\/$/, "");
  return base === "" || child === base || child.startsWith(`${base}/`);
}

/**
 * Transport for the Apicurio Registry API v2.
 *
 * Holds the URL builder (SSRF-guarded), the single generic request engine and
 * the operation lookup every generated method funnels through.
 */
export class RegistryClientBase {
  readonly baseUrl: string;
  private readonly headers: HeaderParams;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseChars: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseChars = options.maxResponseChars ?? MAX_RESPONSE;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects non-HTTP(S) schemes, origin overrides, `@`-userinfo tricks,
   * dot-segment escapes out of the configured base path and unsafe
   * path/query values.
   */
  buildUrl(path: string, pathParams?: PathParams, query?: QueryInput): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const root = new URL(base);
    if (root.protocol !== "https:" && root.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${root.protocol}`);
    }
    if (root.username || root.password) {
      throw new SecurityError("Credentials embedded in baseUrl are not allowed");
    }
    if (!path.startsWith("/")) {
      throw new SecurityError(`Endpoint path must be absolute: ${JSON.stringify(path.slice(0, 32))}`);
    }
    let url: URL;
    try {
      url = new URL(base + fillPath(path, pathParams));
    } catch {
      throw new SecurityError("Malformed request URL");
    }
    if (url.origin !== root.origin) {
      throw new SecurityError(`URL origin mismatch${SSRF}`);
    }
    if (url.username || url.password) {
      throw new SecurityError(`URL userinfo is not allowed${SSRF}`);
    }
    if (!isWithinPath(root.pathname, url.pathname)) {
      throw new SecurityError(`URL escaped the configured base path${SSRF}`);
    }
    for (const [key, value] of Object.entries(query ?? {}) as [string, QueryValue][]) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      assertSafeQueryKey(key);
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, assertSafeQueryValue(key, String(item)));
        }
      } else {
        url.searchParams.set(key, assertSafeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** Dispatch one request by method and path. */
  dispatch<T>(request: Dispatch): Promise<T> {
    return this.call<T>(
      request.method,
      request.path,
      request.signal === undefined ? undefined : { signal: request.signal },
      request.pathParams,
      request.query,
      request.headers,
      request.body
    );
  }

  /** Resolve an operation id to its route and execute it. */
  protected op<T>(
    operationId: string,
    o?: RequestOptions,
    pp?: PathParams,
    q?: QueryInput,
    h?: HeaderParams,
    b?: unknown
  ): Promise<T> {
    const [method, path] = route(operationId);
    return this.call<T>(method, path, o, pp, q, h, b);
  }

  /**
   * Execute one request with timeout, abort forwarding and bounded retries.
   *
   * Security violations are never retried and never echoed back with
   * credential material: error messages are redacted before leaving the SDK.
   */
  private async call<T>(
    method: string,
    path: string,
    o?: RequestOptions,
    pp?: PathParams,
    q?: QueryInput,
    h?: HeaderParams,
    b?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, pp, q);
    const secrets = sensitiveHeaderValues(this.headers);
    const redact = (text: string): string => redactSecrets(text, secrets);
    const label = `${method} ${path}`;
    let attempt = 0;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      o?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...h })) {
          if (value !== "") {
            headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
          }
        }
        headers.set("Accept", JSON_TYPE);

        let payload: string | undefined;
        if (b !== undefined) {
          payload = serializeBody(b);
          headers.set("Content-Type", JSON_TYPE);
        }

        const res = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await res.text();
        if (text.length > this.maxResponseChars) {
          throw new SecurityError(
            `Response body is ${text.length} characters, exceeds limit of ${this.maxResponseChars}`
          );
        }
        const parsed = parseText(text);

        if (res.ok) {
          return parsed as T;
        }
        const retryable = res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const after = Number(res.headers.get("Retry-After") ?? "0");
          const delay = after > 0 ? Math.min(after * 1000, MAX_RETRY_AFTER_MS) : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(redact(`HTTP ${res.status} for ${label}`), res.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof SecurityError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          attempt += 1;
          continue;
        }
        throw new Error(redact(error instanceof Error ? error.message : `Request failed: ${label}`));
      } finally {
        clearTimeout(timer);
        o?.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}
