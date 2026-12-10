/**
 * Zero-dependency TypeScript SDK for the Google Analytics Admin API v1alpha
 * (`apisguru-apis-googleapis.com-analyticsadmin-v1alpha-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Full metadata for one OpenAPI operation. */
export interface OperationDef extends EndpointSpec {
  /** Short human-readable description of the operation. */
  readonly summary: string;
  /** Query parameters declared by the operation (excluding Google globals). */
  readonly query: readonly string[];
  /** Whether the operation accepts a JSON request body. */
  readonly hasBody: boolean;
  /** Path parameters found in the URL template. */
  readonly pathParams: readonly string[];
}

/** Query parameters shared by every Google API operation. */
export const GLOBAL_QUERY_PARAMS: readonly string[] = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "uploadType",
  "upload_protocol",
];

function paramNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) {
      names.push(name);
    }
  }
  return names;
}

function op(
  method: string,
  path: string,
  operationId: string,
  summary: string,
  query = "",
  hasBody = false
): OperationDef {
  return {
    method,
    path,
    operationId,
    summary,
    query: query.length > 0 ? query.split(" ") : [],
    hasBody,
    pathParams: paramNames(path),
  };
}

/** 100% of the operations defined in the OpenAPI document. */
export const OPERATIONS: readonly OperationDef[] = [
  op("GET", "/v1alpha/accountSummaries", "analyticsadmin.accountSummaries.list", "Lists summaries of all accounts accessible by the caller.", "pageSize pageToken"),
  op("GET", "/v1alpha/accounts", "analyticsadmin.accounts.list", "Lists all accounts accessible by the caller.", "pageSize pageToken showDeleted"),
  op("POST", "/v1alpha/accounts:provisionAccountTicket", "analyticsadmin.accounts.provisionAccountTicket", "Requests a ticket for creating an account.", "", true),
  op("GET", "/v1alpha/properties", "analyticsadmin.properties.list", "Lists child GA4 properties under a parent account.", "filter pageSize pageToken showDeleted"),
  op("POST", "/v1alpha/properties", "analyticsadmin.properties.create", "Creates a GA4 property with the specified location and attributes.", "", true),
  op("POST", "/v1alpha/properties:createConnectedSiteTag", "analyticsadmin.properties.createConnectedSiteTag", "Creates a connected site tag for a Universal Analytics property.", "", true),
  op("POST", "/v1alpha/properties:createRollupProperty", "analyticsadmin.properties.createRollupProperty", "Creates a roll-up property and all roll-up property source links.", "", true),
  op("POST", "/v1alpha/properties:createSubproperty", "analyticsadmin.properties.createSubproperty", "Creates a subproperty and its subproperty event filter.", "", true),
  op("POST", "/v1alpha/properties:deleteConnectedSiteTag", "analyticsadmin.properties.deleteConnectedSiteTag", "Deletes a connected site tag from a Universal Analytics property.", "", true),
  op("POST", "/v1alpha/properties:fetchAutomatedGa4ConfigurationOptOut", "analyticsadmin.properties.fetchAutomatedGa4ConfigurationOptOut", "Fetches the automated GA4 setup opt-out status of a UA property.", "", true),
  op("GET", "/v1alpha/properties:fetchConnectedGa4Property", "analyticsadmin.properties.fetchConnectedGa4Property", "Looks up the GA4 property connected to a UA property.", "property"),
  op("POST", "/v1alpha/properties:listConnectedSiteTags", "analyticsadmin.properties.listConnectedSiteTags", "Lists the connected site tags of a Universal Analytics property.", "", true),
  op("POST", "/v1alpha/properties:setAutomatedGa4ConfigurationOptOut", "analyticsadmin.properties.setAutomatedGa4ConfigurationOptOut", "Sets the automated GA4 setup opt-out status of a UA property.", "", true),
  op("POST", "/v1alpha/{account}:searchChangeHistoryEvents", "analyticsadmin.accounts.searchChangeHistoryEvents", "Searches change history events for an account and its children.", "", true),
  op("POST", "/v1alpha/{entity}:runAccessReport", "analyticsadmin.properties.runAccessReport", "Runs a customized report of data access records.", "", true),
  op("DELETE", "/v1alpha/{name}", "analyticsadmin.properties.subpropertyEventFilters.delete", "Deletes a subproperty event filter.", ""),
  op("GET", "/v1alpha/{name}", "analyticsadmin.properties.subpropertyEventFilters.get", "Looks up a single subproperty event filter.", ""),
  op("PATCH", "/v1alpha/{name}", "analyticsadmin.properties.subpropertyEventFilters.patch", "Updates a subproperty event filter.", "updateMask", true),
  op("POST", "/v1alpha/{name}:approve", "analyticsadmin.properties.displayVideo360AdvertiserLinkProposals.approve", "Approves a Display & Video 360 advertiser link proposal.", "", true),
  op("POST", "/v1alpha/{name}:archive", "analyticsadmin.properties.customMetrics.archive", "Archives a custom metric on a property.", "", true),
  op("POST", "/v1alpha/{name}:cancel", "analyticsadmin.properties.displayVideo360AdvertiserLinkProposals.cancel", "Cancels a Display & Video 360 advertiser link proposal.", "", true),
  op("GET", "/v1alpha/{parent}/accessBindings", "analyticsadmin.properties.accessBindings.list", "Lists all access bindings on an account or property.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/accessBindings", "analyticsadmin.properties.accessBindings.create", "Creates an access binding on an account or property.", "", true),
  op("POST", "/v1alpha/{parent}/accessBindings:batchCreate", "analyticsadmin.properties.accessBindings.batchCreate", "Creates multiple access bindings transactionally.", "", true),
  op("POST", "/v1alpha/{parent}/accessBindings:batchDelete", "analyticsadmin.properties.accessBindings.batchDelete", "Deletes multiple access bindings.", "", true),
  op("GET", "/v1alpha/{parent}/accessBindings:batchGet", "analyticsadmin.properties.accessBindings.batchGet", "Gets information about multiple access bindings.", "names"),
  op("POST", "/v1alpha/{parent}/accessBindings:batchUpdate", "analyticsadmin.properties.accessBindings.batchUpdate", "Updates multiple access bindings.", "", true),
  op("GET", "/v1alpha/{parent}/adSenseLinks", "analyticsadmin.properties.adSenseLinks.list", "Lists AdSense links on a property.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/adSenseLinks", "analyticsadmin.properties.adSenseLinks.create", "Creates an AdSense link.", "", true),
  op("GET", "/v1alpha/{parent}/audiences", "analyticsadmin.properties.audiences.list", "Lists audiences on a property.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/audiences", "analyticsadmin.properties.audiences.create", "Creates an audience.", "", true),
  op("GET", "/v1alpha/{parent}/bigQueryLinks", "analyticsadmin.properties.bigQueryLinks.list", "Lists BigQuery links on a property.", "pageSize pageToken"),
  op("GET", "/v1alpha/{parent}/calculatedMetrics", "analyticsadmin.properties.calculatedMetrics.list", "Lists calculated metrics on a property.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/calculatedMetrics", "analyticsadmin.properties.calculatedMetrics.create", "Creates a calculated metric.", "calculatedMetricId", true),
  op("GET", "/v1alpha/{parent}/channelGroups", "analyticsadmin.properties.channelGroups.list", "Lists channel groups on a property.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/channelGroups", "analyticsadmin.properties.channelGroups.create", "Creates a channel group.", "", true),
  op("GET", "/v1alpha/{parent}/conversionEvents", "analyticsadmin.properties.conversionEvents.list", "Lists conversion events on a property.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/conversionEvents", "analyticsadmin.properties.conversionEvents.create", "Creates a conversion event.", "", true),
  op("GET", "/v1alpha/{parent}/customDimensions", "analyticsadmin.properties.customDimensions.list", "Lists custom dimensions on a property.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/customDimensions", "analyticsadmin.properties.customDimensions.create", "Creates a custom dimension.", "", true),
  op("GET", "/v1alpha/{parent}/customMetrics", "analyticsadmin.properties.customMetrics.list", "Lists custom metrics on a property.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/customMetrics", "analyticsadmin.properties.customMetrics.create", "Creates a custom metric.", "", true),
  op("GET", "/v1alpha/{parent}/dataStreams", "analyticsadmin.properties.dataStreams.list", "Lists data streams on a property.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/dataStreams", "analyticsadmin.properties.dataStreams.create", "Creates a data stream.", "", true),
  op("GET", "/v1alpha/{parent}/displayVideo360AdvertiserLinkProposals", "analyticsadmin.properties.displayVideo360AdvertiserLinkProposals.list", "Lists Display & Video 360 advertiser link proposals.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/displayVideo360AdvertiserLinkProposals", "analyticsadmin.properties.displayVideo360AdvertiserLinkProposals.create", "Creates a Display & Video 360 advertiser link proposal.", "", true),
  op("GET", "/v1alpha/{parent}/displayVideo360AdvertiserLinks", "analyticsadmin.properties.displayVideo360AdvertiserLinks.list", "Lists Display & Video 360 advertiser links.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/displayVideo360AdvertiserLinks", "analyticsadmin.properties.displayVideo360AdvertiserLinks.create", "Creates a Display & Video 360 advertiser link.", "", true),
  op("GET", "/v1alpha/{parent}/eventCreateRules", "analyticsadmin.properties.dataStreams.eventCreateRules.list", "Lists event create rules on a web data stream.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/eventCreateRules", "analyticsadmin.properties.dataStreams.eventCreateRules.create", "Creates an event create rule.", "", true),
  op("GET", "/v1alpha/{parent}/expandedDataSets", "analyticsadmin.properties.expandedDataSets.list", "Lists expanded data sets on a property.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/expandedDataSets", "analyticsadmin.properties.expandedDataSets.create", "Creates an expanded data set.", "", true),
  op("GET", "/v1alpha/{parent}/firebaseLinks", "analyticsadmin.properties.firebaseLinks.list", "Lists Firebase links on a property.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/firebaseLinks", "analyticsadmin.properties.firebaseLinks.create", "Creates a Firebase link.", "", true),
  op("GET", "/v1alpha/{parent}/googleAdsLinks", "analyticsadmin.properties.googleAdsLinks.list", "Lists Google Ads links on a property.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/googleAdsLinks", "analyticsadmin.properties.googleAdsLinks.create", "Creates a Google Ads link.", "", true),
  op("GET", "/v1alpha/{parent}/measurementProtocolSecrets", "analyticsadmin.properties.dataStreams.measurementProtocolSecrets.list", "Lists measurement protocol secrets of a data stream.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/measurementProtocolSecrets", "analyticsadmin.properties.dataStreams.measurementProtocolSecrets.create", "Creates a measurement protocol secret.", "", true),
  op("GET", "/v1alpha/{parent}/rollupPropertySourceLinks", "analyticsadmin.properties.rollupPropertySourceLinks.list", "Lists roll-up property source links.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/rollupPropertySourceLinks", "analyticsadmin.properties.rollupPropertySourceLinks.create", "Creates a roll-up property source link.", "", true),
  op("GET", "/v1alpha/{parent}/sKAdNetworkConversionValueSchema", "analyticsadmin.properties.dataStreams.sKAdNetworkConversionValueSchema.list", "Lists SKAdNetwork conversion value schemas on a stream.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/sKAdNetworkConversionValueSchema", "analyticsadmin.properties.dataStreams.sKAdNetworkConversionValueSchema.create", "Creates a SKAdNetwork conversion value schema.", "", true),
  op("GET", "/v1alpha/{parent}/searchAds360Links", "analyticsadmin.properties.searchAds360Links.list", "Lists Search Ads 360 links on a property.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/searchAds360Links", "analyticsadmin.properties.searchAds360Links.create", "Creates a Search Ads 360 link.", "", true),
  op("GET", "/v1alpha/{parent}/subpropertyEventFilters", "analyticsadmin.properties.subpropertyEventFilters.list", "Lists subproperty event filters on a property.", "pageSize pageToken"),
  op("POST", "/v1alpha/{parent}/subpropertyEventFilters", "analyticsadmin.properties.subpropertyEventFilters.create", "Creates a subproperty event filter.", "", true),
  op("POST", "/v1alpha/{property}:acknowledgeUserDataCollection", "analyticsadmin.properties.acknowledgeUserDataCollection", "Acknowledges user data collection terms for a property.", "", true),
];

