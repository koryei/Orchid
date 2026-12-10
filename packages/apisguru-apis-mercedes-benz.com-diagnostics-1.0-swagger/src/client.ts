/**
 * Zero-dependency TypeScript SDK for the Mercedes-Benz Remote Diagnostic
 * Support API (`apisguru-apis-mercedes-benz.com-diagnostics-1.0-swagger`).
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
    method: "POST",
    path: "/vehicles/{vehicleId}/dtcReadouts",
    operationId: "getDtcDataListByEcuUsingPOST",
  },
  {
    method: "POST",
    path: "/vehicles/{vehicleId}/ecuId/{ecuId}/dtcId/{dtcId}/dtcSnapshotReadouts",
    operationId: "getDtcSnapshotReadoutsUsingPOST",
  },
  {
    method: "POST",
    path: "/vehicles/{vehicleId}/ecuReadouts",
    operationId: "getEcuDataListByVehicleIdUsingPOST",
  },
  {
    method: "POST",
    path: "/vehicles/{vehicleId}/resourceReadouts",
    operationId: "getResourceReadoutsUsingPOST",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Status of an asynchronous readout. */
export type AsyncStatus = "Pending" | "InProgress" | "Complete" | "Fail";

/** Status of a diagnostic trouble code. */
export type DtcStatus = "ACTIVE" | "PENDING" | "PREVIOUSLY_ACTIVE";

/** Fields shared by every readout payload. */
export interface CommonReadout {
  readonly id: string;
  readonly messageTimestamp: string;
  readonly asyncStatus: AsyncStatus;
  readonly vehicleId: string;
  readonly asyncEstimatedComplete?: string;
  readonly asyncProgress?: number;
  readonly asyncWait?: number;
  readonly exveErrorId?: string;
  readonly exveErrorMsg?: string;
  readonly exveErrorRef?: string;
  readonly exveNote?: string;
  readonly receivedTimestamp?: string;
}

/** One diagnostic trouble code entry. */
export interface DtcDataItem {
  readonly dtcId: string;
  readonly ecuId: string;
  readonly status: DtcStatus;
  readonly dtcTimestamp?: string;
  readonly occurrenceCounter?: number;
}

/** DTC readout for a vehicle. */
export interface DtcDataType extends CommonReadout {
  readonly dtcs?: readonly DtcDataItem[];
}

/** Envelope returned by the DTC readout endpoint. */
export interface DtcDataContainer {
  readonly dtcReadout?: DtcDataType;
}

/** One snapshot parameter of a DTC. */
export interface DtcSnapshotDataItem {
  readonly id: string;
  readonly value: string;
}

/** DTC snapshot readout for a vehicle. */
export interface DtcSnapshotDataType extends CommonReadout {
  readonly dtcId: string;
  readonly ecuId: string;
  readonly dtcSnapshotParameters?: readonly DtcSnapshotDataItem[];
}

/** Envelope returned by the DTC snapshot readout endpoint. */
export interface DtcSnapshotDataContainer {
  readonly dtcSnapshotReadout?: DtcSnapshotDataType;
}

/** One electronic control unit. */
export interface EcuDataItem {
  readonly ecuId: string;
  readonly hardwareIds: readonly string[];
  readonly softwareIds: readonly string[];
}

/** ECU readout for a vehicle. */
export interface EcuDataType extends CommonReadout {
  readonly ecus?: readonly EcuDataItem[];
}

/** Envelope returned by the ECU readout endpoint. */
export interface EcuDataContainer {
  readonly ecuReadout?: EcuDataType;
}

/** One resource available to the accessing party. */
export interface ResourceDataItem {
  readonly api: string;
  readonly name: string;
  readonly version: string;
}

/** Resource readout for a vehicle. */
export interface ResourceDataType extends CommonReadout {
  readonly resources?: readonly ResourceDataItem[];
}

/** Envelope returned by the resource readout endpoint. */
export interface ResourceDataContainer {
  readonly resourceReadout?: ResourceDataType;
}

