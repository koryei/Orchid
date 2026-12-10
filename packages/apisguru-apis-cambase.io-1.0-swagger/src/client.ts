/**
 * Zero-dependency TypeScript SDK for the Cambase.io API
 * (`apisguru-apis-cambase.io-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController` — no runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Cambase.io OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/v1/models.json", operationId: "Api::V1::Models#index" },
  { method: "POST", path: "/api/v1/models.json", operationId: "Api::V1::Models#create" },
  { method: "GET", path: "/api/v1/models/search.json", operationId: "Api::V1::Models#search" },
  { method: "GET", path: "/api/v1/models/{id}.json", operationId: "Api::V1::Models#show" },
  { method: "PATCH", path: "/api/v1/models/{id}.json", operationId: "Api::V1::Models#update" },
  { method: "PUT", path: "/api/v1/models/{id}.json", operationId: "Api::V1::Models#replace" },
  { method: "GET", path: "/api/v1/recorders.json", operationId: "Api::V1::Recorders#index" },
  { method: "POST", path: "/api/v1/recorders.json", operationId: "Api::V1::Recorders#create" },
  { method: "GET", path: "/api/v1/recorders/search.json", operationId: "Api::V1::Recorders#search" },
  { method: "GET", path: "/api/v1/recorders/{id}.json", operationId: "Api::V1::Recorders#show" },
  { method: "PATCH", path: "/api/v1/recorders/{id}.json", operationId: "Api::V1::Recorders#update" },
  { method: "PUT", path: "/api/v1/recorders/{id}.json", operationId: "Api::V1::Recorders#replace" },
  { method: "GET", path: "/api/v1/vendors.json", operationId: "Api::V1::Vendors#index" },
  { method: "POST", path: "/api/v1/vendors.json", operationId: "Api::V1::Vendors#create" },
  { method: "GET", path: "/api/v1/vendors/{id}.json", operationId: "Api::V1::Vendors#show" },
  { method: "PATCH", path: "/api/v1/vendors/{id}.json", operationId: "Api::V1::Vendors#update" },
  { method: "PUT", path: "/api/v1/vendors/{id}.json", operationId: "Api::V1::Vendors#replace" },
];

/** Any JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Value accepted as a query-string or form parameter. */
export type FormValue = string | number | boolean | null | undefined;

/** Resource identifier used in `{id}` path segments. */
export type Id = string | number;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Query parameters of `GET /api/v1/models.json` and `GET /api/v1/vendors.json`. */
export interface ListParams {
  readonly page?: number;
  readonly order?: string;
}

/** Query parameters of `GET /api/v1/models/search.json`. */
export interface ModelSearchParams {
  readonly page?: number;
  readonly "q[model_cont]"?: string;
  readonly "q[manufacturer_name_cont]"?: string;
  readonly "q[shape_eq]"?: string;
  readonly "q[resolution_eq]"?: string;
  readonly "q[onvif_true]"?: string;
  readonly "q[psia_true]"?: string;
  readonly "q[ptz_true]"?: string;
  readonly "q[infrared_true]"?: string;
  readonly "q[varifocal_true]"?: string;
  readonly "q[sd_card_true]"?: string;
  readonly "q[upnp_true]"?: string;
  readonly "q[audio_in_true]"?: string;
  readonly "q[audio_out_true]"?: string;
}

/** Query parameters of `GET /api/v1/recorders/search.json`. */
export interface RecorderSearchParams {
  readonly page?: number;
  readonly "q[model_cont]"?: string;
  readonly "q[vendor_name_cont]"?: string;
  readonly "q[sdhc_eq]"?: string;
  readonly "q[type_eq]"?: string;
  readonly "q[resolution_eq]"?: string;
  readonly "q[input_channels_eq]"?: string;
  readonly "q[playback_channels_eq]"?: string;
  readonly "q[onvif_true]"?: string;
  readonly "q[psia_true]"?: string;
  readonly "q[ptz_true]"?: string;
  readonly "q[sd_card_true]"?: string;
  readonly "q[upnp_true]"?: string;
  readonly "q[audio_in_true]"?: string;
  readonly "q[audio_out_true]"?: string;
  readonly "q[hdmi_true]"?: string;
  readonly "q[hot_swap_true]"?: string;
  readonly "q[support_3rdparty_true]"?: string;
  readonly "q[digital_io_true]"?: string;
}

