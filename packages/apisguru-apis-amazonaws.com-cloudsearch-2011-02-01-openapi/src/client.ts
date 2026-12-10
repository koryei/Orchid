/**
 * Zero-dependency TypeScript SDK for the Amazon CloudSearch configuration
 * service (2011-02-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. CloudSearch speaks the AWS Query protocol: every operation
 * is a request to `/` with an `Action` and `Version` parameter, sent either as
 * an HTTP GET query string or as an HTTP POST form body. The `Authorization`
 * header (AWS Signature V4) is supplied by the caller.
 */

/** Loose JSON object shape used for free-form AWS Query documents. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK operation. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link CloudSearchClient}. */
export interface CloudSearchClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** A single parameter value; nested objects are flattened AWS Query style. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly string[]
  | JsonObject
  | undefined;

/** Parameter document of one request. */
export interface QueryParams {
  readonly [key: string]: QueryValue;
}

/** Typed input document of each CloudSearch action. */
export interface ActionInputs {
  CreateDomain: { DomainName: string };
  DefineIndexField: { DomainName: string; IndexField: JsonObject };
  DefineRankExpression: { DomainName: string; RankExpression: JsonObject };
  DeleteDomain: { DomainName: string };
  DeleteIndexField: { DomainName: string; IndexFieldName: string };
  DeleteRankExpression: { DomainName: string; RankName: string };
  DescribeAvailabilityOptions: { DomainName: string };
  DescribeDefaultSearchField: { DomainName: string };
  DescribeDomains: { DomainNames?: readonly string[] };
  DescribeIndexFields: { DomainName: string; FieldNames?: readonly string[] };
  DescribeRankExpressions: { DomainName: string; RankNames?: readonly string[] };
  DescribeServiceAccessPolicies: { DomainName: string };
  DescribeStemmingOptions: { DomainName: string };
  DescribeStopwordOptions: { DomainName: string };
  DescribeSynonymOptions: { DomainName: string };
  IndexDocuments: { DomainName: string };
  UpdateAvailabilityOptions: { DomainName: string; MultiAZ: boolean };
  UpdateDefaultSearchField: { DomainName: string; DefaultSearchField: string };
  UpdateServiceAccessPolicies: { DomainName: string; AccessPolicies: string };
  UpdateStemmingOptions: { DomainName: string; Stems: string };
  UpdateStopwordOptions: { DomainName: string; Stopwords: string };
  UpdateSynonymOptions: { DomainName: string; Synonyms: string };
}

/** Name of any CloudSearch action. */
export type ActionName = keyof ActionInputs;

/** Typed input of the action `A`. */
export type ActionInput<A extends ActionName> = ActionInputs[A];

/** API version sent with every request. */
export const API_VERSION = "2011-02-01";

/** Default API host: the us-east-1 CloudSearch configuration endpoint. */
export const DEFAULT_BASE_URL = "https://cloudsearch.us-east-1.amazonaws.com";

/** Every action supported by the SDK, in specification order. */
export const ACTIONS = [
  "CreateDomain",
  "DefineIndexField",
  "DefineRankExpression",
  "DeleteDomain",
  "DeleteIndexField",
  "DeleteRankExpression",
  "DescribeAvailabilityOptions",
  "DescribeDefaultSearchField",
  "DescribeDomains",
  "DescribeIndexFields",
  "DescribeRankExpressions",
  "DescribeServiceAccessPolicies",
  "DescribeStemmingOptions",
  "DescribeStopwordOptions",
  "DescribeSynonymOptions",
  "IndexDocuments",
  "UpdateAvailabilityOptions",
  "UpdateDefaultSearchField",
  "UpdateServiceAccessPolicies",
  "UpdateStemmingOptions",
  "UpdateStopwordOptions",
  "UpdateSynonymOptions",
] as const satisfies readonly ActionName[];

/** HTTP verbs used by the AWS Query protocol. */
export type QueryMethod = "GET" | "POST";

/** Every (method, path) pair defined by the OpenAPI document. */
export const SDK_ENDPOINTS: EndpointSpec[] = ACTIONS.flatMap((action) =>
  (["GET", "POST"] as const).map((method) => ({
    method,
    path: `/#Action=${action}`,
    operationId: `${method}_${action}`,
  }))
);

/** Error thrown for every non-2xx response. */
export class CloudSearchApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = "CloudSearchApiError";
    this.status = status;
    this.body = body;
  }
}

function flatten(prefix: string, value: QueryValue, out: Array<[string, string]>): void {
  if (value === undefined || value === "") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      out.push([prefix, item]);
    }
    return;
  }
  if (typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      flatten(`${prefix}.${key}`, nested as QueryValue, out);
    }
    return;
  }
  out.push([prefix, String(value)]);
}

/**
 * Serializes parameters into an AWS Query string. `undefined` and empty values
 * are dropped, arrays are repeated, objects are flattened to `Parent.Child`,
 * and booleans become `true` / `false`.
 */
export function encodeParams(params: QueryParams): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    flatten(key, value, entries);
  }
  return new URLSearchParams(entries).toString();
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Amazon CloudSearch configuration service.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each operation stays a thin, typed wrapper over
 * {@link CloudSearchClient.dispatch}.
 */