/** Operation manifest consumed by MCP servers and tooling. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((entry) => ({
  method: entry.method,
  path: entry.path,
  operationId: entry.operationId,
}));

const OPERATION_INDEX: ReadonlyMap<string, OperationDef> = new Map(
  OPERATIONS.map((entry) => [entry.operationId, entry] as const)
);

/** Look up an operation by its OpenAPI `operationId`. */
export function findOperation(operationId: string): OperationDef | undefined {
  return OPERATION_INDEX.get(operationId);
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a scalar query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query string bag; array values are appended once per item. */
export type QueryInput = Readonly<Record<string, QueryValue | readonly string[]>>;

/** Input accepted by {@link OrchidClient.call}. */
export interface CallInput {
  /** Values substituted into `{placeholders}` of the URL template. */
  readonly path?: Readonly<Record<string, string>>;
  /** Query string parameters. */
  readonly query?: QueryInput;
  /** JSON request body. */
  readonly body?: unknown;
  /** Caller abort signal. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as a Bearer authorization header. */
  accessToken?: string;
  /** Google API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://analyticsadmin.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(name: string, value: string): string {
  if (/[\u0000-\u001f\u007f]/.test(value) || value.includes("..") || value.includes("\\")) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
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
 * Typed client for the Google Analytics Admin API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const accounts = await client.call("analyticsadmin.accounts.list", {
 *   query: { pageSize: 10 },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Metadata for one operation, or `undefined` when unknown. */
  endpoint(operationId: string): OperationDef | undefined {
    return findOperation(operationId);
  }

  /** Build a same-origin URL for an operation path template. */
  buildUrl(path: string, pathValues: Readonly<Record<string, string>> = {}, query: QueryInput = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    let origin: string;
    try {
      origin = new URL(base).origin;
    } catch {
      throw new Error(`Invalid base URL: ${base}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, raw: string) => {
      const value = pathValues[raw];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${raw}`);
      }
      return encodePathValue(raw, value);
    });
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const entries: Array<[string, QueryValue | readonly string[]]> = Object.entries(query);
    if (this.apiKey && !Object.prototype.hasOwnProperty.call(query, "key")) {
      entries.push(["key", this.apiKey]);
    }
    for (const [key, value] of entries) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        url.searchParams.append(key, String(value));
      } else {
        for (const item of value) {
          url.searchParams.append(key, item);
        }
      }
    }
    return url;
  }

  /** Execute an operation by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, input: CallInput = {}): Promise<T> {
    const operation = findOperation(operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(operation.method, operation.path, input);
  }

  /** Execute a raw method/path pair with retries, timeouts and abort support. */
  async request<T>(method: string, path: string, input: CallInput = {}): Promise<T> {
    const url = this.buildUrl(path, input.path, input.query);
    const upper = method.toUpperCase();
    const bodyText = input.body === undefined ? undefined : JSON.stringify(input.body);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (input.signal) {
        if (input.signal.aborted) {
          controller.abort();
        } else {
          input.signal.addEventListener("abort", forwardAbort, { once: true });
        }
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method: upper, headers, signal: controller.signal };
        if (bodyText !== undefined) {
          init.body = bodyText;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upper} ${path}`, response.status, parsed);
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
        input.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${upper} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
