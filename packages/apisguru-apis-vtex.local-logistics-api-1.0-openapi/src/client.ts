/**
 * Zero-dependency TypeScript SDK for the VTEX Logistics API (v1.0).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every origin, path segment, header and payload crosses a hardening boundary
 * implemented in `./security`.
 */
import type {
  CapacityReservation,
  Dock,
  DockInput,
  FreightValue,
  HolidayInput,
  InventoryEntry,
  InventoryUpdateInput,
  JsonObject,
  JsonValue,
  PickupPoint,
  PickupPointInput,
  PolygonInput,
  Reservation,
  ReservationInput,
  ShippingPolicy,
  SkuInventory,
  SlaItemInput,
  SlaResult,
  SupplyLot,
  SupplyLotInput,
  Warehouse,
  WarehouseInput,
} from "./types";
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
  | JsonObject;

/** Query parameters of a request. */
export type QueryParams = Record<string, QueryValue>;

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

const E = {
  capacityTimeFrames: {
    method: "GET",
    path: "/api/logistics-capacity/resources/carrier@{capacityType}@{shippingPolicyId}/time-frames",
    operationId: "getCapacityTimeFrames",
  },
  capacityWindowUsage: {
    method: "GET",
    path: "/api/logistics-capacity/resources/carrier@{capacityType}@{shippingPolicyId}/time-frames/{windowDay}F{windowStartTime}T{windowEndTime}",
    operationId: "getCapacityWindowUsage",
  },
  addBlockedDeliveryWindows: {
    method: "POST",
    path: "/api/logistics/pvt/configuration/carriers/{carrierId}/adddayofweekblocked",
    operationId: "AddBlockedDeliveryWindows",
  },
  blockedDeliveryWindows: {
    method: "GET",
    path: "/api/logistics/pvt/configuration/carriers/{carrierId}/getdayofweekblocked",
    operationId: "RetrieveBlockedDeliveryWindows",
  },
  removeBlockedDeliveryWindows: {
    method: "POST",
    path: "/api/logistics/pvt/configuration/carriers/{carrierId}/removedayofweekblocked",
    operationId: "RemoveBlockedDeliveryWindows",
  },
  docks: {
    method: "GET",
    path: "/api/logistics/pvt/configuration/docks",
    operationId: "AllDocks",
  },
  createDock: {
    method: "POST",
    path: "/api/logistics/pvt/configuration/docks",
    operationId: "Create/UpdateDock",
  },
  dockById: {
    method: "GET",
    path: "/api/logistics/pvt/configuration/docks/{dockId}",
    operationId: "DockById",
  },
  deleteDock: {
    method: "DELETE",
    path: "/api/logistics/pvt/configuration/docks/{dockId}",
    operationId: "Dock",
  },
  activateDock: {
    method: "POST",
    path: "/api/logistics/pvt/configuration/docks/{dockId}/activation",
    operationId: "ActivateDock",
  },
  deactivateDock: {
    method: "POST",
    path: "/api/logistics/pvt/configuration/docks/{dockId}/deactivation",
    operationId: "DeactivateDock",
  },
  updateFreightValues: {
    method: "POST",
    path: "/api/logistics/pvt/configuration/freights/{carrierId}/values/update",
    operationId: "Create/UpdateFreightValues",
  },
  freightValues: {
    method: "GET",
    path: "/api/logistics/pvt/configuration/freights/{carrierId}/{cep}/values",
    operationId: "FreightValues",
  },
  polygons: {
    method: "GET",
    path: "/api/logistics/pvt/configuration/geoshape",
    operationId: "PagedPolygons",
  },
  createPolygon: {
    method: "PUT",
    path: "/api/logistics/pvt/configuration/geoshape",
    operationId: "CreateUpdatePolygon",
  },
  polygonById: {
    method: "GET",
    path: "/api/logistics/pvt/configuration/geoshape/{polygonName}",
    operationId: "PolygonbyId",
  },
  deletePolygon: {
    method: "DELETE",
    path: "/api/logistics/pvt/configuration/geoshape/{polygonName}",
    operationId: "DeletePolygon",
  },
  holidays: {
    method: "GET",
    path: "/api/logistics/pvt/configuration/holidays",
    operationId: "AllHolidays",
  },
  holidayById: {
    method: "GET",
    path: "/api/logistics/pvt/configuration/holidays/{holidayId}",
    operationId: "HolidayById",
  },
  updateHoliday: {
    method: "PUT",
    path: "/api/logistics/pvt/configuration/holidays/{holidayId}",
    operationId: "Create/UpdateHoliday",
  },
  deleteHoliday: {
    method: "DELETE",
    path: "/api/logistics/pvt/configuration/holidays/{holidayId}",
    operationId: "Holiday",
  },
  pickupPoints: {
    method: "GET",
    path: "/api/logistics/pvt/configuration/pickuppoints",
    operationId: "ListAllPickupPpoints",
  },
  searchPickupPoints: {
    method: "GET",
    path: "/api/logistics/pvt/configuration/pickuppoints/_search",
    operationId: "Getpaged",
  },
  pickupPointById: {
    method: "GET",
    path: "/api/logistics/pvt/configuration/pickuppoints/{pickupPointId}",
    operationId: "GetById",
  },
  updatePickupPoint: {
    method: "PUT",
    path: "/api/logistics/pvt/configuration/pickuppoints/{pickupPointId}",
    operationId: "CreateUpdatePickupPoint",
  },
  deletePickupPoint: {
    method: "DELETE",
    path: "/api/logistics/pvt/configuration/pickuppoints/{pickupPointId}",
    operationId: "Delete",
  },
  warehouses: {
    method: "GET",
    path: "/api/logistics/pvt/configuration/warehouses",
    operationId: "AllWarehouses",
  },
  createWarehouse: {
    method: "POST",
    path: "/api/logistics/pvt/configuration/warehouses",
    operationId: "Create/UpdateWarehouse",
  },
  warehouseById: {
    method: "GET",
    path: "/api/logistics/pvt/configuration/warehouses/{warehouseId}",
    operationId: "WarehouseById",
  },
  deleteWarehouse: {
    method: "DELETE",
    path: "/api/logistics/pvt/configuration/warehouses/{warehouseId}",
    operationId: "RemoveWarehouse",
  },
  activateWarehouse: {
    method: "POST",
    path: "/api/logistics/pvt/configuration/warehouses/{warehouseId}/activation",
    operationId: "ActivateWarehouse",
  },
  deactivateWarehouse: {
    method: "POST",
    path: "/api/logistics/pvt/configuration/warehouses/{warehouseId}/deactivation",
    operationId: "DeactivateWarehouse",
  },
  dispatchedInventory: {
    method: "GET",
    path: "/api/logistics/pvt/inventory/items/{itemId}/warehouses/{warehouseId}/dispatched",
    operationId: "Getinventorywithdispatchedreservations",
  },
  inventoryPerDock: {
    method: "GET",
    path: "/api/logistics/pvt/inventory/items/{skuId}/docks/{dockId}",
    operationId: "Inventoryperdock",
  },
  inventoryPerDockAndWarehouse: {
    method: "GET",
    path: "/api/logistics/pvt/inventory/items/{skuId}/docks/{dockId}/warehouses/{warehouseId}",
    operationId: "Inventoryperdockandwarehouse",
  },
  inventoryPerWarehouse: {
    method: "GET",
    path: "/api/logistics/pvt/inventory/items/{skuId}/warehouses/{warehouseId}",
    operationId: "Inventoryperwarehouse",
  },
  supplyLots: {
    method: "GET",
    path: "/api/logistics/pvt/inventory/items/{skuId}/warehouses/{warehouseId}/supplyLots",
    operationId: "GetSupplyLots",
  },
  saveSupplyLot: {
    method: "PUT",
    path: "/api/logistics/pvt/inventory/items/{skuId}/warehouses/{warehouseId}/supplyLots/{supplyLotId}",
    operationId: "SaveSupplyLot",
  },
  transferSupplyLot: {
    method: "POST",
    path: "/api/logistics/pvt/inventory/items/{skuId}/warehouses/{warehouseId}/supplyLots/{supplyLotId}/transfer",
    operationId: "TransferSupplyLot",
  },
  createReservation: {
    method: "POST",
    path: "/api/logistics/pvt/inventory/reservations",
    operationId: "CreateReservation",
  },
  reservationById: {
    method: "GET",
    path: "/api/logistics/pvt/inventory/reservations/{reservationId}",
    operationId: "ReservationById",
  },
  acknowledgeReservation: {
    method: "POST",
    path: "/api/logistics/pvt/inventory/reservations/{reservationId}/acknowledge",
    operationId: "AcknowledgmentReservation",
  },
  cancelReservation: {
    method: "POST",
    path: "/api/logistics/pvt/inventory/reservations/{reservationId}/cancel",
    operationId: "CancelReservation",
  },
  confirmReservation: {
    method: "POST",
    path: "/api/logistics/pvt/inventory/reservations/{reservationId}/confirm",
    operationId: "ConfirmReservation",
  },
  reservationByWarehouseAndSku: {
    method: "GET",
    path: "/api/logistics/pvt/inventory/reservations/{warehouseId}/{skuId}",
    operationId: "ReservationbyWarehouseandSku",
  },
  inventoryBySku: {
    method: "GET",
    path: "/api/logistics/pvt/inventory/skus/{skuId}",
    operationId: "InventoryBySku",
  },
  updateInventoryBySkuAndWarehouse: {
    method: "PUT",
    path: "/api/logistics/pvt/inventory/skus/{skuId}/warehouses/{warehouseId}",
    operationId: "UpdateInventoryBySkuandWarehouse",
  },
  shippingPolicies: {
    method: "GET",
    path: "/api/logistics/pvt/shipping-policies",
    operationId: "listShippingPolicies",
  },
  createShippingPolicy: {
    method: "POST",
    path: "/api/logistics/pvt/shipping-policies",
    operationId: "createShippingPolicy",
  },
  shippingPolicyById: {
    method: "GET",
    path: "/api/logistics/pvt/shipping-policies/{id}",
    operationId: "getShippingPolicyById",
  },
  updateShippingPolicy: {
    method: "PUT",
    path: "/api/logistics/pvt/shipping-policies/{id}",
    operationId: "updateShippingPolicy",
  },
  deleteShippingPolicy: {
    method: "DELETE",
    path: "/api/logistics/pvt/shipping-policies/{id}",
    operationId: "deleteShippingPolicy",
  },
  calculateSla: {
    method: "POST",
    path: "/api/logistics/pvt/shipping/calculate",
    operationId: "CalculateSLA",
  },
} satisfies Record<string, EndpointSpec>;

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.values(E);

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;
const MAX_SAFE_DELAY_MS = 60_000;

