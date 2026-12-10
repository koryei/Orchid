/**
 * Zero-dependency TypeScript SDK for the CrossBrowserTesting Screenshot
 * Comparisons API (`apisguru-apis-crossbrowsertesting.com-3.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/screenshots/{target_screenshot_test_id}/{target_version_id}/comparison/parallel/{base_version_id}",
    operationId: "compareScreenshotTestVersions",
  },
  {
    method: "GET",
    path: "/screenshots/{target_screenshot_test_id}/{target_version_id}/comparison/{base_result_id}",
    operationId: "compareFullScreenshotTest",
  },
  {
    method: "GET",
    path: "/screenshots/{target_screenshot_test_id}/{target_version_id}/{target_result_id}/comparison/{base_result_id}",
    operationId: "compareSingleScreenshot",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A screenshot reference inside a comparison payload. */
export interface Screenshot {
  readonly screenshot_id?: number;
}

/** A single element-level layout difference. */
export interface Element {
  readonly difference?: string;
  readonly full_path?: string;
  readonly short_path?: string;
  readonly show_difference_public_url?: string;
  readonly show_difference_web_url?: string;
}

/** Aggregate comparison outcome for one browser pairing. */
export interface Comparison {
  readonly differences?: number;
  readonly elements?: readonly Element[];
  readonly error?: boolean;
  readonly message?: string;
  readonly show_comparisons_public_url?: string;
  readonly show_comparisons_web_url?: string;
  readonly tolerance?: number;
}

/** One compared target screenshot with its comparison summary. */
export interface Target {
  readonly comparison?: Comparison;
  readonly screenshot?: Screenshot;
}

/** Result of a single target/base screenshot comparison. */
export interface SingleComparisonTest {
  readonly base?: { readonly screenshot?: Screenshot };
  readonly target?: Target;
}

/** Result of a target test version compared against every matching browser. */
export interface FullComparisonTest {
  readonly base?: { readonly screenshot?: Screenshot };
  readonly targets?: readonly Target[];
}

/** Parameters accepted by {@link OrchidClient.compareScreenshotTestVersions}. */
export interface TestVersionsParams {
  target_screenshot_test_id: number;
  target_version_id: number;
  base_version_id: number;
  format?: string;
  callback?: string;
  tolerance?: number;
}

/** Parameters accepted by {@link OrchidClient.compareFullScreenshotTest}. */
export interface FullTestParams {
  target_screenshot_test_id: number;
  target_version_id: number;
  base_result_id: number;
  format?: string;
  callback?: string;
  tolerance?: number;
}

/** Parameters accepted by {@link OrchidClient.compareSingleScreenshot}. */
export interface SingleScreenshotParams {
  target_screenshot_test_id: number;
  target_version_id: number;
  target_result_id: number;
  base_result_id: number;
  format?: string;
  callback?: string;
  tolerance?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** HTTP Basic auth user name (`basicAuth` security scheme). */
  username?: string;
  /** HTTP Basic auth password (`basicAuth` security scheme). */
  password?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://crossbrowsertesting.com/api/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encodePathValue(name: string, value: string | number): string {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error(`Invalid numeric path parameter: ${name}`);
    }
    return String(value);
  }
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function buildQuery(query: Record<string, QueryValue>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = String(value);
    }
  }
  return out;
}

/**
 * Typed client for the CrossBrowserTesting Screenshot Comparisons API.
 *
 * @example
 * const client = new OrchidClient({ username: "user", password: "pass" });
 * const diff = await client.compareSingleScreenshot({
 *   target_screenshot_test_id: 1,
 *   target_version_id: 2,
 *   target_result_id: 3,
 *   base_result_id: 4,
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.username = options.username;
    this.password = options.password;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path, substituting
   * `{param}` placeholders and appending the query string.
   */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const resolved = relative.replace(PATH_PARAM, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathValue(name, value);
    });
    if (resolved.includes("{") || resolved.includes("}")) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(buildQuery(query ?? {}))) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /**
   * `GET /screenshots/{target_screenshot_test_id}/{target_version_id}/comparison/parallel/{base_version_id}`
   * — compare every browser of a target test version against the matching
   * browser of a base test version (many-to-many regression comparison).
   */
  async compareScreenshotTestVersions(
    params: TestVersionsParams,
    options: RequestOptions = {}
  ): Promise<SingleComparisonTest[]> {
    return this.request<SingleComparisonTest[]>(
      "GET",
      "/screenshots/{target_screenshot_test_id}/{target_version_id}/comparison/parallel/{base_version_id}",
      {
        target_screenshot_test_id: params.target_screenshot_test_id,
        target_version_id: params.target_version_id,
        base_version_id: params.base_version_id,
      },
      { format: params.format, callback: params.callback, tolerance: params.tolerance },
      options
    );
  }

  /**
   * `GET /screenshots/{target_screenshot_test_id}/{target_version_id}/comparison/{base_result_id}`
   * — compare a whole target test version against one base screenshot result
   * (one-to-many comparison).
   */
  async compareFullScreenshotTest(
    params: FullTestParams,
    options: RequestOptions = {}
  ): Promise<FullComparisonTest> {
    return this.request<FullComparisonTest>(
      "GET",
      "/screenshots/{target_screenshot_test_id}/{target_version_id}/comparison/{base_result_id}",
      {
        target_screenshot_test_id: params.target_screenshot_test_id,
        target_version_id: params.target_version_id,
        base_result_id: params.base_result_id,
      },
      { format: params.format, callback: params.callback, tolerance: params.tolerance },
      options
    );
  }

  /**
   * `GET /screenshots/{target_screenshot_test_id}/{target_version_id}/{target_result_id}/comparison/{base_result_id}`
   * — compare one target screenshot result against one base result
   * (one-to-one comparison).
   */
  async compareSingleScreenshot(
    params: SingleScreenshotParams,
    options: RequestOptions = {}
  ): Promise<SingleComparisonTest> {
    return this.request<SingleComparisonTest>(
      "GET",
      "/screenshots/{target_screenshot_test_id}/{target_version_id}/{target_result_id}/comparison/{base_result_id}",
      {
        target_screenshot_test_id: params.target_screenshot_test_id,
        target_version_id: params.target_version_id,
        target_result_id: params.target_result_id,
        base_result_id: params.base_result_id,
      },
      { format: params.format, callback: params.callback, tolerance: params.tolerance },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string | number>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.username !== undefined || this.password !== undefined) {
          const user = this.username ?? "";
          const pass = this.password ?? "";
          headers.set("Authorization", `Basic ${btoa(`${user}:${pass}`)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
