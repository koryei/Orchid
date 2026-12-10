/**
 * Zero-dependency TypeScript SDK for the AWS AppConfig Data Service
 * (`apisguru-apis-amazonaws.com-appconfigdata-2021-11-11-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/configuration#configuration_token", operationId: "GetLatestConfiguration" },
  { method: "POST", path: "/configurationsessions", operationId: "StartConfigurationSession" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Token encapsulating state about a configuration session. */
export type Token = string;

/** Request payload for {@link AppConfigDataClient.startConfigurationSession}. */
export interface StartConfigurationSessionRequest {
  /** The application ID or the application name. */
  readonly ApplicationIdentifier: string;
  /** The environment ID or the environment name. */
  readonly EnvironmentIdentifier: string;
  /** The configuration profile ID or the configuration profile name. */
  readonly ConfigurationProfileIdentifier: string;
  /** Minimum poll interval the session client must respect (15-86400 seconds). */
  readonly RequiredMinimumPollIntervalInSeconds?: number;
}

/** Response of `StartConfigurationSession`. */
export interface StartConfigurationSessionResponse {
  /** Token to hand to the first `GetLatestConfiguration` call. */
  readonly InitialConfigurationToken?: Token;
}

/** Response of `GetLatestConfiguration` (the configuration may be empty). */
export interface GetLatestConfigurationResponse {
  /** Latest configuration data for the session. */
  readonly Configuration?: string;
  /** Token to use on the next `GetLatestConfiguration` call. */
  readonly NextPollConfigurationToken?: Token;
  /** Seconds the client should wait before polling again. */
  readonly NextPollIntervalInSeconds?: number;
}

/** Parameters accepted by {@link AppConfigDataClient.getLatestConfiguration}. */
export interface GetLatestConfigurationParams {
  /** Token describing the current state of the configuration session. */
  readonly configurationToken: string;
  /** Per-call headers, typically the `X-Amz-*` SigV4 values. */
  readonly headers?: Readonly<Record<string, string>>;
}

/** Parameters accepted by {@link AppConfigDataClient.startConfigurationSession}. */
export interface StartConfigurationSessionParams extends StartConfigurationSessionRequest {
  /** Per-call headers, typically the `X-Amz-*` SigV4 values. */
  readonly headers?: Readonly<Record<string, string>>;
}

/** Constructor options for {@link AppConfigDataClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional AppConfig Data endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const MIN_POLL_SECONDS = 15;
const MAX_POLL_SECONDS = 86400;
const MAX_IDENTIFIER_LENGTH = 128;
const MAX_TOKEN_LENGTH = 8192;
const TOKEN_PATTERN = /^\S{1,8192}$/;

function defaultBaseUrl(region: string): string {
  return `https://appconfigdata.${region}.amazonaws.com`;
}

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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function assertIdentifier(name: string, value: string): void {
  if (typeof value !== "string" || value.length < 1 || value.length > MAX_IDENTIFIER_LENGTH) {
    throw new RangeError(`${name} must be between 1 and ${MAX_IDENTIFIER_LENGTH} characters`);
  }
}

function assertToken(value: string): void {
  if (typeof value !== "string" || value.length > MAX_TOKEN_LENGTH || !TOKEN_PATTERN.test(value)) {
    throw new RangeError(`configurationToken must match \\S{1,${MAX_TOKEN_LENGTH}}`);
  }
}

function normalizeLatestConfiguration(raw: unknown): GetLatestConfigurationResponse {
  if (typeof raw === "string") {
    return { Configuration: raw };
  }
  if (raw && typeof raw === "object") {
    const record: Record<string, unknown> = { ...raw };
    const out: {
      Configuration?: string;
      NextPollConfigurationToken?: string;
      NextPollIntervalInSeconds?: number;
    } = {};
    const configuration = record.Configuration;
    if (typeof configuration === "string") {
      out.Configuration = configuration;
    }
    const nextToken = record.NextPollConfigurationToken;
    if (typeof nextToken === "string") {
      out.NextPollConfigurationToken = nextToken;
    }
    const nextInterval = record.NextPollIntervalInSeconds;
    if (typeof nextInterval === "number") {
      out.NextPollIntervalInSeconds = nextInterval;
    }
    return out;
  }
  return {};
}

/**
 * Typed client for the AWS AppConfig Data Service.
 *
 * @example
 * const client = new AppConfigDataClient({ region: "eu-west-1" });
 * const session = await client.startConfigurationSession({
 *   ApplicationIdentifier: "my-app",
 *   EnvironmentIdentifier: "prod",
 *   ConfigurationProfileIdentifier: "flags",
 * });
 */
export class AppConfigDataClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * OpenAPI paths may carry a `#parameter` URI-template marker; it is dropped
   * from the request target because the parameter travels in the query string.
   */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const rawPath = path.split("#")[0] ?? path;
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const url = new URL(`${base}${relative}`);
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

  /** `GET /configuration#configuration_token` - retrieve the latest deployed configuration. */
  async getLatestConfiguration(
    params: GetLatestConfigurationParams,
    options: RequestOptions = {}
  ): Promise<GetLatestConfigurationResponse> {
    assertToken(params.configurationToken);
    const headers: Record<string, string> = { ...options.headers, ...params.headers };
    const raw = await this.request(
      "GET",
      "/configuration#configuration_token",
      { configuration_token: params.configurationToken },
      undefined,
      headers,
      options.signal
    );
    return normalizeLatestConfiguration(raw);
  }

  /** `POST /configurationsessions` - start a configuration session. */
  async startConfigurationSession(
    params: StartConfigurationSessionParams,
    options: RequestOptions = {}
  ): Promise<StartConfigurationSessionResponse> {
    assertIdentifier("ApplicationIdentifier", params.ApplicationIdentifier);
    assertIdentifier("EnvironmentIdentifier", params.EnvironmentIdentifier);
    assertIdentifier("ConfigurationProfileIdentifier", params.ConfigurationProfileIdentifier);
    const pollSeconds = params.RequiredMinimumPollIntervalInSeconds;
    if (pollSeconds !== undefined) {
      if (
        !Number.isInteger(pollSeconds) ||
        pollSeconds < MIN_POLL_SECONDS ||
        pollSeconds > MAX_POLL_SECONDS
      ) {
        throw new RangeError(
          `RequiredMinimumPollIntervalInSeconds must be an integer between ${MIN_POLL_SECONDS} and ${MAX_POLL_SECONDS}`
        );
      }
    }
    const body: StartConfigurationSessionRequest = {
      ApplicationIdentifier: params.ApplicationIdentifier,
      EnvironmentIdentifier: params.EnvironmentIdentifier,
      ConfigurationProfileIdentifier: params.ConfigurationProfileIdentifier,
      ...(pollSeconds === undefined
        ? {}
        : { RequiredMinimumPollIntervalInSeconds: pollSeconds }),
    };
    const headers: Record<string, string> = { ...options.headers, ...params.headers };
    const raw = await this.request("POST", "/configurationsessions", {}, body, headers, options.signal);
    if (raw && typeof raw === "object") {
      const record: Record<string, unknown> = { ...raw };
      const token = record.InitialConfigurationToken;
      if (typeof token === "string") {
        return { InitialConfigurationToken: token };
      }
    }
    return {};
  }

  private async request(
    method: string,
    path: string,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    extraHeaders: Readonly<Record<string, string>>,
    signal: AbortSignal | undefined
  ): Promise<unknown> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed;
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
        signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new AppConfigDataClient(options)`. */
export function createClient(options: ClientOptions = {}): AppConfigDataClient {
  return new AppConfigDataClient(options);
}
