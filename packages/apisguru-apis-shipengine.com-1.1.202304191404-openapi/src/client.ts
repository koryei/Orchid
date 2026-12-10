/**
 * Zero-dependency TypeScript SDK for the ShipEngine API
 * (`apisguru-apis-shipengine.com-1.1.202304191404-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Operations live in one compact route table; typed methods are derived from
 * it (types are erased, so the runtime cost is a single loop).
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact route table: `[method, path, operationId]`. */
const OPS = [
  ["GET", "/v1/account/settings", "list_account_settings"],
  ["GET", "/v1/account/settings/images", "list_account_images"],
  ["POST", "/v1/account/settings/images", "create_account_image"],
  ["DELETE", "/v1/account/settings/images/{label_image_id}", "delete_account_image_by_id"],
  ["GET", "/v1/account/settings/images/{label_image_id}", "get_account_settings_images_by_id"],
  ["PUT", "/v1/account/settings/images/{label_image_id}", "update_account_settings_images_by_id"],
  ["PUT", "/v1/addresses/recognize", "parse_address"],
  ["POST", "/v1/addresses/validate", "validate_address"],
  ["GET", "/v1/batches", "list_batches"],
  ["POST", "/v1/batches", "create_batch"],
  ["GET", "/v1/batches/external_batch_id/{external_batch_id}", "get_batch_by_external_id"],
  ["DELETE", "/v1/batches/{batch_id}", "delete_batch"],
  ["GET", "/v1/batches/{batch_id}", "get_batch_by_id"],
  ["PUT", "/v1/batches/{batch_id}", "update_batch"],
  ["POST", "/v1/batches/{batch_id}/add", "add_to_batch"],
  ["GET", "/v1/batches/{batch_id}/errors", "list_batch_errors"],
  ["POST", "/v1/batches/{batch_id}/process/labels", "process_batch"],
  ["POST", "/v1/batches/{batch_id}/remove", "remove_from_batch"],
  ["GET", "/v1/carriers", "list_carriers"],
  ["GET", "/v1/carriers/{carrier_id}", "get_carrier_by_id"],
  ["PUT", "/v1/carriers/{carrier_id}/add_funds", "add_funds_to_carrier"],
  ["GET", "/v1/carriers/{carrier_id}/options", "get_carrier_options"],
  ["GET", "/v1/carriers/{carrier_id}/packages", "list_carrier_package_types"],
  ["GET", "/v1/carriers/{carrier_id}/services", "list_carrier_services"],
  ["POST", "/v1/connections/carriers/{carrier_name}", "connect_carrier"],
  ["DELETE", "/v1/connections/carriers/{carrier_name}/{carrier_id}", "disconnect_carrier"],
  ["GET", "/v1/connections/carriers/{carrier_name}/{carrier_id}/settings", "get_carrier_settings"],
  ["PUT", "/v1/connections/carriers/{carrier_name}/{carrier_id}/settings", "update_carrier_settings"],
  ["DELETE", "/v1/connections/insurance/shipsurance", "disconnect_insurer"],
  ["POST", "/v1/connections/insurance/shipsurance", "connect_insurer"],
  ["GET", "/v1/downloads/{dir}/{subdir}/{filename}", "download_file"],
  ["GET", "/v1/environment/webhooks", "list_webhooks"],
  ["POST", "/v1/environment/webhooks", "create_webhook"],
  ["DELETE", "/v1/environment/webhooks/{webhook_id}", "delete_webhook"],
  ["GET", "/v1/environment/webhooks/{webhook_id}", "get_webhook_by_id"],
  ["PUT", "/v1/environment/webhooks/{webhook_id}", "update_webhook"],
  ["PATCH", "/v1/insurance/shipsurance/add_funds", "add_funds_to_insurance"],
  ["GET", "/v1/insurance/shipsurance/balance", "get_insurance_balance"],
  ["GET", "/v1/labels", "list_labels"],
  ["POST", "/v1/labels", "create_label"],
  ["GET", "/v1/labels/external_shipment_id/{external_shipment_id}", "get_label_by_external_shipment_id"],
  ["POST", "/v1/labels/rates/{rate_id}", "create_label_from_rate"],
  ["POST", "/v1/labels/shipment/{shipment_id}", "create_label_from_shipment"],
  ["GET", "/v1/labels/{label_id}", "get_label_by_id"],
  ["POST", "/v1/labels/{label_id}/return", "create_return_label"],
  ["GET", "/v1/labels/{label_id}/track", "get_tracking_log_from_label"],
  ["PUT", "/v1/labels/{label_id}/void", "void_label"],
  ["GET", "/v1/manifests", "list_manifests"],
  ["POST", "/v1/manifests", "create_manifest"],
  ["GET", "/v1/manifests/requests/{manifest_request_id}", "get_manifest_request_by_id"],
  ["GET", "/v1/manifests/{manifest_id}", "get_manifest_by_id"],
  ["GET", "/v1/packages", "list_package_types"],
  ["POST", "/v1/packages", "create_package_type"],
  ["DELETE", "/v1/packages/{package_id}", "delete_package_type"],
  ["GET", "/v1/packages/{package_id}", "get_package_type_by_id"],
  ["PUT", "/v1/packages/{package_id}", "update_package_type"],
  ["GET", "/v1/pickups", "list_scheduled_pickups"],
  ["POST", "/v1/pickups", "schedule_pickup"],
  ["DELETE", "/v1/pickups/{pickup_id}", "delete_scheduled_pickup"],
  ["GET", "/v1/pickups/{pickup_id}", "get_pickup_by_id"],
  ["POST", "/v1/rates", "calculate_rates"],
  ["POST", "/v1/rates/bulk", "compare_bulk_rates"],
  ["POST", "/v1/rates/estimate", "estimate_rates"],
  ["GET", "/v1/rates/{rate_id}", "get_rate_by_id"],
  ["POST", "/v1/service_points/list", "service_points_list"],
  ["GET", "/v1/service_points/{carrier_code}/{country_code}/{service_point_id}", "service_points_get_by_id"],
  ["GET", "/v1/shipments", "list_shipments"],
  ["POST", "/v1/shipments", "create_shipments"],
  ["GET", "/v1/shipments/external_shipment_id/{external_shipment_id}", "get_shipment_by_external_id"],
  ["PUT", "/v1/shipments/recognize", "parse_shipment"],
  ["GET", "/v1/shipments/{shipment_id}", "get_shipment_by_id"],
  ["PUT", "/v1/shipments/{shipment_id}", "update_shipment"],
  ["PUT", "/v1/shipments/{shipment_id}/cancel", "cancel_shipments"],
  ["GET", "/v1/shipments/{shipment_id}/rates", "list_shipment_rates"],
  ["DELETE", "/v1/shipments/{shipment_id}/tags/{tag_name}", "untag_shipment"],
  ["POST", "/v1/shipments/{shipment_id}/tags/{tag_name}", "tag_shipment"],
  ["GET", "/v1/tags", "list_tags"],
  ["DELETE", "/v1/tags/{tag_name}", "delete_tag"],
  ["POST", "/v1/tags/{tag_name}", "create_tag"],
  ["PUT", "/v1/tags/{tag_name}/{new_tag_name}", "rename_tag"],
  ["POST", "/v1/tokens/ephemeral", "tokens_get_ephemeral_token"],
  ["GET", "/v1/tracking", "get_tracking_log"],
  ["POST", "/v1/tracking/start", "start_tracking"],
  ["POST", "/v1/tracking/stop", "stop_tracking"],
  ["GET", "/v1/warehouses", "list_warehouses"],
  ["POST", "/v1/warehouses", "create_warehouse"],
  ["DELETE", "/v1/warehouses/{warehouse_id}", "delete_warehouse"],
  ["GET", "/v1/warehouses/{warehouse_id}", "get_warehouse_by_id"],
  ["PUT", "/v1/warehouses/{warehouse_id}", "update_warehouse"],
  ["PUT", "/v1/warehouses/{warehouse_id}/settings", "update_warehouse_settings"],
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Operations that accept query parameters but no request body. */
const QUERY_ONLY = new Set<string>(["/v1/tokens/ephemeral", "/v1/tracking/start", "/v1/tracking/stop"]);

type CamelCase<S extends string> = S extends `${infer Head}_${infer Rest}`
  ? `${Head}${Capitalize<CamelCase<Rest>>}`
  : S;

type OperationId = (typeof OPS)[number][2];

type OperationMethods = {
  [Id in OperationId as CamelCase<Id>]: (...args: unknown[]) => Promise<unknown>;
};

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
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

function headerValue(value: string): string {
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

/** Runtime camelCase of an operation id (matches the type-level mapping). */
function camel(id: string): string {
  return id.replace(/_([a-z0-9])/g, (_match, char: string) => char.toUpperCase());
}

/** Split positional method arguments into path params, body, query and signal. */
function invoke(client: OrchidClient, method: string, path: string, args: readonly unknown[]): Promise<unknown> {
  const pathParams: Record<string, string> = {};
  let index = 0;
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    pathParams[match[1] ?? ""] = String(args[index]);
    index += 1;
  }
  let body: JsonBody | undefined;
  let query: Record<string, QueryValue> | undefined;
  let signal: AbortSignal | undefined;
  const bodyCapable = method !== "GET" && method !== "HEAD" && !QUERY_ONLY.has(path);
  for (; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === undefined || arg === null) {
      continue;
    }
    if (typeof arg === "object" && "signal" in arg && Object.keys(arg).length === 1) {
      signal = (arg as RequestOptions).signal;
    } else if (bodyCapable && body === undefined) {
      body = arg as JsonBody;
    } else {
      query = arg as Record<string, QueryValue>;
    }
  }
  const operation: OperationRequest = { path: pathParams, signal };
  if (query !== undefined) {
    operation.query = query;
  }
  if (body !== undefined) {
    operation.body = body;
  }
  return client.request(method, path, operation);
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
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
  async request<T>(method: string, pathTemplate: string, operation: OperationRequest = {}): Promise<T> {
    const path = this.resolvePath(pathTemplate, operation.path);
    const url = this.buildUrl(path, operation.query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      operation.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          headers.set("API-Key", headerValue(this.apiKey));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (operation.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(operation.body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        operation.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Typed method surface for every OpenAPI operation. */
export interface OrchidClient extends OperationMethods {}

const prototype = OrchidClient.prototype as unknown as Record<string, unknown>;
for (const [method, path, operationId] of OPS) {
  prototype[camel(operationId)] = function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
    return invoke(this, method, path, args);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
