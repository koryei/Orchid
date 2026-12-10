/**
 * Zero-dependency TypeScript SDK for the Azure API Management connectivity
 * check preview API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-12`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Base path shared by every operation of this API version. */
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: `${SERVICE_PATH}/connectivityCheck`,
    operationId: "PerformConnectivityCheckAsync",
  },
];

/** Default API version pinned by the OpenAPI document. */
export const DEFAULT_API_VERSION = "2021-12-01-preview";

/** Default ARM endpoint taken from the OpenAPI `servers` block. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Source endpoint of a connectivity check. */
export interface ConnectivityCheckRequestSource {
  /** Azure region of the API Management instance performing the check. */
  readonly region?: string;
  /** Instance index used when the service is deployed to multiple units. */
  readonly instance?: number;
}

/** Destination endpoint of a connectivity check. */
export interface ConnectivityCheckRequestDestination {
  /** Hostname or IP address to connect to. */
  readonly address: string;
  /** TCP port to connect to. */
  readonly port: number;
}

/** Transport protocol probed by the connectivity check. */
export type ConnectivityCheckProtocol =
  | "TCP"
  | "HTTP"
  | "HTTPS"
  | "HTTP2"
  | "FTP"
  | "SMTP"
  | "SSH"
  | "Telnet";

/** IP version preference for the probe. */
export type PreferredIpVersion = "IPv4" | "IPv6";

/** Protocol specific knobs forwarded to the probe. */
export interface ConnectivityCheckProtocolConfiguration {
  readonly HTTPConfiguration?: {
    readonly method?: string;
    readonly path?: string;
    readonly requestHeaders?: Readonly<Record<string, string>>;
    readonly validStatusCodes?: readonly number[];
  };
  readonly TCPConfiguration?: {
    readonly connectTimeout?: number;
  };
}

/** Request payload accepted by `POST .../connectivityCheck`. */
export interface ConnectivityCheckRequest {
  readonly source?: ConnectivityCheckRequestSource;
  readonly destination: ConnectivityCheckRequestDestination;
  readonly protocol?: ConnectivityCheckProtocol;
  readonly protocolConfiguration?: ConnectivityCheckProtocolConfiguration;
  readonly preferredIPVersion?: PreferredIpVersion;
}

/** Error details returned by ARM. */
export interface ConnectivityCheckError {
  readonly code?: string;
  readonly message?: string;
}

/** One hop of the connectivity path. */
export interface ConnectivityCheckHop {
  readonly type?: string;
  readonly address?: string;
  readonly resourceId?: string;
  readonly nextHopType?: string;
  readonly latencyInMs?: number;
  readonly error?: ConnectivityCheckError;
  readonly children?: readonly ConnectivityCheckHop[];
}

/** Successful (`200`) connectivity check payload. */
export interface ConnectivityCheckResponse {
  readonly connectionStatus?: string;
  readonly hops?: readonly ConnectivityCheckHop[];
  readonly avgLatencyInMs?: number;
  readonly minLatencyInMs?: number;
  readonly maxLatencyInMs?: number;
  readonly probesSent?: number;
  readonly probesFailed?: number;
  readonly error?: ConnectivityCheckError;
}

/** Accepted (`202`) long-running operation handle. */
export interface ConnectivityCheckAccepted {
  readonly status: 202;
  /** `Location` header polling URL, when the service provides one. */
  readonly location: string | null;
  /** `Retry-After` hint in seconds, when the service provides one. */
  readonly retryAfterSeconds: number | null;
}

/** Result of {@link OrchidClient.performConnectivityCheckAsync}. */
export type ConnectivityCheckResult = ConnectivityCheckResponse | ConnectivityCheckAccepted;

/** Path parameters plus payload for the connectivity check operation. */
export interface ConnectivityCheckParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly body: ConnectivityCheckRequest;
  /** Overrides {@link DEFAULT_API_VERSION}. */
  readonly apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM root, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Static bearer token sent as `Authorization`. */
  bearerToken?: string;
  /** Async bearer token supplier (refreshed per request). */
  tokenProvider?: () => string | Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  readonly signal?: AbortSignal;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function asRecord(value: unknown): Record<string, unknown> {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

/**
 * Typed client for the Azure API Management connectivity check API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: token });
 * const result = await client.performConnectivityCheckAsync({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 *   body: { destination: { address: "example.com", port: 443 }, protocol: "HTTPS" },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly bearerToken: string | undefined;
  private readonly tokenProvider: (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.bearerToken = options.bearerToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `POST .../connectivityCheck` — performs a connectivity check between the
   * API Management service and a destination, returning hop metrics.
   */
  async performConnectivityCheckAsync(
    params: ConnectivityCheckParams,
    options: RequestOptions = {}
  ): Promise<ConnectivityCheckResult> {
    const path =
      `/subscriptions/${encodeURIComponent(params.subscriptionId)}` +
      `/resourceGroups/${encodeURIComponent(params.resourceGroupName)}` +
      `/providers/Microsoft.ApiManagement/service/${encodeURIComponent(params.serviceName)}` +
      "/connectivityCheck";
    const response = await this.request("POST", path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION }, params.body, options);
    if (response.status === 202) {
      return this.accepted(response);
    }
    return asRecord(parseBody(await response.text(), true)) as ConnectivityCheckResponse;
  }

  private accepted(response: Response): ConnectivityCheckAccepted {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "");
    return {
      status: 202,
      location: response.headers.get("Location"),
      retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
    };
  }

  private async authHeader(): Promise<string | undefined> {
    if (this.tokenProvider) {
      const token = await this.tokenProvider();
      return token.length > 0 ? `Bearer ${token}` : undefined;
    }
    if (this.bearerToken && this.bearerToken.length > 0) {
      return `Bearer ${this.bearerToken}`;
    }
    return undefined;
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(path, query);
    const authorization = await this.authHeader();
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
        if (authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(authorization));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });

        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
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