/** Optional model attributes shared by create and update bodies. */
interface ModelAttributes {
  readonly "model[model]"?: string;
  readonly "model[shape]"?: string;
  readonly "model[resolution]"?: string;
  readonly "model[onvif]"?: string;
  readonly "model[psia]"?: string;
  readonly "model[ptz]"?: string;
  readonly "model[infrared]"?: string;
  readonly "model[varifocal]"?: string;
  readonly "model[sd_card]"?: string;
  readonly "model[upnp]"?: string;
  readonly "model[audio_in]"?: string;
  readonly "model[audio_out]"?: string;
  readonly "model[default_username]"?: string;
  readonly "model[default_password]"?: string;
  readonly "model[jpeg_url]"?: string;
  readonly "model[h264_url]"?: string;
  readonly "model[mjpeg_url]"?: string;
}

/** Form body of `POST /api/v1/models.json`. */
export interface ModelCreateInput extends ModelAttributes {
  readonly vendor_id: string;
  readonly "model[model]": string;
}

/** Form body of `PATCH`/`PUT /api/v1/models/{id}.json`. */
export interface ModelUpdateInput extends ModelAttributes {
  readonly vendor_id: string;
}

/** Optional recorder attributes shared by create and update bodies. */
interface RecorderAttributes {
  readonly "recorder[model]"?: string;
  readonly "recorder[name]"?: string;
  readonly "recorder[recorder_type]"?: string;
  readonly "recorder[resolution]"?: string;
  readonly "recorder[onvif]"?: string;
  readonly "recorder[psia]"?: string;
  readonly "recorder[ptz]"?: string;
  readonly "recorder[discontinued]"?: string;
  readonly "recorder[support_3rdparty]"?: string;
  readonly "recorder[sd_card]"?: string;
  readonly "recorder[upnp]"?: string;
  readonly "recorder[hot_swap]"?: string;
  readonly "recorder[hdmi]"?: string;
  readonly "recorder[digital_io]"?: string;
  readonly "recorder[audio_in]"?: string;
  readonly "recorder[audio_out]"?: string;
  readonly "recorder[input_channels]"?: string;
  readonly "recorder[playback_channels]"?: string;
  readonly "recorder[usb]"?: string;
  readonly "recorder[sdhc]"?: string;
  readonly "recorder[mobile_access]"?: string;
  readonly "recorder[alarms]"?: string;
  readonly "recorder[raid_support]"?: string;
  readonly "recorder[storage]"?: string;
  readonly "recorder[additional_information]"?: string;
  readonly "recorder[default_username]"?: string;
  readonly "recorder[default_password]"?: string;
  readonly "recorder[jpeg_url]"?: string;
  readonly "recorder[h264_url]"?: string;
  readonly "recorder[mjpeg_url]"?: string;
  readonly "recorder[official_url]"?: string;
}

/** Form body of `POST /api/v1/recorders.json`. */
export interface RecorderCreateInput extends RecorderAttributes {
  readonly vendor_id: string;
  readonly "recorder[model]": string;
  readonly "recorder[name]": string;
  readonly "recorder[recorder_type]": string;
}

/** Form body of `PATCH`/`PUT /api/v1/recorders/{id}.json`. */
export interface RecorderUpdateInput extends RecorderAttributes {
  readonly vendor_id?: string;
}

/** Form body of `POST /api/v1/vendors.json`. */
export interface VendorCreateInput {
  readonly "vendor[name]": string;
  readonly "vendor[info]"?: string;
  readonly "vendor[url]"?: string;
  readonly "vendor[mac]"?: string;
}

/** Form body of `PATCH`/`PUT /api/v1/vendors/{id}.json`. */
export interface VendorUpdateInput {
  readonly "vendor[name]"?: string;
  readonly "vendor[info]"?: string;
  readonly "vendor[url]"?: string;
  readonly "vendor[mac]"?: string;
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

const DEFAULT_BASE_URL = "http://api.cambase.io";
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

function parseBody(text: string, ok: boolean): JsonValue {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function appendQuery(url: URL, query: object): void {
  for (const [key, raw] of Object.entries(query) as [string, FormValue][]) {
    if (raw === undefined || raw === null || raw === "") {
      continue;
    }
    url.searchParams.append(key, String(raw));
  }
}

function formBody(body: object): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, raw] of Object.entries(body) as [string, FormValue][]) {
    if (raw === undefined || raw === null) {
      continue;
    }
    params.append(key, String(raw));
  }
  return params;
}

function fillPath(template: string, params: Record<string, Id>): string {
  return template.replace(/\{([^}]+)\}/g, (match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    if (raw.length === 0 || /[/\\]/.test(raw) || raw.includes("..")) {
      throw new Error(`Unsafe path parameter: ${name}`);
    }
    for (const char of raw) {
      if (char.charCodeAt(0) < 32) {
        throw new Error(`Unsafe path parameter: ${name}`);
      }
    }
    return encodeURIComponent(raw);
  }).replace(/\{[^}]+\}/g, (match: string) => {
    if (match.length > 0) {
      throw new Error(`Unresolved path parameter in template: ${match}`);
    }
    return match;
  });
}

