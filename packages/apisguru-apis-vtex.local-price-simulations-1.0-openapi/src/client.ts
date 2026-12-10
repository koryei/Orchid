/**
 * Zero-dependency TypeScript SDK for the VTEX Price Simulations API.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation declared in the OpenAPI document is implemented here and listed in
 * SDK_ENDPOINTS.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A price association between a shopping scenario and a price table. */
export interface PriceAssociation {
  /** User's e-mail. */
  email?: string;
  /** Price association identifier. */
  id: number;
  /** Order type of the scenario. */
  orderType?: string;
  /** Name of the price table associated with the scenario. */
  pricetable: string;
  /** Delivery location. */
  state?: string;
}

/** Body used to create a price association. */
export interface CreatePriceAssociationBody {
  /** User's e-mail. */
  email?: string;
  /** Order type of the scenario. */
  orderType?: string;
  /** Name of the price table associated with the scenario. */
  pricetable: string;
  /** Delivery location. */
  state?: string;
}

/** Body used to update a price association. */
export interface UpdatePriceAssociationBody {
  /** Order type of the scenario. */
  orderType: string;
  /** Name of the price table associated with the scenario. */
  pricetable: string;
  /** Delivery location. */
  state: string;
}

/** One criterion of the custom prices schema. */
export interface CustomPriceField {
  /** Criteria name. */
  name: string;
  /** Criteria type. */
  type: string;
}

/** Custom prices schema shared by the GET and POST operations. */
export interface CustomPricesSchema {
  /** Order Configuration criteria. */
  fields: CustomPriceField[];
  /** Whether the custom price should use the user's e-mail to validate it. */
  useEmail?: boolean;
}

/** Serialized Order Configuration criteria sent to the sessions endpoint. */
export interface CustomSessionKeys {
  /** Serialized JSON object containing every schema criterion. */
  value: string;
}

/** Public part of the session payload. */
export interface SessionPublic {
  customSessionKeys: CustomSessionKeys;
}

/** Body accepted by POST /sessions/. */
export interface UpdateOrderConfigurationBody {
  public: SessionPublic;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const DEFAULT_BASE_URL = "https://vtex.local";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/_v/custom-prices/rules", operationId: "createPriceAssociation" },
  { method: "DELETE", path: "/_v/custom-prices/rules/{priceAssociationId}", operationId: "deletePriceAssociation" },
  { method: "GET", path: "/_v/custom-prices/rules/{priceAssociationId}", operationId: "getPriceAssociation" },
  { method: "PUT", path: "/_v/custom-prices/rules/{priceAssociationId}", operationId: "updatePriceAssociation" },
  { method: "GET", path: "/_v/custom-prices/session/schema", operationId: "getCustomPricesSchema" },
  { method: "POST", path: "/_v/custom-prices/session/schema", operationId: "upsertCustomPricesSchema" },
  { method: "POST", path: "/sessions/", operationId: "updateOrderConfiguration" },
];

type QueryValue = string | number | boolean | undefined;
type QueryParams = Record<string, QueryValue>;

function encodePathParam(value: string | number): string {
  const encoded = encodeURIComponent(String(value));
  if (encoded === ".." || encoded === "." || encoded.includes("/") || encoded.includes("\\")) {
    throw new Error("Invalid path parameter (path traversal blocked)");
  }
  return encoded;
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodePathParam(value);
  });
}

function buildUrl(baseUrl: string, path: string, query: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeBody(text: string, contentType: string, status: number, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.toLowerCase().includes("json") || /^\s*[[{]/.test(text);
  if (!looksJson) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Client for the VTEX Price Simulations API.
 *
 * Price associations bind a shopping scenario to a price table, the custom
 * prices schema defines the scenario criteria, and the sessions endpoint
 * refreshes the Order Configuration after a criterion changes.
 */
export class PriceSimulationsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    opts: {
      pathParams?: Record<string, string | number>;
      query?: QueryParams;
      body?: unknown;
      accept?: string;
    } = {}
  ): Promise<T> {
    const path = fillPath(pathTemplate, opts.pathParams ?? {});
    const url = buildUrl(this.baseUrl, path, opts.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", opts.accept ?? "application/json");
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (opts.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = decodeBody(text, response.headers.get("Content-Type") ?? "", response.status, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Create a price association for a shopping scenario (POST /_v/custom-prices/rules). */
  createPriceAssociation(body: CreatePriceAssociationBody): Promise<PriceAssociation> {
    return this.request<PriceAssociation>("POST", "/_v/custom-prices/rules", { body });
  }

  /** Disassociate a price association by its ID (DELETE /_v/custom-prices/rules/{priceAssociationId}). */
  deletePriceAssociation(priceAssociationId: number): Promise<string> {
    return this.request<string>("DELETE", "/_v/custom-prices/rules/{priceAssociationId}", {
      pathParams: { priceAssociationId },
    });
  }

  /** Retrieve a price association by its ID (GET /_v/custom-prices/rules/{priceAssociationId}). */
  getPriceAssociation(priceAssociationId: number): Promise<PriceAssociation> {
    return this.request<PriceAssociation>("GET", "/_v/custom-prices/rules/{priceAssociationId}", {
      pathParams: { priceAssociationId },
    });
  }

  /** Update a price association by its ID (PUT /_v/custom-prices/rules/{priceAssociationId}). */
  updatePriceAssociation(
    priceAssociationId: number,
    body: UpdatePriceAssociationBody
  ): Promise<PriceAssociation> {
    return this.request<PriceAssociation>("PUT", "/_v/custom-prices/rules/{priceAssociationId}", {
      pathParams: { priceAssociationId },
      body,
    });
  }

  /** Retrieve the custom prices schema of every scenario (GET /_v/custom-prices/session/schema). */
  getCustomPricesSchema(): Promise<CustomPricesSchema> {
    return this.request<CustomPricesSchema>("GET", "/_v/custom-prices/session/schema");
  }

  /** Create or update the custom prices schema (POST /_v/custom-prices/session/schema). */
  upsertCustomPricesSchema(body: CustomPricesSchema): Promise<CustomPricesSchema> {
    return this.request<CustomPricesSchema>("POST", "/_v/custom-prices/session/schema", { body });
  }

  /** Update the Order Configuration after a criterion changes (POST /sessions/). */
  updateOrderConfiguration(body: UpdateOrderConfigurationBody): Promise<unknown> {
    return this.request<unknown>("POST", "/sessions/", { body });
  }
}

export function createClient(options: ClientOptions = {}): PriceSimulationsClient {
  return new PriceSimulationsClient(options);
}
