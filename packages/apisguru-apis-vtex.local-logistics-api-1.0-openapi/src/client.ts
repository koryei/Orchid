/**
 * Zero-dependency TypeScript SDK for the VTEX Logistics API (v1.0).
 *
 * Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every operation is one row of {@link SDK_ENDPOINTS}; the client is a single
 * generic request pipeline parameterised by that table.
 */
import {
  SecurityError,
  assertBoundedPayload,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeOrigin,
  assertSafePathSegment,
  isForbiddenKey,
  redactSecrets,
} from "./security";

/** Default API origin, as declared by the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://vtex.local";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** An app key/token pair, either literal or provided lazily per request. */
export type AuthValue = string | (() => string | Promise<string>);

/**
 * How lazily provided credentials are resolved.
 *
 * `per-request` resolves the value independently for every attempt (the
 * historical behaviour), while `single-flight` coalesces concurrent refreshes
 * into exactly one call so a rotating OAuth token is fetched once no matter
 * how many requests race for it.
 */
export type RefreshMode = "per-request" | "single-flight";

/** Configuration for {@link LogisticsClient}. */
export interface LogisticsClientConfig {
  baseUrl?: string;
  appKey?: AuthValue;
  appToken?: AuthValue;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  refreshMode?: RefreshMode;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Query values accepted by the SDK, serialized per OpenAPI `form` style. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[]
  | Record<string, unknown>;

/** Query parameters of a request. */
export type QueryParams = Record<string, QueryValue>;

/** Path parameter values of a request. */
export type PathParams = Record<string, string | number | boolean>;

/** Error thrown for non-2xx responses and malformed payloads. */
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

const T: readonly (readonly [string, string, string])[] = [
  ["GET", "/api/logistics-capacity/resources/carrier@{capacityType}@{shippingPolicyId}/time-frames", "getCapacityTimeFrames"],
  ["GET", "/api/logistics-capacity/resources/carrier@{capacityType}@{shippingPolicyId}/time-frames/{windowDay}F{windowStartTime}T{windowEndTime}", "getCapacityWindowUsage"],
  ["POST", "/api/logistics/pvt/configuration/carriers/{carrierId}/adddayofweekblocked", "AddBlockedDeliveryWindows"],
  ["GET", "/api/logistics/pvt/configuration/carriers/{carrierId}/getdayofweekblocked", "RetrieveBlockedDeliveryWindows"],
  ["POST", "/api/logistics/pvt/configuration/carriers/{carrierId}/removedayofweekblocked", "RemoveBlockedDeliveryWindows"],
  ["GET", "/api/logistics/pvt/configuration/docks", "AllDocks"],
  ["POST", "/api/logistics/pvt/configuration/docks", "Create/UpdateDock"],
  ["GET", "/api/logistics/pvt/configuration/docks/{dockId}", "DockById"],
  ["DELETE", "/api/logistics/pvt/configuration/docks/{dockId}", "Dock"],
  ["POST", "/api/logistics/pvt/configuration/docks/{dockId}/activation", "ActivateDock"],
  ["POST", "/api/logistics/pvt/configuration/docks/{dockId}/deactivation", "DeactivateDock"],
  ["POST", "/api/logistics/pvt/configuration/freights/{carrierId}/values/update", "Create/UpdateFreightValues"],
  ["GET", "/api/logistics/pvt/configuration/freights/{carrierId}/{cep}/values", "FreightValues"],
  ["GET", "/api/logistics/pvt/configuration/geoshape", "PagedPolygons"],
  ["PUT", "/api/logistics/pvt/configuration/geoshape", "CreateUpdatePolygon"],
  ["GET", "/api/logistics/pvt/configuration/geoshape/{polygonName}", "PolygonbyId"],
  ["DELETE", "/api/logistics/pvt/configuration/geoshape/{polygonName}", "DeletePolygon"],
  ["GET", "/api/logistics/pvt/configuration/holidays", "AllHolidays"],
  ["GET", "/api/logistics/pvt/configuration/holidays/{holidayId}", "HolidayById"],
  ["PUT", "/api/logistics/pvt/configuration/holidays/{holidayId}", "Create/UpdateHoliday"],
  ["DELETE", "/api/logistics/pvt/configuration/holidays/{holidayId}", "Holiday"],
  ["GET", "/api/logistics/pvt/configuration/pickuppoints", "ListAllPickupPpoints"],
  ["GET", "/api/logistics/pvt/configuration/pickuppoints/_search", "Getpaged"],
  ["GET", "/api/logistics/pvt/configuration/pickuppoints/{pickupPointId}", "GetById"],
  ["PUT", "/api/logistics/pvt/configuration/pickuppoints/{pickupPointId}", "CreateUpdatePickupPoint"],
  ["DELETE", "/api/logistics/pvt/configuration/pickuppoints/{pickupPointId}", "Delete"],
  ["GET", "/api/logistics/pvt/configuration/warehouses", "AllWarehouses"],
  ["POST", "/api/logistics/pvt/configuration/warehouses", "Create/UpdateWarehouse"],
  ["GET", "/api/logistics/pvt/configuration/warehouses/{warehouseId}", "WarehouseById"],
  ["DELETE", "/api/logistics/pvt/configuration/warehouses/{warehouseId}", "RemoveWarehouse"],
  ["POST", "/api/logistics/pvt/configuration/warehouses/{warehouseId}/activation", "ActivateWarehouse"],
  ["POST", "/api/logistics/pvt/configuration/warehouses/{warehouseId}/deactivation", "DeactivateWarehouse"],
  ["GET", "/api/logistics/pvt/inventory/items/{itemId}/warehouses/{warehouseId}/dispatched", "Getinventorywithdispatchedreservations"],
  ["GET", "/api/logistics/pvt/inventory/items/{skuId}/docks/{dockId}", "Inventoryperdock"],
  ["GET", "/api/logistics/pvt/inventory/items/{skuId}/docks/{dockId}/warehouses/{warehouseId}", "Inventoryperdockandwarehouse"],
  ["GET", "/api/logistics/pvt/inventory/items/{skuId}/warehouses/{warehouseId}", "Inventoryperwarehouse"],
  ["GET", "/api/logistics/pvt/inventory/items/{skuId}/warehouses/{warehouseId}/supplyLots", "GetSupplyLots"],
  ["PUT", "/api/logistics/pvt/inventory/items/{skuId}/warehouses/{warehouseId}/supplyLots/{supplyLotId}", "SaveSupplyLot"],
  ["POST", "/api/logistics/pvt/inventory/items/{skuId}/warehouses/{warehouseId}/supplyLots/{supplyLotId}/transfer", "TransferSupplyLot"],
  ["POST", "/api/logistics/pvt/inventory/reservations", "CreateReservation"],
  ["GET", "/api/logistics/pvt/inventory/reservations/{reservationId}", "ReservationById"],
  ["POST", "/api/logistics/pvt/inventory/reservations/{reservationId}/acknowledge", "AcknowledgmentReservation"],
  ["POST", "/api/logistics/pvt/inventory/reservations/{reservationId}/cancel", "CancelReservation"],
  ["POST", "/api/logistics/pvt/inventory/reservations/{reservationId}/confirm", "ConfirmReservation"],
  ["GET", "/api/logistics/pvt/inventory/reservations/{warehouseId}/{skuId}", "ReservationbyWarehouseandSku"],
  ["GET", "/api/logistics/pvt/inventory/skus/{skuId}", "InventoryBySku"],
  ["PUT", "/api/logistics/pvt/inventory/skus/{skuId}/warehouses/{warehouseId}", "UpdateInventoryBySkuandWarehouse"],
  ["GET", "/api/logistics/pvt/shipping-policies", "listShippingPolicies"],
  ["POST", "/api/logistics/pvt/shipping-policies", "createShippingPolicy"],
  ["GET", "/api/logistics/pvt/shipping-policies/{id}", "getShippingPolicyById"],
  ["PUT", "/api/logistics/pvt/shipping-policies/{id}", "updateShippingPolicy"],
  ["DELETE", "/api/logistics/pvt/shipping-policies/{id}", "deleteShippingPolicy"],
  ["POST", "/api/logistics/pvt/shipping/calculate", "CalculateSLA"],
];

function spec(row: readonly [string, string, string]): EndpointSpec {
  return { method: row[0], path: row[1], operationId: row[2] };
}

function key(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
}

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = T.map(spec);

/** Endpoint table keyed by the snake_case name of each operationId. */
export const ENDPOINTS: Readonly<Record<string, EndpointSpec>> = Object.fromEntries(
  SDK_ENDPOINTS.map((endpoint) => [key(endpoint.operationId), endpoint]),
);

/** Operation id of a table row. */
export const OPERATION_IDS: readonly string[] = T.map((row) => row[2]);

/** Path parameter names declared by an endpoint template. */
export function pathParams(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
}

const RETRYABLE = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;
const MAX_DELAY_MS = 60_000;

function sleep(ms: number): Promise<void> {
  const bounded = Number.isFinite(ms) ? Math.min(Math.max(ms, 0), MAX_DELAY_MS) : 0;
  return new Promise((resolve) => setTimeout(resolve, bounded));
}

function parsePayload(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function errorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const name of ["message", "error", "detail"]) {
      const value = record[name];
      if (typeof value === "string" && value.length > 0) return value.slice(0, 512);
    }
  }
  return undefined;
}