/** Error envelope returned by the API for failed requests. */
export interface ErrorResponse {
  readonly errorCode?: string;
  readonly errorMessage?: string;
}

/** Parameters accepted by {@link OrchidClient.getDtcReadouts}. */
export interface DtcReadoutParams {
  /** The vehicle identifier of the vehicle to read from. */
  vehicleId: string;
  /** Return DTCs from this ECU id only. Default: all ECUs. */
  ecuId?: string;
  /** Return DTCs with these statuses only. Default: all statuses. */
  dtcStatus?: string;
}

/** Parameters accepted by {@link OrchidClient.getDtcSnapshotReadouts}. */
export interface DtcSnapshotParams {
  /** The vehicle identifier of the vehicle to read from. */
  vehicleId: string;
  /** The id of the ECU to read from. */
  ecuId: string;
  /** The id of the DTC associated with the snapshot. */
  dtcId: string;
}

/** Parameters accepted by {@link OrchidClient.getEcuReadouts}. */
export interface EcuReadoutParams {
  /** The vehicle identifier of the vehicle to read from. */
  vehicleId: string;
  /** Return this ECU id only. Default: all ECUs. */
  ecuId?: string;
}

/** Parameters accepted by {@link OrchidClient.getResourceReadouts}. */
export interface ResourceReadoutParams {
  /** The vehicle identifier of the vehicle to read from. */
  vehicleId: string;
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

const DEFAULT_BASE_URL = "https://api.mercedes-benz.com/remotediagnostic_tryout/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (/[/\\]|\.\./.test(value)) {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Mercedes-Benz Remote Diagnostic Support API.
 *
 * @example
 * const client = new OrchidClient({ headers: { "Authorization": "Bearer token" } });
 * const ecus = await client.getEcuReadouts({ vehicleId: "WDD111111PKW01000" });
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

  /** `POST /vehicles/{vehicleId}/dtcReadouts` — DTC list for a vehicle. */
  async getDtcReadouts(
    params: DtcReadoutParams,
    options: RequestOptions = {}
  ): Promise<DtcDataContainer> {
    return this.request<DtcDataContainer>(
      "POST",
      `/vehicles/${encodeSegment("vehicleId", params.vehicleId)}/dtcReadouts`,
      { ecuId: params.ecuId, dtcStatus: params.dtcStatus },
      options
    );
  }

  /** `POST /vehicles/{vehicleId}/ecuId/{ecuId}/dtcId/{dtcId}/dtcSnapshotReadouts` — DTC snapshot list. */
  async getDtcSnapshotReadouts(
    params: DtcSnapshotParams,
    options: RequestOptions = {}
  ): Promise<DtcSnapshotDataContainer> {
    const vehicleId = encodeSegment("vehicleId", params.vehicleId);
    const ecuId = encodeSegment("ecuId", params.ecuId);
    const dtcId = encodeSegment("dtcId", params.dtcId);
    return this.request<DtcSnapshotDataContainer>(
      "POST",
      `/vehicles/${vehicleId}/ecuId/${ecuId}/dtcId/${dtcId}/dtcSnapshotReadouts`,
      {},
      options
    );
  }

  /** `POST /vehicles/{vehicleId}/ecuReadouts` — ECU list for a vehicle. */
  async getEcuReadouts(
    params: EcuReadoutParams,
    options: RequestOptions = {}
  ): Promise<EcuDataContainer> {
    return this.request<EcuDataContainer>(
      "POST",
      `/vehicles/${encodeSegment("vehicleId", params.vehicleId)}/ecuReadouts`,
      { ecuId: params.ecuId },
      options
    );
  }

  /** `POST /vehicles/{vehicleId}/resourceReadouts` — resources for a vehicle. */
  async getResourceReadouts(
    params: ResourceReadoutParams,
    options: RequestOptions = {}
  ): Promise<ResourceDataContainer> {
    return this.request<ResourceDataContainer>(
      "POST",
      `/vehicles/${encodeSegment("vehicleId", params.vehicleId)}/resourceReadouts`,
      {},
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
