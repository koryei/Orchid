/**
 * Zero-dependency TypeScript SDK for the Chaingateway.io API
 * (`apisguru-apis-chaingateway.io-1.0-openapi`).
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
  { method: "POST", path: "/clearAddress", operationId: "clearAddress" },
  { method: "POST", path: "/deleteAddress", operationId: "deleteAddress" },
  { method: "POST", path: "/exportAddress", operationId: "exportAddress" },
  { method: "POST", path: "/getBlock", operationId: "getBlock" },
  { method: "POST", path: "/getEthereumBalance", operationId: "getEthereumBalance" },
  { method: "POST", path: "/getExchangeRate", operationId: "getExchangeRate" },
  { method: "POST", path: "/getGasPrice", operationId: "getGasPrice" },
  { method: "POST", path: "/getLastBlockNumber", operationId: "getLastBlockNumber" },
  { method: "POST", path: "/getToken", operationId: "getToken" },
  { method: "POST", path: "/getTokenBalance", operationId: "getTokenBalance" },
  { method: "POST", path: "/getTransactions", operationId: "getTransactions" },
  { method: "POST", path: "/importAddress", operationId: "importAddress" },
  { method: "POST", path: "/listAddresses", operationId: "listAddresses" },
  { method: "POST", path: "/listFailedIPNs", operationId: "listFailedIPNs" },
  { method: "POST", path: "/listSubscribedAddresses", operationId: "listSubscribedAddresses" },
  { method: "POST", path: "/newAddress", operationId: "newAddress" },
  { method: "POST", path: "/resendFailedIPN", operationId: "resendFailedIPN" },
  { method: "POST", path: "/sendEthereum", operationId: "sendEthereum" },
  { method: "POST", path: "/sendToken", operationId: "sendToken" },
  { method: "POST", path: "/subscribeAddress", operationId: "subscribeAddress" },
  { method: "POST", path: "/unsubscribeAddress", operationId: "unsubscribeAddress" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** JSON value accepted as a request body field. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** Arbitrary JSON object accepted as a request body. */
export type JsonObject = { readonly [key: string]: JsonValue };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `Authorization` header when a call omits one. */
  apiKey?: string;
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
  /** Caller cancellation signal forwarded to the request. */
  signal?: AbortSignal;
  /** Per-call API key overriding the client key. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://eu.eth.chaingateway.io/v1";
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

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Typed client for the Chaingateway.io API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CHAINGATEWAY_KEY });
 * const rate = await client.getExchangeRate({ currency: "eur" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, string | number | boolean | undefined>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const baseUrl = new URL(base);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = baseUrl.pathname.endsWith("/") ? baseUrl.pathname.slice(0, -1) : baseUrl.pathname;
    if (basePath.length > 0 && !url.pathname.startsWith(basePath)) {
      throw new Error("Path escapes base URL prefix (path traversal blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /clearAddress` — send all ethereum funds of an address to a receiver. */
  async clearAddress(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/clearAddress", body, options);
  }

  /** `POST /deleteAddress` — delete an existing ethereum address. */
  async deleteAddress(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/deleteAddress", body, options);
  }

  /** `POST /exportAddress` — export the key store of an ethereum address. */
  async exportAddress(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/exportAddress", body, options);
  }

  /** `POST /getBlock` — information about an ethereum block. */
  async getBlock(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/getBlock", body, options);
  }

  /** `POST /getEthereumBalance` — ethereum balance of an address. */
  async getEthereumBalance(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/getEthereumBalance", body, options);
  }

  /** `POST /getExchangeRate` — current ethereum price in Euro or US Dollar. */
  async getExchangeRate(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/getExchangeRate", body, options);
  }

  /** `POST /getGasPrice` — current gas price in GWEI. */
  async getGasPrice(options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/getGasPrice", {}, options);
  }

  /** `POST /getLastBlockNumber` — block number of the last mined block. */
  async getLastBlockNumber(options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/getLastBlockNumber", {}, options);
  }

  /** `POST /getToken` — ERC20 token metadata. */
  async getToken(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/getToken", body, options);
  }

  /** `POST /getTokenBalance` — ERC20 balance of an address. */
  async getTokenBalance(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/getTokenBalance", body, options);
  }

  /** `POST /getTransactions` — details of a transaction by id. */
  async getTransactions(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/getTransactions", body, options);
  }

  /** `POST /importAddress` — import an ethereum key store. */
  async importAddress(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/importAddress", body, options);
  }

  /** `POST /listAddresses` — every ethereum address of the account. */
  async listAddresses(options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/listAddresses", {}, options);
  }

  /** `POST /listFailedIPNs` — failed instant payment notifications. */
  async listFailedIPNs(options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/listFailedIPNs", {}, options);
  }

  /** `POST /listSubscribedAddresses` — active subscriptions/IPNs. */
  async listSubscribedAddresses(options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/listSubscribedAddresses", {}, options);
  }

  /** `POST /newAddress` — generate a new ethereum address. */
  async newAddress(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/newAddress", body, options);
  }

  /** `POST /resendFailedIPN` — resend a failed IPN by id. */
  async resendFailedIPN(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/resendFailedIPN", body, options);
  }

  /** `POST /sendEthereum` — send ethereum from a controlled address. */
  async sendEthereum(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/sendEthereum", body, options);
  }

  /** `POST /sendToken` — send ERC20 tokens from a controlled address. */
  async sendToken(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/sendToken", body, options);
  }

  /** `POST /subscribeAddress` — create a subscription/IPN for an address. */
  async subscribeAddress(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/subscribeAddress", body, options);
  }

  /** `POST /unsubscribeAddress` — delete a subscription/IPN for an address. */
  async unsubscribeAddress(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.post("/unsubscribeAddress", body, options);
  }

  /** Low-level JSON `POST` helper used by every operation. */
  async post(
    path: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const result = await this.request(path, body, options);
    if (!isJsonObject(result)) {
      throw new ApiError("Expected a JSON object response", 200, result);
    }
    return result;
  }

  private requestBody(body: JsonObject): string {
    try {
      return JSON.stringify(body);
    } catch (error) {
      const message = error instanceof Error ? error.message : "circular structure";
      throw new ApiError(`Request body is not serializable: ${message}`, 0, body);
    }
  }

  private async request(
    path: string,
    body: JsonObject,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path);
    const payload = this.requestBody(body);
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
        headers.set("Content-Type", "application/json");
        const key = options.apiKey ?? this.apiKey;
        if (key !== undefined && key.length > 0) {
          headers.set("Authorization", sanitizeHeaderValue(key));
        }

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for POST ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: POST ${path}`);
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
