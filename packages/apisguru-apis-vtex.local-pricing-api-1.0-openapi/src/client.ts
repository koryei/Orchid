/**
 * Zero-dependency TypeScript SDK for the VTEX Pricing API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface DateRange {
  from?: string;
  to?: string;
}

export interface FixedPrice {
  tradePolicyId: string;
  value: number;
  listPrice: number | null;
  minQuantity: number;
  dateRange?: DateRange;
}

export interface RuleContext {
  brands?: Record<string, Record<string, string>>;
  categories?: Record<string, Record<string, string>>;
  dateRange?: DateRange | null;
  internalCategories?: Record<string, unknown> | null;
  markupRange?: { from?: number; to?: number } | null;
  stockStatuses?: Record<string, unknown> | null;
}

export interface PriceTableRule {
  id: number;
  context: RuleContext;
  percentualModifier: number;
}

export interface PriceTable {
  tradePolicyId: string;
  rules: PriceTableRule[];
}

export interface PriceTableRulesPayload {
  rules: PriceTableRule[];
}

export interface PriceVariation {
  lowerLimit?: number | null;
  upperLimit?: number | null;
}

export interface TradePolicyConfig {
  tradePolicyId?: string;
  minimumMarkup?: number;
  rulesShouldAffectListPrice?: boolean;
}

export interface PricingConfiguration {
  blockAccount?: boolean;
  blockedRoutes?: string[] | null;
  defaultMarkup?: number;
  hasMigrated?: boolean;
  hasOptionalBasePrice?: boolean;
  hasPriceInheritance?: boolean;
  migrationStatus?: string;
  minimumMarkups?: Record<string, number>;
  priceInheritance?: string;
  priceTableLimit?: number | null;
  priceTableSelectionStrategy?: string;
  priceVariation?: PriceVariation;
  sellersToOverride?: unknown[];
  tradePolicyConfigs?: TradePolicyConfig[];
}

export interface PricingV2Status {
  hasMigrated?: boolean;
  isActive?: boolean;
}

export interface StoredPrice {
  itemId?: string;
  listPrice?: number;
  costPrice?: number;
  markup?: number;
  basePrice?: number;
  fixedPrices?: FixedPrice[];
}

export interface ComputedPrice {
  tradePolicyId?: string;
  listPrice?: number;
  costPrice?: number;
  sellingPrice?: number;
  priceValidUntil?: string;
}

export interface FixedPriceEntry {
  value: number;
  minQuantity: number;
  listPrice?: number;
  tradePolicyId?: string;
  dateRange?: DateRange;
}

export interface UpsertPricePayload {
  markup: number;
  basePrice: number;
  listPrice: number;
  costPrice?: number;
  fixedPrices?: FixedPriceEntry[];
}

export interface ComputedPriceParams {
  categoryIds: number;
  brandId: number;
  quantity: number;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  accountName?: string;
  baseUrl?: string;
  appKey?: string;
  appToken?: string;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/pricing/config", operationId: "GetPricingConfig" },
  { method: "GET", path: "/pricing/migration", operationId: "GetPricingv2Status" },
  { method: "GET", path: "/pricing/pipeline/catalog", operationId: "getallpricetablesandrules" },
  { method: "GET", path: "/pricing/pipeline/catalog/{priceTableId}", operationId: "Getrulesforapricetable" },
  { method: "PUT", path: "/pricing/pipeline/catalog/{priceTableId}", operationId: "Updaterulesforapricetable" },
  { method: "DELETE", path: "/pricing/prices/{itemId}", operationId: "DeletePrice" },
  { method: "GET", path: "/pricing/prices/{itemId}", operationId: "GetPrice" },
  { method: "PUT", path: "/pricing/prices/{itemId}", operationId: "CreateUpdatePriceOrFixedPrice" },
  {
    method: "GET",
    path: "/pricing/prices/{itemId}/computed/{priceTableId}",
    operationId: "GetComputedPricebypricetable",
  },
  { method: "GET", path: "/pricing/prices/{itemId}/fixed", operationId: "GetFixedPrices" },
  {
    method: "DELETE",
    path: "/pricing/prices/{itemId}/fixed/{priceTableId}",
    operationId: "Deletefixedpricesonapricetableortradepolicy",
  },
  { method: "GET", path: "/pricing/prices/{itemId}/fixed/{priceTableId}", operationId: "GetFixedPricesonapricetable" },
  {
    method: "POST",
    path: "/pricing/prices/{itemId}/fixed/{priceTableId}",
    operationId: "createorupdatefixedpricesonpricetableortradepolicy",
  },
  { method: "GET", path: "/pricing/tables", operationId: "Listpricetables" },
];

const DEFAULT_BASE_URL = "https://api.vtex.com";
const JSON_CONTENT_TYPE = "application/json";

type QueryValue = string | number | boolean | undefined | null;

interface RequestOptions {
  query?: Record<string, QueryValue>;
  body?: unknown;
  pathParams?: Record<string, string | number>;
}

function fillPath(template: string, params: Record<string, string | number> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (match, name: string) => {
    const value = params?.[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, QueryValue> | undefined
): string {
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
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value for ${name}`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export class PricingClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    const account = options.accountName;
    const root = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.baseUrl = account ? `${root}/${encodeURIComponent(account)}` : root;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { ...(options.headers ?? {}) };
    if (options.appKey) {
      this.headers["X-VTEX-API-AppKey"] = options.appKey;
    }
    if (options.appToken) {
      this.headers["X-VTEX-API-AppToken"] = options.appToken;
    }
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, template: string, options: RequestOptions = {}): Promise<T> {
    const path = fillPath(template, options.pathParams);
    const url = buildUrl(this.baseUrl, path, options.query);
    const hasBody = options.body !== undefined;
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", JSON_CONTENT_TYPE);
      if (hasBody) {
        headers.set("Content-Type", JSON_CONTENT_TYPE);
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(key, value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(options.body);
        }
        const response = await this.fetchFn(url, init);
        const parsed = await parseBody(response);
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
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

  /** Get Pricing Configuration (GET /pricing/config). */
  getPricingConfig(): Promise<PricingConfiguration> {
    return this.request<PricingConfiguration>("GET", "/pricing/config");
  }

  /** Get Pricing v2 Status (GET /pricing/migration). */
  getPricingV2Status(): Promise<PricingV2Status> {
    return this.request<PricingV2Status>("GET", "/pricing/migration");
  }

  /** Get all price tables and their rules (GET /pricing/pipeline/catalog). */
  getAllPriceTablesAndRules(): Promise<PriceTable[]> {
    return this.request<PriceTable[]>("GET", "/pricing/pipeline/catalog");
  }

  /** Get rules for a price table (GET /pricing/pipeline/catalog/{priceTableId}). */
  getRulesForPriceTable(priceTableId: string): Promise<PriceTable> {
    return this.request<PriceTable>("GET", "/pricing/pipeline/catalog/{priceTableId}", {
      pathParams: { priceTableId },
    });
  }

  /** Update rules for a price table (PUT /pricing/pipeline/catalog/{priceTableId}). */
  updateRulesForPriceTable(priceTableId: string, payload: PriceTableRulesPayload): Promise<void> {
    return this.request<void>("PUT", "/pricing/pipeline/catalog/{priceTableId}", {
      pathParams: { priceTableId },
      body: payload,
    });
  }

  /** Delete Price (DELETE /pricing/prices/{itemId}). */
  deletePrice(itemId: number | string): Promise<void> {
    return this.request<void>("DELETE", "/pricing/prices/{itemId}", {
      pathParams: { itemId },
    });
  }

  /** Get Price (GET /pricing/prices/{itemId}). */
  getPrice(itemId: number | string): Promise<StoredPrice> {
    return this.request<StoredPrice>("GET", "/pricing/prices/{itemId}", {
      pathParams: { itemId },
    });
  }

  /** Create or Update Base Price or Fixed Prices (PUT /pricing/prices/{itemId}). */
  createOrUpdatePrice(itemId: number | string, payload: UpsertPricePayload): Promise<void> {
    return this.request<void>("PUT", "/pricing/prices/{itemId}", {
      pathParams: { itemId },
      body: payload,
    });
  }

  /** Get Computed Price by price table or trade policy (GET /pricing/prices/{itemId}/computed/{priceTableId}). */
  getComputedPrice(itemId: number | string, priceTableId: string, params: ComputedPriceParams): Promise<ComputedPrice> {
    return this.request<ComputedPrice>("GET", "/pricing/prices/{itemId}/computed/{priceTableId}", {
      pathParams: { itemId, priceTableId },
      query: {
        categoryIds: params.categoryIds,
        brandId: params.brandId,
        quantity: params.quantity,
      },
    });
  }

  /** Get Fixed Prices (GET /pricing/prices/{itemId}/fixed). */
  getFixedPrices(itemId: number | string): Promise<FixedPrice[]> {
    return this.request<FixedPrice[]>("GET", "/pricing/prices/{itemId}/fixed", {
      pathParams: { itemId },
    });
  }

  /** Delete Fixed Prices on a price table or trade policy (DELETE /pricing/prices/{itemId}/fixed/{priceTableId}). */
  deleteFixedPrices(itemId: number | string, priceTableId: string): Promise<void> {
    return this.request<void>("DELETE", "/pricing/prices/{itemId}/fixed/{priceTableId}", {
      pathParams: { itemId, priceTableId },
    });
  }

  /** Get Fixed Prices on a price table or trade policy (GET /pricing/prices/{itemId}/fixed/{priceTableId}). */
  getFixedPricesOnPriceTable(itemId: number | string, priceTableId: string): Promise<FixedPrice[]> {
    return this.request<FixedPrice[]>("GET", "/pricing/prices/{itemId}/fixed/{priceTableId}", {
      pathParams: { itemId, priceTableId },
    });
  }

  /** Create or Update Fixed Prices on a price table or trade policy (POST /pricing/prices/{itemId}/fixed/{priceTableId}). */
  createOrUpdateFixedPrices(
    itemId: number | string,
    priceTableId: string,
    payload: FixedPriceEntry[]
  ): Promise<void> {
    return this.request<void>("POST", "/pricing/prices/{itemId}/fixed/{priceTableId}", {
      pathParams: { itemId, priceTableId },
      body: payload,
    });
  }

  /** List price tables (GET /pricing/tables). */
  listPriceTables(): Promise<string[]> {
    return this.request<string[]>("GET", "/pricing/tables");
  }
}

export function createClient(options: ClientOptions = {}): PricingClient {
  return new PricingClient(options);
}
