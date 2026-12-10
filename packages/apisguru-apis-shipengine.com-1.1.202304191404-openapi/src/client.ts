/**
 * Zero-dependency TypeScript SDK for the ShipEngine API
 * (`apisguru-apis-shipengine.com-1.1.202304191404-openapi`).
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
  { method: "GET", path: "/v1/account/settings", operationId: "list_account_settings" },
  { method: "GET", path: "/v1/account/settings/images", operationId: "list_account_images" },
  { method: "POST", path: "/v1/account/settings/images", operationId: "create_account_image" },
  { method: "DELETE", path: "/v1/account/settings/images/{label_image_id}", operationId: "delete_account_image_by_id" },
  { method: "GET", path: "/v1/account/settings/images/{label_image_id}", operationId: "get_account_settings_images_by_id" },
  { method: "PUT", path: "/v1/account/settings/images/{label_image_id}", operationId: "update_account_settings_images_by_id" },
  { method: "PUT", path: "/v1/addresses/recognize", operationId: "parse_address" },
  { method: "POST", path: "/v1/addresses/validate", operationId: "validate_address" },
  { method: "GET", path: "/v1/batches", operationId: "list_batches" },
  { method: "POST", path: "/v1/batches", operationId: "create_batch" },
  { method: "GET", path: "/v1/batches/external_batch_id/{external_batch_id}", operationId: "get_batch_by_external_id" },
  { method: "DELETE", path: "/v1/batches/{batch_id}", operationId: "delete_batch" },
  { method: "GET", path: "/v1/batches/{batch_id}", operationId: "get_batch_by_id" },
  { method: "PUT", path: "/v1/batches/{batch_id}", operationId: "update_batch" },
  { method: "POST", path: "/v1/batches/{batch_id}/add", operationId: "add_to_batch" },
  { method: "GET", path: "/v1/batches/{batch_id}/errors", operationId: "list_batch_errors" },
  { method: "POST", path: "/v1/batches/{batch_id}/process/labels", operationId: "process_batch" },
  { method: "POST", path: "/v1/batches/{batch_id}/remove", operationId: "remove_from_batch" },
  { method: "GET", path: "/v1/carriers", operationId: "list_carriers" },
  { method: "GET", path: "/v1/carriers/{carrier_id}", operationId: "get_carrier_by_id" },
  { method: "PUT", path: "/v1/carriers/{carrier_id}/add_funds", operationId: "add_funds_to_carrier" },
  { method: "GET", path: "/v1/carriers/{carrier_id}/options", operationId: "get_carrier_options" },
  { method: "GET", path: "/v1/carriers/{carrier_id}/packages", operationId: "list_carrier_package_types" },
  { method: "GET", path: "/v1/carriers/{carrier_id}/services", operationId: "list_carrier_services" },
  { method: "POST", path: "/v1/connections/carriers/{carrier_name}", operationId: "connect_carrier" },
  { method: "DELETE", path: "/v1/connections/carriers/{carrier_name}/{carrier_id}", operationId: "disconnect_carrier" },
  { method: "GET", path: "/v1/connections/carriers/{carrier_name}/{carrier_id}/settings", operationId: "get_carrier_settings" },
  { method: "PUT", path: "/v1/connections/carriers/{carrier_name}/{carrier_id}/settings", operationId: "update_carrier_settings" },
  { method: "DELETE", path: "/v1/connections/insurance/shipsurance", operationId: "disconnect_insurer" },
  { method: "POST", path: "/v1/connections/insurance/shipsurance", operationId: "connect_insurer" },
  { method: "GET", path: "/v1/downloads/{dir}/{subdir}/{filename}", operationId: "download_file" },
  { method: "GET", path: "/v1/environment/webhooks", operationId: "list_webhooks" },
  { method: "POST", path: "/v1/environment/webhooks", operationId: "create_webhook" },
  { method: "DELETE", path: "/v1/environment/webhooks/{webhook_id}", operationId: "delete_webhook" },
  { method: "GET", path: "/v1/environment/webhooks/{webhook_id}", operationId: "get_webhook_by_id" },
  { method: "PUT", path: "/v1/environment/webhooks/{webhook_id}", operationId: "update_webhook" },
  { method: "PATCH", path: "/v1/insurance/shipsurance/add_funds", operationId: "add_funds_to_insurance" },
  { method: "GET", path: "/v1/insurance/shipsurance/balance", operationId: "get_insurance_balance" },
  { method: "GET", path: "/v1/labels", operationId: "list_labels" },
  { method: "POST", path: "/v1/labels", operationId: "create_label" },
  { method: "GET", path: "/v1/labels/external_shipment_id/{external_shipment_id}", operationId: "get_label_by_external_shipment_id" },
  { method: "POST", path: "/v1/labels/rates/{rate_id}", operationId: "create_label_from_rate" },
  { method: "POST", path: "/v1/labels/shipment/{shipment_id}", operationId: "create_label_from_shipment" },
  { method: "GET", path: "/v1/labels/{label_id}", operationId: "get_label_by_id" },
  { method: "POST", path: "/v1/labels/{label_id}/return", operationId: "create_return_label" },
  { method: "GET", path: "/v1/labels/{label_id}/track", operationId: "get_tracking_log_from_label" },
  { method: "PUT", path: "/v1/labels/{label_id}/void", operationId: "void_label" },
  { method: "GET", path: "/v1/manifests", operationId: "list_manifests" },
  { method: "POST", path: "/v1/manifests", operationId: "create_manifest" },
  { method: "GET", path: "/v1/manifests/requests/{manifest_request_id}", operationId: "get_manifest_request_by_id" },
  { method: "GET", path: "/v1/manifests/{manifest_id}", operationId: "get_manifest_by_id" },
  { method: "GET", path: "/v1/packages", operationId: "list_package_types" },
  { method: "POST", path: "/v1/packages", operationId: "create_package_type" },
  { method: "DELETE", path: "/v1/packages/{package_id}", operationId: "delete_package_type" },
  { method: "GET", path: "/v1/packages/{package_id}", operationId: "get_package_type_by_id" },
  { method: "PUT", path: "/v1/packages/{package_id}", operationId: "update_package_type" },
  { method: "GET", path: "/v1/pickups", operationId: "list_scheduled_pickups" },
  { method: "POST", path: "/v1/pickups", operationId: "schedule_pickup" },
  { method: "DELETE", path: "/v1/pickups/{pickup_id}", operationId: "delete_scheduled_pickup" },
  { method: "GET", path: "/v1/pickups/{pickup_id}", operationId: "get_pickup_by_id" },
  { method: "POST", path: "/v1/rates", operationId: "calculate_rates" },
  { method: "POST", path: "/v1/rates/bulk", operationId: "compare_bulk_rates" },
  { method: "POST", path: "/v1/rates/estimate", operationId: "estimate_rates" },
  { method: "GET", path: "/v1/rates/{rate_id}", operationId: "get_rate_by_id" },
  { method: "POST", path: "/v1/service_points/list", operationId: "service_points_list" },
  { method: "GET", path: "/v1/service_points/{carrier_code}/{country_code}/{service_point_id}", operationId: "service_points_get_by_id" },
  { method: "GET", path: "/v1/shipments", operationId: "list_shipments" },
  { method: "POST", path: "/v1/shipments", operationId: "create_shipments" },
  { method: "GET", path: "/v1/shipments/external_shipment_id/{external_shipment_id}", operationId: "get_shipment_by_external_id" },
  { method: "PUT", path: "/v1/shipments/recognize", operationId: "parse_shipment" },
  { method: "GET", path: "/v1/shipments/{shipment_id}", operationId: "get_shipment_by_id" },
  { method: "PUT", path: "/v1/shipments/{shipment_id}", operationId: "update_shipment" },
  { method: "PUT", path: "/v1/shipments/{shipment_id}/cancel", operationId: "cancel_shipments" },
  { method: "GET", path: "/v1/shipments/{shipment_id}/rates", operationId: "list_shipment_rates" },
  { method: "DELETE", path: "/v1/shipments/{shipment_id}/tags/{tag_name}", operationId: "untag_shipment" },
  { method: "POST", path: "/v1/shipments/{shipment_id}/tags/{tag_name}", operationId: "tag_shipment" },
  { method: "GET", path: "/v1/tags", operationId: "list_tags" },
  { method: "DELETE", path: "/v1/tags/{tag_name}", operationId: "delete_tag" },
  { method: "POST", path: "/v1/tags/{tag_name}", operationId: "create_tag" },
  { method: "PUT", path: "/v1/tags/{tag_name}/{new_tag_name}", operationId: "rename_tag" },
  { method: "POST", path: "/v1/tokens/ephemeral", operationId: "tokens_get_ephemeral_token" },
  { method: "GET", path: "/v1/tracking", operationId: "get_tracking_log" },
  { method: "POST", path: "/v1/tracking/start", operationId: "start_tracking" },
  { method: "POST", path: "/v1/tracking/stop", operationId: "stop_tracking" },
  { method: "GET", path: "/v1/warehouses", operationId: "list_warehouses" },
  { method: "POST", path: "/v1/warehouses", operationId: "create_warehouse" },
  { method: "DELETE", path: "/v1/warehouses/{warehouse_id}", operationId: "delete_warehouse" },
  { method: "GET", path: "/v1/warehouses/{warehouse_id}", operationId: "get_warehouse_by_id" },
  { method: "PUT", path: "/v1/warehouses/{warehouse_id}", operationId: "update_warehouse" },
  { method: "PUT", path: "/v1/warehouses/{warehouse_id}/settings", operationId: "update_warehouse_settings" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** JSON-compatible request payload. */