function sleep(ms: number): Promise<void> {
  const bounded = Number.isFinite(ms) ? Math.min(Math.max(ms, 0), MAX_SAFE_DELAY_MS) : 0;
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
    for (const key of ["message", "error", "detail"]) {
      const value = record[key];
      if (typeof value === "string" && value.length > 0) return value.slice(0, 512);
    }
  }
  return undefined;
}

interface CallOptions extends RequestOptions {
  path?: Record<string, string | number | boolean>;
  query?: QueryParams;
  body?: unknown;
}

/** Client for the VTEX Logistics REST API. */
export class LogisticsClient {
  readonly baseUrl: string;
  private readonly config: LogisticsClientConfig;

  constructor(config: LogisticsClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async authValue(value: AuthValue | undefined): Promise<string | undefined> {
    if (value === undefined) return undefined;
    const resolved = typeof value === "function" ? await value() : value;
    return resolved.length > 0 ? resolved : undefined;
  }

  private buildUrl(
    endpoint: EndpointSpec,
    pathParams?: Record<string, string | number | boolean>,
    query?: QueryParams,
  ): string {
    const origin = assertSafeOrigin(this.baseUrl);
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return assertSafePathSegment(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin || url.protocol !== origin.protocol) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isForbiddenKey(key)) {
        throw new SecurityError(`Forbidden query parameter: ${key}`);
      }
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else if (typeof value === "object") {
        url.searchParams.set(key, JSON.stringify(value));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async call<T>(endpoint: EndpointSpec, options: CallOptions = {}): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = Math.max(0, Math.min(this.config.maxRetries ?? 2, 10));
    const baseDelayMs = Math.max(0, this.config.baseDelayMs ?? 50);
    const timeoutMs = Math.max(1, options.timeoutMs ?? this.config.timeoutMs ?? 15_000);
    const url = this.buildUrl(endpoint, options.path, options.query);
    if (options.body !== undefined) assertBoundedPayload(options.body);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const source of [this.config.headers ?? {}, options.headers ?? {}]) {
        for (const [key, value] of Object.entries(source)) {
          headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
        }
      }
      const appKey = await this.authValue(this.config.appKey);
      const appToken = await this.authValue(this.config.appToken);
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
        if (response.ok) {
          return body as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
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
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status) && error.status < 500) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Search capacity reservations in time range. */
  getCapacityTimeFrames(
    capacityType: string,
    shippingPolicyId: string,
    query: { rangeStart: string; rangeEnd: string },
    options?: RequestOptions,
  ): Promise<CapacityReservation[]> {
    return this.call<CapacityReservation[]>(E.capacityTimeFrames, {
      ...options,
      path: { capacityType, shippingPolicyId },
      query: { rangeStart: query.rangeStart, rangeEnd: query.rangeEnd },
    });
  }