/** Options of a single {@link LogisticsClient.request} call. */
export interface CallOptions extends RequestOptions {
  path?: PathParams;
  query?: QueryParams;
  body?: unknown;
}

/** Client for the VTEX Logistics REST API. */
export class LogisticsClient {
  readonly baseUrl: string;
  private readonly config: LogisticsClientConfig;
  private readonly pending: Map<string, Promise<string | undefined>> = new Map();

  constructor(config: LogisticsClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  /**
   * Resolve one credential.
   *
   * In `single-flight` mode concurrent callers share one in-flight promise per
   * credential source, so a token refresh race can never issue two refreshes
   * (and can never present a stale token to the API).
   */
  private auth(value: AuthValue | undefined, slot: string): Promise<string | undefined> {
    if (value === undefined) return Promise.resolve(undefined);
    if (typeof value !== "function") return Promise.resolve(value.length > 0 ? value : undefined);
    if (this.config.refreshMode !== "single-flight") {
      return Promise.resolve(value()).then((resolved) => (resolved.length > 0 ? resolved : undefined));
    }
    const inFlight = this.pending.get(slot);
    if (inFlight !== undefined) return inFlight;
    const started = Promise.resolve(value())
      .then((resolved) => (resolved.length > 0 ? resolved : undefined))
      .finally(() => this.pending.delete(slot));
    this.pending.set(slot, started);
    return started;
  }

  private buildUrl(endpoint: EndpointSpec, path?: PathParams, query?: QueryParams): string {
    const origin = assertSafeOrigin(this.baseUrl);
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = path?.[name];
      if (value === undefined) throw new Error(`Missing required path parameter: ${name}`);
      return assertSafePathSegment(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin || url.protocol !== origin.protocol) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    for (const [name, value] of Object.entries(query ?? {})) {
      if (isForbiddenKey(name)) throw new SecurityError(`Forbidden query parameter: ${name}`);
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(name, String(item));
      } else if (typeof value === "object") {
        url.searchParams.set(name, JSON.stringify(value));
      } else {
        url.searchParams.set(name, String(value));
      }
    }
    return url.toString();
  }

