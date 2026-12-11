/**
 * Zero-dependency TypeScript SDK for the Marketcheck Cars API.
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers`, `FormData` and
 * `AbortController`. Every operation funnels into one generic request path,
 * `call(method, pathTemplate, request)`. The 71 typed operations are generated
 * from the table in `./endpoints`, so the exported surface stays complete while
 * the minified bundle stays tiny.
 */
import { SDK_ENDPOINTS, type EndpointSpec, type OperationId } from "./endpoints";
import {
  assertRelativePath,
  assertSafePathParam,
  pinnedUrl,
  safeRecord,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  type QueryParams,
  type QueryValue,
} from "./security";
import type { ClientOptions, FetchLike, JsonObject, OperationRequest } from "./types";

export { SDK_ENDPOINTS };
export type { EndpointSpec, QueryParams, QueryValue };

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

const DEFAULT_BASE_URL = "https://marketcheck-prod.apigee.net/v2";
const MAX_RETRIES_CAP = 5;

function fillPath(template: string, params: Record<string, string | number> = {}): string {
  const safe = safeRecord(params);
  const filled = template.replace(/\{([^}]+)\}/g, (_m: string, name: string) => {
    const raw = safe[name];
    if (raw === undefined || raw === null) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathParam(name, String(raw)));
  });
  assertRelativePath(filled.split("/").map((s) => decodeURIComponent(s)).join("/"));
  return filled;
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

function retryable(status: number): boolean {
  return status === 429 || (status > 501 && status < 505);
}

/**
 * Typed client for the Marketcheck Cars API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.MARKETCHECK_API_KEY });
 * const page = await client.searchActiveCars({ make: "ford", rows: 10 });
 */
class ClientCore {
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
    this.headers = safeRecord(options.headers ?? {});
    this.timeoutMs = Math.max(1, options.timeoutMs ?? 15_000);
    this.maxRetries = Math.min(MAX_RETRIES_CAP, Math.max(0, options.maxRetries ?? 2));
    this.baseDelayMs = Math.max(0, options.baseDelayMs ?? 50);
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    assertRelativePath(path);
    const url = pinnedUrl(this.baseUrl, path);
    for (const [key, value] of Object.entries(safeRecord(query ?? {}))) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation of the API by method and path template. */
  async call<T = JsonObject>(method: string, pathTemplate: string, req: OperationRequest = {}): Promise<T> {
    const query: QueryParams = safeRecord({ ...(req.query ?? {}) });
    if (this.apiKey !== undefined && query["api_key"] === undefined) {
      query["api_key"] = this.apiKey;
    }
    const url = this.buildUrl(fillPath(pathTemplate, req.pathParams), query);
    const payload = req.body === undefined ? undefined : sanitizeJson(req.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      req.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        let body: BodyInit | undefined;
        if (req.form !== undefined) {
          const form = new FormData();
          for (const [key, value] of Object.entries(safeRecord(req.form))) {
            form.append(key, value);
          }
          body = form;
        } else if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(payload);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (retryable(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
        req.signal?.removeEventListener("abort", forwardAbort);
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
}

/** Shape of a generated operation method. */
type Operation = (a?: unknown, b?: unknown, c?: unknown) => Promise<JsonObject>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Positional arguments consumed before the query bag: `q:` query, `f:` form. */
const POS: Record<string, string> = {
  getClientFilters: "q:country",
  setClientFilters: "q:country,f:csvfile",
  crmCheck: "q:sale_date",
  getPopularCars: "q:car_type",
  predictCarPrice: "q:car_type",
  getTaxonomyTerms: "q:field",
};

/** Operations whose first object argument is a JSON request body. */
const BODIES = new Set<string>(["rankCar", "searchAndRankCar"]);

/** Build one table-driven operation method. */
function operation(operationId: string, method: string, path: string): Operation {
  const names = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
  const extras = (POS[operationId] ?? "")
    .split(",")
    .filter(Boolean)
    .map((entry) => [entry[0] as string, entry.slice(2)] as const);
  const bodyFirst = BODIES.has(operationId);

  return function (this: ClientCore, ...args: unknown[]): Promise<JsonObject> {
    const pathParams: Record<string, string | number> = {};
    let index = 0;
    for (const name of names) {
      pathParams[name] = args[index] as string | number;
      index += 1;
    }
    let query: QueryParams = {};
    const form: Record<string, string> = {};
    let body: unknown;
    let signal: AbortSignal | undefined;

    for (const [kind, name] of extras) {
      const value = args[index];
      index += 1;
      if (kind === "q") {
        query[name] = value as QueryValue;
      } else {
        form[name] = String(value);
      }
    }
    for (; index < args.length; index += 1) {
      const arg = args[index];
      if (isRecord(arg) && "signal" in arg) {
        signal = arg["signal"] as AbortSignal | undefined;
      } else if (bodyFirst && body === undefined) {
        body = arg;
      } else if (isRecord(arg)) {
        query = safeRecord({ ...query, ...(arg as QueryParams) });
      }
    }

    return this.call(method, path, {
      pathParams,
      query,
      body,
      form: Object.keys(form).length > 0 ? form : undefined,
      signal,
    });
  };
}

/** Every operation of the API, generated from the endpoint table. */
export type OrchidClient = ClientCore & { [K in OperationId]: Operation };

/** Client constructor; its instances carry all 71 generated operations. */
export const OrchidClient: new (options?: ClientOptions) => OrchidClient = ClientCore as unknown as new (
  options?: ClientOptions
) => OrchidClient;

const proto = ClientCore.prototype as unknown as Record<string, Operation>;
for (const endpoint of SDK_ENDPOINTS) {
  proto[endpoint.operationId] = operation(endpoint.operationId, endpoint.method, endpoint.path);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export type {
  AutoCompleteParams,
  AutoCompleteResponse,
  Build,
  CacheImageResponse,
  CarRankResponse,
  CarSearchParams,
  ClientOptions,
  CRMResponse,
  DailyStats,
  Dealer,
  DealerSearchParams,
  DealersResponse,
  FareValue,
  FetchLike,
  HistoricalListing,
  HistoryParams,
  JsonObject,
  Listing,
  ListingExtraAttributes,
  ListingMedia,
  ListingParams,
  Mds,
  NeoVIN,
  OperationRequest,
  PopularCars,
  PricePrediction,
  RequestOptions,
  Sales,
  SearchResponse,
  UkCarSearchParams,
  UkSearchResponse,
} from "./types";