  /** Get capacity reservation usage by window. */
  getCapacityWindowUsage(
    capacityType: string,
    shippingPolicyId: string,
    windowDay: string,
    windowStartTime: string,
    windowEndTime: string,
    options?: RequestOptions,
  ): Promise<CapacityReservation> {
    return this.call<CapacityReservation>(E.capacityWindowUsage, {
      ...options,
      path: { capacityType, shippingPolicyId, windowDay, windowStartTime, windowEndTime },
    });
  }

  /** Add blocked delivery windows. */
  addBlockedDeliveryWindows(carrierId: string, body: JsonValue, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.addBlockedDeliveryWindows, { ...options, path: { carrierId }, body });
  }

  /** Retrieve blocked delivery windows. */
  getBlockedDeliveryWindows(carrierId: string, options?: RequestOptions): Promise<JsonValue> {
    return this.call<JsonValue>(E.blockedDeliveryWindows, { ...options, path: { carrierId } });
  }

  /** Remove blocked delivery windows. */
  removeBlockedDeliveryWindows(carrierId: string, body: JsonValue, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.removeBlockedDeliveryWindows, { ...options, path: { carrierId }, body });
  }

  /** List all docks. */
  listDocks(options?: RequestOptions): Promise<Dock[]> {
    return this.call<Dock[]>(E.docks, options);
  }

  /** Create or update a dock. */
  createOrUpdateDock(body: DockInput, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.createDock, { ...options, body });
  }

  /** List dock by ID. */
  getDockById(dockId: string, options?: RequestOptions): Promise<Dock> {
    return this.call<Dock>(E.dockById, { ...options, path: { dockId } });
  }

  /** Delete dock. */
  deleteDock(dockId: string, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.deleteDock, { ...options, path: { dockId } });
  }

  /** Activate dock. */
  activateDock(dockId: string, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.activateDock, { ...options, path: { dockId } });
  }

  /** Deactivate dock. */
  deactivateDock(dockId: string, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.deactivateDock, { ...options, path: { dockId } });
  }

  /** Create or update freight values. */
  createOrUpdateFreightValues(
    carrierId: string,
    body: readonly FreightValue[] | JsonValue,
    options?: RequestOptions,
  ): Promise<void> {
    return this.call<void>(E.updateFreightValues, { ...options, path: { carrierId }, body });
  }

  /** List freight values. */
  getFreightValues(carrierId: string, cep: string, options?: RequestOptions): Promise<FreightValue[]> {
    return this.call<FreightValue[]>(E.freightValues, { ...options, path: { carrierId, cep } });
  }

  /** List paged polygons. */
  listPagedPolygons(query: { page: string; perPage: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.call<JsonValue>(E.polygons, { ...options, query: { page: query.page, perPage: query.perPage } });
  }

  /** Create or update polygon. */
  createOrUpdatePolygon(body: PolygonInput, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.createPolygon, { ...options, body });
  }

  /** List polygon by ID. */
  getPolygonById(polygonName: string, options?: RequestOptions): Promise<JsonValue> {
    return this.call<JsonValue>(E.polygonById, { ...options, path: { polygonName } });
  }

  /** Delete polygon. */
  deletePolygon(polygonName: string, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.deletePolygon, { ...options, path: { polygonName } });
  }

  /** List all holidays. */
  listHolidays(options?: RequestOptions): Promise<JsonValue> {
    return this.call<JsonValue>(E.holidays, options);
  }

  /** List holiday by ID. */
  getHolidayById(holidayId: string, options?: RequestOptions): Promise<JsonValue> {
    return this.call<JsonValue>(E.holidayById, { ...options, path: { holidayId } });
  }

  /** Create or update holiday. */
  createOrUpdateHoliday(holidayId: string, body: HolidayInput, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.updateHoliday, { ...options, path: { holidayId }, body });
  }

  /** Delete holiday. */
  deleteHoliday(holidayId: string, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.deleteHoliday, { ...options, path: { holidayId } });
  }

  /** List all pickup points. */
  listPickupPoints(options?: RequestOptions): Promise<PickupPoint[]> {
    return this.call<PickupPoint[]>(E.pickupPoints, options);
  }

  /** List paged pickup points. */
  searchPickupPoints(
    query: { page: string; pageSize: string; keyword: string },
    options?: RequestOptions,
  ): Promise<JsonValue> {
    return this.call<JsonValue>(E.searchPickupPoints, {
      ...options,
      query: { page: query.page, pageSize: query.pageSize, keyword: query.keyword },
    });
  }

  /** List pickup point by ID. */
  getPickupPointById(pickupPointId: string, options?: RequestOptions): Promise<PickupPoint> {
    return this.call<PickupPoint>(E.pickupPointById, { ...options, path: { pickupPointId } });
  }

  /** Create or update pickup point. */
  createOrUpdatePickupPoint(
    pickupPointId: string,
    body: PickupPointInput,
    options?: RequestOptions,
  ): Promise<PickupPoint> {
    return this.call<PickupPoint>(E.updatePickupPoint, { ...options, path: { pickupPointId }, body });
  }

  /** Delete pickup point. */
  deletePickupPoint(pickupPointId: string, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.deletePickupPoint, { ...options, path: { pickupPointId } });
  }

  /** List all warehouses. */
  listWarehouses(options?: RequestOptions): Promise<Warehouse[]> {
    return this.call<Warehouse[]>(E.warehouses, options);
  }

  /** Create or update warehouse. */
  createOrUpdateWarehouse(body: WarehouseInput, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.createWarehouse, { ...options, body });
  }

  /** List warehouse by ID. */
  getWarehouseById(warehouseId: string, options?: RequestOptions): Promise<Warehouse> {
    return this.call<Warehouse>(E.warehouseById, { ...options, path: { warehouseId } });
  }

  /** Remove warehouse. */
  deleteWarehouse(warehouseId: string, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.deleteWarehouse, { ...options, path: { warehouseId } });
  }

  /** Activate warehouse. */
  activateWarehouse(warehouseId: string, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.activateWarehouse, { ...options, path: { warehouseId } });
  }

  /** Deactivate warehouse. */
  deactivateWarehouse(warehouseId: string, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.deactivateWarehouse, { ...options, path: { warehouseId } });
  }

  /** List inventory with dispatched reservations. */
  getDispatchedInventory(itemId: string, warehouseId: string, options?: RequestOptions): Promise<InventoryEntry[]> {
    return this.call<InventoryEntry[]>(E.dispatchedInventory, { ...options, path: { itemId, warehouseId } });
  }

  /** List inventory per dock. */
  getInventoryPerDock(skuId: string, dockId: string, options?: RequestOptions): Promise<InventoryEntry[]> {
    return this.call<InventoryEntry[]>(E.inventoryPerDock, { ...options, path: { skuId, dockId } });
  }

  /** List inventory per dock and warehouse. */
  getInventoryPerDockAndWarehouse(
    skuId: string,
    dockId: string,
    warehouseId: string,
    options?: RequestOptions,
  ): Promise<InventoryEntry[]> {
    return this.call<InventoryEntry[]>(E.inventoryPerDockAndWarehouse, {
      ...options,
      path: { skuId, dockId, warehouseId },
    });
  }

  /** List inventory per warehouse. */
  getInventoryPerWarehouse(skuId: string, warehouseId: string, options?: RequestOptions): Promise<InventoryEntry[]> {
    return this.call<InventoryEntry[]>(E.inventoryPerWarehouse, { ...options, path: { skuId, warehouseId } });
  }

  /** List supply lots. */
  getSupplyLots(skuId: string, warehouseId: string, options?: RequestOptions): Promise<SupplyLot[]> {
    return this.call<SupplyLot[]>(E.supplyLots, { ...options, path: { skuId, warehouseId } });
  }

  /** Save supply lot. */
  saveSupplyLot(
    skuId: string,
    warehouseId: string,
    supplyLotId: string,
    body: SupplyLotInput,
    options?: RequestOptions,
  ): Promise<void> {
    return this.call<void>(E.saveSupplyLot, { ...options, path: { skuId, warehouseId, supplyLotId }, body });
  }

  /** Transfer supply lot. */
  transferSupplyLot(
    skuId: string,
    warehouseId: string,
    supplyLotId: string,
    options?: RequestOptions,
  ): Promise<void> {
    return this.call<void>(E.transferSupplyLot, { ...options, path: { skuId, warehouseId, supplyLotId } });
  }

  /** Create reservation. */
  createReservation(body: ReservationInput, options?: RequestOptions): Promise<Reservation> {
    return this.call<Reservation>(E.createReservation, { ...options, body });
  }

  /** List reservation by ID. */
  getReservationById(reservationId: string, options?: RequestOptions): Promise<Reservation> {
    return this.call<Reservation>(E.reservationById, { ...options, path: { reservationId } });
  }

  /** Acknowledgment reservation. */
  acknowledgeReservation(reservationId: string, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.acknowledgeReservation, { ...options, path: { reservationId } });
  }

  /** Cancel reservation. */
  cancelReservation(reservationId: string, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.cancelReservation, { ...options, path: { reservationId } });
  }

  /** Confirm reservation. */
  confirmReservation(reservationId: string, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.confirmReservation, { ...options, path: { reservationId } });
  }

  /** List reservation by warehouse and SKU. */
  getReservationByWarehouseAndSku(warehouseId: string, skuId: string, options?: RequestOptions): Promise<JsonValue> {
    return this.call<JsonValue>(E.reservationByWarehouseAndSku, { ...options, path: { warehouseId, skuId } });
  }

  /** List inventory by SKU. */
  getInventoryBySku(skuId: string, options?: RequestOptions): Promise<SkuInventory> {
    return this.call<SkuInventory>(E.inventoryBySku, { ...options, path: { skuId } });
  }

  /** Update inventory by SKU and warehouse. */
  updateInventoryBySkuAndWarehouse(
    skuId: string,
    warehouseId: string,
    body: InventoryUpdateInput,
    options?: RequestOptions,
  ): Promise<void> {
    return this.call<void>(E.updateInventoryBySkuAndWarehouse, {
      ...options,
      path: { skuId, warehouseId },
      body,
    });
  }

  /** List shipping policies. */
  listShippingPolicies(query: { page: string; perPage: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.call<JsonValue>(E.shippingPolicies, { ...options, query: checkedQuery(query) });
  }

  /** Create shipping policy. */
  createShippingPolicy(body: JsonObject, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.createShippingPolicy, { ...options, body });
  }

  /** Retrieve shipping policy by ID. */
  getShippingPolicyById(id: string, options?: RequestOptions): Promise<ShippingPolicy> {
    return this.call<ShippingPolicy>(E.shippingPolicyById, { ...options, path: { id } });
  }

  /** Update shipping policy. */
  updateShippingPolicy(id: string, body: JsonObject, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.updateShippingPolicy, { ...options, path: { id }, body });
  }

  /** Delete shipping policies by ID. */
  deleteShippingPolicy(id: string, options?: RequestOptions): Promise<void> {
    return this.call<void>(E.deleteShippingPolicy, { ...options, path: { id } });
  }

  /** Calculate SLA. */
  calculateSla(body: readonly SlaItemInput[], options?: RequestOptions): Promise<SlaResult[][]> {
    return this.call<SlaResult[][]>(E.calculateSla, { ...options, body });
  }
}

/** Create a {@link LogisticsClient}. */
export function createClient(config: LogisticsClientConfig = {}): LogisticsClient {
  return new LogisticsClient(config);
}

/** Endpoint table shared by the SDK and the semantic MCP server. */
export const ENDPOINTS = E;

/** Reject prototype-polluting query keys before they reach the URL. */
function checkedQuery(query: Record<string, QueryValue>): QueryParams {
  for (const key of Object.keys(query)) {
    if (isForbiddenKey(key)) {
      throw new SecurityError(`Forbidden query parameter: ${key}`);
    }
  }
  return query;
}