  /** Execute one OpenAPI operation through the shared retry pipeline. */
  async request<T = unknown>(endpoint: EndpointSpec, options: CallOptions = {}): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = Math.max(0, Math.min(this.config.maxRetries ?? 2, 10));
    const baseDelayMs = Math.max(0, this.config.baseDelayMs ?? 50);
    const timeoutMs = Math.max(1, options.timeoutMs ?? this.config.timeoutMs ?? 15_000);
    const url = this.buildUrl(endpoint, options.path, options.query);
    if (options.body !== undefined) assertBoundedPayload(options.body);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      if (options.signal?.aborted === true) {
        throw new DOMException("Aborted", "AbortError");
      }
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const source of [this.config.headers ?? {}, options.headers ?? {}]) {
        for (const [name, value] of Object.entries(source)) {
          headers.set(assertSafeHeaderName(name), assertSafeHeaderValue(value));
        }
      }
      const appKey = await this.auth(this.config.appKey, "appKey");
      const appToken = await this.auth(this.config.appToken, "appToken");
      if (appKey) headers.set("X-VTEX-API-AppKey", assertSafeHeaderValue(appKey));
      if (appToken) headers.set("X-VTEX-API-AppToken", assertSafeHeaderValue(appToken));
      if (payload !== undefined && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const body = parsePayload(await response.text());
        if (response.ok) return body as T;
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS)
              : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const message = redactSecrets(errorMessage(body) ?? `HTTP ${response.status}`, [appKey, appToken]);
        throw new ApiError(message, response.status, body);
      } catch (error) {
        if (error instanceof SecurityError) throw error;
        if (error instanceof ApiError && !RETRYABLE.has(error.status) && error.status < 500) throw error;
        if (attempt >= maxRetries) throw error;
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Call an operation by its table index. */
  op<T = unknown>(index: number, options: CallOptions = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS[index];
    if (endpoint === undefined) throw new Error(`Unknown operation index: ${index}`);
    return this.request<T>(endpoint, options);
  }

  /** Call an operation by its operationId or snake_case name. */
  byId<T = unknown>(id: string, options: CallOptions = {}): Promise<T> {
    const endpoint = ENDPOINTS[key(id)] ?? ENDPOINTS[id];
    if (endpoint === undefined) throw new Error(`Unknown operation: ${id}`);
    return this.request<T>(endpoint, options);
  }
}

/** Create a {@link LogisticsClient}. */
export function createClient(config: LogisticsClientConfig = {}): LogisticsClient {
  return new LogisticsClient(config);
}

/** Reject prototype-polluting query keys before they reach the URL. */
export function checkedQuery(query: QueryParams): QueryParams {
  for (const name of Object.keys(query)) {
    if (isForbiddenKey(name)) throw new SecurityError(`Forbidden query parameter: ${name}`);
  }
  return query;
}