export class CloudSearchClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CloudSearchClientConfig = {}) {
    const region = config.region ?? "us-east-1";
    this.baseUrl = (config.baseUrl ?? `https://cloudsearch.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "text/xml", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Builds the absolute request URL for an action and its parameters. */
  buildRequestUrl(action: string, params: QueryParams = {}): string {
    const query = encodeParams({ Action: action, Version: API_VERSION, ...params });
    return `${this.buildUrl("/")}?${query}`;
  }

  private async request(
    method: QueryMethod,
    action: string,
    params: QueryParams,
    options?: RequestOptions
  ): Promise<string> {
    const url = this.buildRequestUrl(action, params);
    const body = encodeParams({ Action: action, Version: API_VERSION, ...params });
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (method === "POST") {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          init.body = body;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        if (response.ok) {
          return text;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CloudSearchApiError(
          `HTTP ${response.status} for ${method} ${action}`,
          response.status,
          text
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CloudSearchApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /**
   * Sends any CloudSearch action with the given HTTP method and parameters.
   * This is the single entry point shared by the typed methods and the MCP
   * server, so every documented operation is reachable.
   */
  dispatch(
    method: QueryMethod,
    action: string,
    params: QueryParams = {},
    options?: RequestOptions
  ): Promise<string> {
    return this.request(method, action, params, options);
  }

  /** Sends an action as an HTTP GET with AWS Query parameters. */
  call<A extends ActionName>(
    action: A,
    input: ActionInput<A>,
    options?: RequestOptions
  ): Promise<string> {
    return this.dispatch("GET", action, input as QueryParams, options);
  }

  /** Sends an action as an HTTP POST with an AWS Query form body. */
  post<A extends ActionName>(
    action: A,
    input: ActionInput<A>,
    options?: RequestOptions
  ): Promise<string> {
    return this.dispatch("POST", action, input as QueryParams, options);
  }

  /** Creates a new search domain. */
  createDomain(input: ActionInput<"CreateDomain">, options?: RequestOptions): Promise<string> {
    return this.call("CreateDomain", input, options);
  }

  /** Configures an index field of the search domain. */
  defineIndexField(
    input: ActionInput<"DefineIndexField">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("DefineIndexField", input, options);
  }

  /** Configures a rank expression of the search domain. */
  defineRankExpression(
    input: ActionInput<"DefineRankExpression">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("DefineRankExpression", input, options);
  }

  /** Permanently deletes a search domain and all of its data. */
  deleteDomain(input: ActionInput<"DeleteDomain">, options?: RequestOptions): Promise<string> {
    return this.call("DeleteDomain", input, options);
  }

  /** Removes an index field from the search domain. */
  deleteIndexField(
    input: ActionInput<"DeleteIndexField">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("DeleteIndexField", input, options);
  }

  /** Removes a rank expression from the search domain. */
  deleteRankExpression(
    input: ActionInput<"DeleteRankExpression">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("DeleteRankExpression", input, options);
  }

  /** Gets the availability options configured for a domain. */
  describeAvailabilityOptions(
    input: ActionInput<"DescribeAvailabilityOptions">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("DescribeAvailabilityOptions", input, options);
  }

  /** Gets the default search field configured for the search domain. */
  describeDefaultSearchField(
    input: ActionInput<"DescribeDefaultSearchField">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("DescribeDefaultSearchField", input, options);
  }

  /** Gets information about the search domains owned by this account. */
  describeDomains(
    input: ActionInput<"DescribeDomains"> = {},
    options?: RequestOptions
  ): Promise<string> {
    return this.call("DescribeDomains", input, options);
  }

  /** Gets information about the index fields configured for the domain. */
  describeIndexFields(
    input: ActionInput<"DescribeIndexFields">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("DescribeIndexFields", input, options);
  }

  /** Gets the rank expressions configured for the search domain. */
  describeRankExpressions(
    input: ActionInput<"DescribeRankExpressions">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("DescribeRankExpressions", input, options);
  }

  /** Gets the access policies that control access to the domain's services. */
  describeServiceAccessPolicies(
    input: ActionInput<"DescribeServiceAccessPolicies">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("DescribeServiceAccessPolicies", input, options);
  }

  /** Gets the stemming dictionary configured for the search domain. */
  describeStemmingOptions(
    input: ActionInput<"DescribeStemmingOptions">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("DescribeStemmingOptions", input, options);
  }

  /** Gets the stopwords configured for the search domain. */
  describeStopwordOptions(
    input: ActionInput<"DescribeStopwordOptions">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("DescribeStopwordOptions", input, options);
  }

  /** Gets the synonym dictionary configured for the search domain. */
  describeSynonymOptions(
    input: ActionInput<"DescribeSynonymOptions">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("DescribeSynonymOptions", input, options);
  }

  /** Starts indexing documents with the latest configuration. */
  indexDocuments(input: ActionInput<"IndexDocuments">, options?: RequestOptions): Promise<string> {
    return this.call("IndexDocuments", input, options);
  }

  /** Configures the Multi-AZ availability option for a domain. */
  updateAvailabilityOptions(
    input: ActionInput<"UpdateAvailabilityOptions">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("UpdateAvailabilityOptions", input, options);
  }

  /** Configures the default search field for the search domain. */
  updateDefaultSearchField(
    input: ActionInput<"UpdateDefaultSearchField">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("UpdateDefaultSearchField", input, options);
  }

  /** Configures the access policies of the domain's services. */
  updateServiceAccessPolicies(
    input: ActionInput<"UpdateServiceAccessPolicies">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("UpdateServiceAccessPolicies", input, options);
  }

  /** Configures the stemming dictionary for the search domain. */
  updateStemmingOptions(
    input: ActionInput<"UpdateStemmingOptions">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("UpdateStemmingOptions", input, options);
  }

  /** Configures stopwords for the search domain. */
  updateStopwordOptions(
    input: ActionInput<"UpdateStopwordOptions">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("UpdateStopwordOptions", input, options);
  }

  /** Configures the synonym dictionary for the search domain. */
  updateSynonymOptions(
    input: ActionInput<"UpdateSynonymOptions">,
    options?: RequestOptions
  ): Promise<string> {
    return this.call("UpdateSynonymOptions", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudSearchClientConfig = {}): CloudSearchClient {
  return new CloudSearchClient(config);
}