interface SendInit {
  readonly query?: object;
  readonly pathParams?: Record<string, Id>;
  readonly form?: object;
  readonly options?: RequestOptions;
}

/**
 * Typed client for the Cambase.io camera hardware database API.
 *
 * @example
 * const client = new OrchidClient();
 * const vendors = await client.listVendors({ page: 1 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: object, pathParams?: Record<string, Id>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = pathParams ? fillPath(path, pathParams) : path;
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (query) {
      appendQuery(url, query);
    }
    return url;
  }

  /** `GET /api/v1/models.json` — fetches all models. */
  listModels(params: ListParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/api/v1/models.json", { query: params, options });
  }

  /** `POST /api/v1/models.json` — creates a new model. */
  createModel(body: ModelCreateInput, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("POST", "/api/v1/models.json", { form: body, options });
  }

  /** `GET /api/v1/models/search.json` — searches all models. */
  searchModels(params: ModelSearchParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/api/v1/models/search.json", { query: params, options });
  }

  /** `GET /api/v1/models/{id}.json` — fetches a single model. */
  getModel(id: Id, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/api/v1/models/{id}.json", { pathParams: { id }, options });
  }

  /** `PATCH /api/v1/models/{id}.json` — updates an existing model. */
  updateModel(id: Id, body: ModelUpdateInput, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("PATCH", "/api/v1/models/{id}.json", { pathParams: { id }, form: body, options });
  }

  /** `PUT /api/v1/models/{id}.json` — replaces an existing model. */
  replaceModel(id: Id, body: ModelUpdateInput, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("PUT", "/api/v1/models/{id}.json", { pathParams: { id }, form: body, options });
  }

  /** `GET /api/v1/recorders.json` — fetches all recorders. */
  listRecorders(params: ListParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/api/v1/recorders.json", { query: params, options });
  }

  /** `POST /api/v1/recorders.json` — creates a new recorder. */
  createRecorder(body: RecorderCreateInput, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("POST", "/api/v1/recorders.json", { form: body, options });
  }

  /** `GET /api/v1/recorders/search.json` — searches all recorders. */
  searchRecorders(params: RecorderSearchParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/api/v1/recorders/search.json", { query: params, options });
  }

  /** `GET /api/v1/recorders/{id}.json` — fetches a single recorder. */
  getRecorder(id: Id, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/api/v1/recorders/{id}.json", { pathParams: { id }, options });
  }

  /** `PATCH /api/v1/recorders/{id}.json` — updates an existing recorder. */
  updateRecorder(id: Id, body: RecorderUpdateInput, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("PATCH", "/api/v1/recorders/{id}.json", { pathParams: { id }, form: body, options });
  }

  /** `PUT /api/v1/recorders/{id}.json` — replaces an existing recorder. */
  replaceRecorder(id: Id, body: RecorderUpdateInput, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("PUT", "/api/v1/recorders/{id}.json", { pathParams: { id }, form: body, options });
  }

  /** `GET /api/v1/vendors.json` — fetches all vendors. */
  listVendors(params: ListParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/api/v1/vendors.json", { query: params, options });
  }

  /** `POST /api/v1/vendors.json` — creates a new vendor. */
  createVendor(body: VendorCreateInput, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("POST", "/api/v1/vendors.json", { form: body, options });
  }

  /** `GET /api/v1/vendors/{id}.json` — fetches a single vendor. */
  getVendor(id: Id, params: ListParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/api/v1/vendors/{id}.json", {
      pathParams: { id },
      query: params,
      options,
    });
  }

  /** `PATCH /api/v1/vendors/{id}.json` — updates an existing vendor. */
  updateVendor(id: Id, body: VendorUpdateInput, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("PATCH", "/api/v1/vendors/{id}.json", { pathParams: { id }, form: body, options });
  }

  /** `PUT /api/v1/vendors/{id}.json` — replaces an existing vendor. */
  replaceVendor(id: Id, body: VendorUpdateInput, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("PUT", "/api/v1/vendors/{id}.json", { pathParams: { id }, form: body, options });
  }

  private async send(method: string, path: string, init: SendInit = {}): Promise<JsonValue> {
    const url = this.buildUrl(path, init.query, init.pathParams);
    const payload = init.form ? formBody(init.form).toString() : undefined;
    const signal = init.options?.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          requestInit.body = payload;
        }
        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