export type JsonBody = Record<string, unknown> | readonly unknown[];

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent in the `API-Key` header. */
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
  signal?: AbortSignal;
}

/** Request description shared by every generated method. */
export interface OperationRequest {
  /** Values for the `{placeholder}` segments of the path. */
  path?: Record<string, string | number>;
  /** Query-string parameters (arrays repeat the key). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: JsonBody;
  /** Per-call abort signal. */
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

const DEFAULT_BASE_URL = "https://api.shipengine.com";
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

/**
 * Typed client for the ShipEngine API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SHIPENGINE_API_KEY });
 * const carriers = await client.listCarriers();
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Substitute `{placeholders}` in a path template and reject leftovers. */
  resolvePath(template: string, params: Record<string, string | number> = {}): string {
    const resolved = template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    if (/\{[^}]+\}/.test(resolved)) {
      throw new Error(`Unresolved path parameter in ${template}`);
    }
    return resolved;
  }

  /** Execute an arbitrary operation described by {@link OperationRequest}. */
  async request<T>(
    method: string,
    pathTemplate: string,
    operation: OperationRequest = {}
  ): Promise<T> {
    const path = this.resolvePath(pathTemplate, operation.path);
    const url = this.buildUrl(path, operation.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      operation.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          headers.set("API-Key", sanitizeHeaderValue(this.apiKey));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (operation.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(operation.body);
        }

        const response = await this.fetchFn(url, init);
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
        operation.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /v1/account/settings` */
  listAccountSettings(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/account/settings", { signal: options.signal });
  }

  /** `GET /v1/account/settings/images` */
  listAccountImages(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/account/settings/images", { signal: options.signal });
  }

  /** `POST /v1/account/settings/images` */
  createAccountImage(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/account/settings/images", { body, signal: options.signal });
  }

  /** `DELETE /v1/account/settings/images/{label_image_id}` */
  deleteAccountImageById(labelImageId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/v1/account/settings/images/{label_image_id}", {
      path: { label_image_id: labelImageId },
      signal: options.signal,
    });
  }

  /** `GET /v1/account/settings/images/{label_image_id}` */
  getAccountSettingsImagesById(labelImageId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/account/settings/images/{label_image_id}", {
      path: { label_image_id: labelImageId },
      signal: options.signal,
    });
  }

  /** `PUT /v1/account/settings/images/{label_image_id}` */
  updateAccountSettingsImagesById(labelImageId: string, body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/v1/account/settings/images/{label_image_id}", {
      path: { label_image_id: labelImageId },
      body,
      signal: options.signal,
    });
  }

  /** `PUT /v1/addresses/recognize` */
  parseAddress(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/v1/addresses/recognize", { body, signal: options.signal });
  }

  /** `POST /v1/addresses/validate` */
  validateAddress(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/addresses/validate", { body, signal: options.signal });
  }

  /** `GET /v1/batches` */
  listBatches(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/batches", { query, signal: options.signal });
  }

  /** `POST /v1/batches` */
  createBatch(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/batches", { body, signal: options.signal });
  }

  /** `GET /v1/batches/external_batch_id/{external_batch_id}` */
  getBatchByExternalId(externalBatchId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/batches/external_batch_id/{external_batch_id}", {
      path: { external_batch_id: externalBatchId },
      signal: options.signal,
    });
  }

  /** `DELETE /v1/batches/{batch_id}` */
  deleteBatch(batchId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/v1/batches/{batch_id}", {
      path: { batch_id: batchId },
      signal: options.signal,
    });
  }

  /** `GET /v1/batches/{batch_id}` */
  getBatchById(batchId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/batches/{batch_id}", {
      path: { batch_id: batchId },
      signal: options.signal,
    });
  }

  /** `PUT /v1/batches/{batch_id}` */
  updateBatch(batchId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/v1/batches/{batch_id}", {
      path: { batch_id: batchId },
      signal: options.signal,
    });
  }

  /** `POST /v1/batches/{batch_id}/add` */
  addToBatch(batchId: string, body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/batches/{batch_id}/add", {
      path: { batch_id: batchId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1/batches/{batch_id}/errors` */
  listBatchErrors(
    batchId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/v1/batches/{batch_id}/errors", {
      path: { batch_id: batchId },
      query,
      signal: options.signal,
    });
  }

  /** `POST /v1/batches/{batch_id}/process/labels` */
  processBatch(batchId: string, body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/batches/{batch_id}/process/labels", {
      path: { batch_id: batchId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/batches/{batch_id}/remove` */
  removeFromBatch(batchId: string, body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/batches/{batch_id}/remove", {
      path: { batch_id: batchId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1/carriers` */
  listCarriers(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/carriers", { signal: options.signal });
  }

  /** `GET /v1/carriers/{carrier_id}` */
  getCarrierById(carrierId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/carriers/{carrier_id}", {
      path: { carrier_id: carrierId },
      signal: options.signal,
    });
  }

  /** `PUT /v1/carriers/{carrier_id}/add_funds` */
  addFundsToCarrier(carrierId: string, body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/v1/carriers/{carrier_id}/add_funds", {
      path: { carrier_id: carrierId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1/carriers/{carrier_id}/options` */
  getCarrierOptions(carrierId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/carriers/{carrier_id}/options", {
      path: { carrier_id: carrierId },
      signal: options.signal,
    });
  }

  /** `GET /v1/carriers/{carrier_id}/packages` */
  listCarrierPackageTypes(carrierId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/carriers/{carrier_id}/packages", {
      path: { carrier_id: carrierId },
      signal: options.signal,
    });
  }

  /** `GET /v1/carriers/{carrier_id}/services` */
  listCarrierServices(carrierId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/carriers/{carrier_id}/services", {
      path: { carrier_id: carrierId },
      signal: options.signal,
    });
  }

  /** `POST /v1/connections/carriers/{carrier_name}` */
  connectCarrier(carrierName: string, body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/connections/carriers/{carrier_name}", {
      path: { carrier_name: carrierName },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /v1/connections/carriers/{carrier_name}/{carrier_id}` */
  disconnectCarrier(carrierName: string, carrierId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/v1/connections/carriers/{carrier_name}/{carrier_id}", {
      path: { carrier_name: carrierName, carrier_id: carrierId },
      signal: options.signal,
    });
  }

  /** `GET /v1/connections/carriers/{carrier_name}/{carrier_id}/settings` */
  getCarrierSettings(carrierName: string, carrierId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/connections/carriers/{carrier_name}/{carrier_id}/settings", {
      path: { carrier_name: carrierName, carrier_id: carrierId },
      signal: options.signal,
    });
  }

  /** `PUT /v1/connections/carriers/{carrier_name}/{carrier_id}/settings` */
  updateCarrierSettings(
    carrierName: string,
    carrierId: string,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", "/v1/connections/carriers/{carrier_name}/{carrier_id}/settings", {
      path: { carrier_name: carrierName, carrier_id: carrierId },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /v1/connections/insurance/shipsurance` */
  disconnectInsurer(options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/v1/connections/insurance/shipsurance", { signal: options.signal });
  }

  /** `POST /v1/connections/insurance/shipsurance` */
  connectInsurer(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/connections/insurance/shipsurance", { body, signal: options.signal });
  }

  /** `GET /v1/downloads/{dir}/{subdir}/{filename}` */
  downloadFile(
    dir: string,
    subdir: string,
    filename: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/v1/downloads/{dir}/{subdir}/{filename}", {
      path: { dir, subdir, filename },
      query,
      signal: options.signal,
    });
  }

  /** `GET /v1/environment/webhooks` */
  listWebhooks(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/environment/webhooks", { signal: options.signal });
  }

  /** `POST /v1/environment/webhooks` */
  createWebhook(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/environment/webhooks", { body, signal: options.signal });
  }

  /** `DELETE /v1/environment/webhooks/{webhook_id}` */
  deleteWebhook(webhookId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/v1/environment/webhooks/{webhook_id}", {
      path: { webhook_id: webhookId },
      signal: options.signal,
    });
  }

  /** `GET /v1/environment/webhooks/{webhook_id}` */
  getWebhookById(webhookId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/environment/webhooks/{webhook_id}", {
      path: { webhook_id: webhookId },
      signal: options.signal,
    });
  }

  /** `PUT /v1/environment/webhooks/{webhook_id}` */
  updateWebhook(webhookId: string, body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/v1/environment/webhooks/{webhook_id}", {
      path: { webhook_id: webhookId },
      body,
      signal: options.signal,
    });
  }

  /** `PATCH /v1/insurance/shipsurance/add_funds` */
  addFundsToInsurance(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PATCH", "/v1/insurance/shipsurance/add_funds", { body, signal: options.signal });
  }

  /** `GET /v1/insurance/shipsurance/balance` */
  getInsuranceBalance(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/insurance/shipsurance/balance", { signal: options.signal });
  }

  /** `GET /v1/labels` */
  listLabels(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/labels", { query, signal: options.signal });
  }

  /** `POST /v1/labels` */
  createLabel(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/labels", { body, signal: options.signal });
  }

  /** `GET /v1/labels/external_shipment_id/{external_shipment_id}` */
  getLabelByExternalShipmentId(
    externalShipmentId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/v1/labels/external_shipment_id/{external_shipment_id}", {
      path: { external_shipment_id: externalShipmentId },
      query,
      signal: options.signal,
    });
  }

  /** `POST /v1/labels/rates/{rate_id}` */
  createLabelFromRate(rateId: string, body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/labels/rates/{rate_id}", {
      path: { rate_id: rateId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/labels/shipment/{shipment_id}` */
  createLabelFromShipment(shipmentId: string, body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/labels/shipment/{shipment_id}", {
      path: { shipment_id: shipmentId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1/labels/{label_id}` */
  getLabelById(
    labelId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/v1/labels/{label_id}", {
      path: { label_id: labelId },
      query,
      signal: options.signal,
    });
  }

  /** `POST /v1/labels/{label_id}/return` */
  createReturnLabel(labelId: string, body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/labels/{label_id}/return", {
      path: { label_id: labelId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1/labels/{label_id}/track` */
  getTrackingLogFromLabel(labelId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/labels/{label_id}/track", {
      path: { label_id: labelId },
      signal: options.signal,
    });
  }

  /** `PUT /v1/labels/{label_id}/void` */
  voidLabel(labelId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/v1/labels/{label_id}/void", {
      path: { label_id: labelId },
      signal: options.signal,
    });
  }

  /** `GET /v1/manifests` */
  listManifests(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/manifests", { query, signal: options.signal });
  }

  /** `POST /v1/manifests` */
  createManifest(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/manifests", { body, signal: options.signal });
  }

  /** `GET /v1/manifests/requests/{manifest_request_id}` */
  getManifestRequestById(manifestRequestId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/manifests/requests/{manifest_request_id}", {
      path: { manifest_request_id: manifestRequestId },
      signal: options.signal,
    });
  }

  /** `GET /v1/manifests/{manifest_id}` */
  getManifestById(manifestId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/manifests/{manifest_id}", {
      path: { manifest_id: manifestId },
      signal: options.signal,
    });
  }

  /** `GET /v1/packages` */
  listPackageTypes(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/packages", { signal: options.signal });
  }

  /** `POST /v1/packages` */
  createPackageType(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/packages", { body, signal: options.signal });
  }

  /** `DELETE /v1/packages/{package_id}` */
  deletePackageType(packageId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/v1/packages/{package_id}", {
      path: { package_id: packageId },
      signal: options.signal,
    });
  }

  /** `GET /v1/packages/{package_id}` */
  getPackageTypeById(packageId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/packages/{package_id}", {
      path: { package_id: packageId },
      signal: options.signal,
    });
  }

  /** `PUT /v1/packages/{package_id}` */
  updatePackageType(packageId: string, body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/v1/packages/{package_id}", {
      path: { package_id: packageId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1/pickups` */
  listScheduledPickups(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/pickups", { query, signal: options.signal });
  }

  /** `POST /v1/pickups` */
  schedulePickup(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/pickups", { body, signal: options.signal });
  }

  /** `DELETE /v1/pickups/{pickup_id}` */
  deleteScheduledPickup(pickupId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/v1/pickups/{pickup_id}", {
      path: { pickup_id: pickupId },
      signal: options.signal,
    });
  }

  /** `GET /v1/pickups/{pickup_id}` */
  getPickupById(pickupId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/pickups/{pickup_id}", {
      path: { pickup_id: pickupId },
      signal: options.signal,
    });
  }

  /** `POST /v1/rates` */
  calculateRates(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/rates", { body, signal: options.signal });
  }

  /** `POST /v1/rates/bulk` */
  compareBulkRates(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/rates/bulk", { body, signal: options.signal });
  }

  /** `POST /v1/rates/estimate` */
  estimateRates(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/rates/estimate", { body, signal: options.signal });
  }

  /** `GET /v1/rates/{rate_id}` */
  getRateById(rateId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/rates/{rate_id}", {
      path: { rate_id: rateId },
      signal: options.signal,
    });
  }

  /** `POST /v1/service_points/list` */
  servicePointsList(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/service_points/list", { body, signal: options.signal });
  }

  /** `GET /v1/service_points/{carrier_code}/{country_code}/{service_point_id}` */
  servicePointsGetById(
    carrierCode: string,
    countryCode: string,
    servicePointId: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/v1/service_points/{carrier_code}/{country_code}/{service_point_id}", {
      path: {
        carrier_code: carrierCode,
        country_code: countryCode,
        service_point_id: servicePointId,
      },
      signal: options.signal,
    });
  }

  /** `GET /v1/shipments` */
  listShipments(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/shipments", { query, signal: options.signal });
  }

  /** `POST /v1/shipments` */
  createShipments(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/shipments", { body, signal: options.signal });
  }

  /** `GET /v1/shipments/external_shipment_id/{external_shipment_id}` */
  getShipmentByExternalId(externalShipmentId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/shipments/external_shipment_id/{external_shipment_id}", {
      path: { external_shipment_id: externalShipmentId },
      signal: options.signal,
    });
  }

  /** `PUT /v1/shipments/recognize` */
  parseShipment(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/v1/shipments/recognize", { body, signal: options.signal });
  }

  /** `GET /v1/shipments/{shipment_id}` */
  getShipmentById(shipmentId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/shipments/{shipment_id}", {
      path: { shipment_id: shipmentId },
      signal: options.signal,
    });
  }

  /** `PUT /v1/shipments/{shipment_id}` */
  updateShipment(shipmentId: string, body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/v1/shipments/{shipment_id}", {
      path: { shipment_id: shipmentId },
      body,
      signal: options.signal,
    });
  }

  /** `PUT /v1/shipments/{shipment_id}/cancel` */
  cancelShipments(shipmentId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/v1/shipments/{shipment_id}/cancel", {
      path: { shipment_id: shipmentId },
      signal: options.signal,
    });
  }

  /** `GET /v1/shipments/{shipment_id}/rates` */
  listShipmentRates(
    shipmentId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/v1/shipments/{shipment_id}/rates", {
      path: { shipment_id: shipmentId },
      query,
      signal: options.signal,
    });
  }

  /** `DELETE /v1/shipments/{shipment_id}/tags/{tag_name}` */
  untagShipment(shipmentId: string, tagName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/v1/shipments/{shipment_id}/tags/{tag_name}", {
      path: { shipment_id: shipmentId, tag_name: tagName },
      signal: options.signal,
    });
  }

  /** `POST /v1/shipments/{shipment_id}/tags/{tag_name}` */
  tagShipment(shipmentId: string, tagName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/shipments/{shipment_id}/tags/{tag_name}", {
      path: { shipment_id: shipmentId, tag_name: tagName },
      signal: options.signal,
    });
  }

  /** `GET /v1/tags` */
  listTags(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/tags", { signal: options.signal });
  }

  /** `DELETE /v1/tags/{tag_name}` */
  deleteTag(tagName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/v1/tags/{tag_name}", {
      path: { tag_name: tagName },
      signal: options.signal,
    });
  }

  /** `POST /v1/tags/{tag_name}` */
  createTag(tagName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/tags/{tag_name}", {
      path: { tag_name: tagName },
      signal: options.signal,
    });
  }

  /** `PUT /v1/tags/{tag_name}/{new_tag_name}` */
  renameTag(tagName: string, newTagName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/v1/tags/{tag_name}/{new_tag_name}", {
      path: { tag_name: tagName, new_tag_name: newTagName },
      signal: options.signal,
    });
  }

  /** `POST /v1/tokens/ephemeral` */
  tokensGetEphemeralToken(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/tokens/ephemeral", { query, signal: options.signal });
  }

  /** `GET /v1/tracking` */
  getTrackingLog(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/tracking", { query, signal: options.signal });
  }

  /** `POST /v1/tracking/start` */
  startTracking(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/tracking/start", { query, signal: options.signal });
  }

  /** `POST /v1/tracking/stop` */
  stopTracking(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/tracking/stop", { query, signal: options.signal });
  }

  /** `GET /v1/warehouses` */
  listWarehouses(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/warehouses", { signal: options.signal });
  }

  /** `POST /v1/warehouses` */
  createWarehouse(body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/warehouses", { body, signal: options.signal });
  }

  /** `DELETE /v1/warehouses/{warehouse_id}` */
  deleteWarehouse(warehouseId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/v1/warehouses/{warehouse_id}", {
      path: { warehouse_id: warehouseId },
      signal: options.signal,
    });
  }

  /** `GET /v1/warehouses/{warehouse_id}` */
  getWarehouseById(warehouseId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/warehouses/{warehouse_id}", {
      path: { warehouse_id: warehouseId },
      signal: options.signal,
    });
  }

  /** `PUT /v1/warehouses/{warehouse_id}` */
  updateWarehouse(warehouseId: string, body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/v1/warehouses/{warehouse_id}", {
      path: { warehouse_id: warehouseId },
      body,
      signal: options.signal,
    });
  }

  /** `PUT /v1/warehouses/{warehouse_id}/settings` */
  updateWarehouseSettings(warehouseId: string, body: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/v1/warehouses/{warehouse_id}/settings", {
      path: { warehouse_id: warehouseId },
      body,
      signal: options.signal,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
