/**
 * Zero-dependency TypeScript SDK for the Amazon CloudSearch configuration API
 * (`apisguru-apis-amazonaws.com-cloudsearch-2013-01-01-openapi`).
 *
 * The configuration service speaks the AWS Query protocol: every operation is
 * addressed through `/#Action=<Name>` and carries `Action` + `Version` in the
 * query string. Pure Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** HTTP methods used by the AWS Query protocol. */
export type HttpMethod = "GET" | "POST";

/** Shape of a request parameter as declared by the OpenAPI document. */
export type ParamKind = "string" | "boolean" | "int" | "stringList" | "json";

/** Value accepted for a request parameter. */
export type ParamValue =
  | string
  | number
  | boolean
  | readonly string[]
  | Readonly<Record<string, unknown>>;

/** Declarative description of one CloudSearch action. */
export interface OperationSpec {
  readonly params: Readonly<Record<string, ParamKind>>;
  readonly required: readonly string[];
}

/** API version sent with every request. */
export const API_VERSION = "2013-01-01";

/** Pattern every CloudSearch domain name must match. */
export const DOMAIN_NAME_PATTERN = /^[a-z][a-z0-9-]{2,27}$/;

/**
 * Every action of the configuration service with its parameters, mirroring the
 * OpenAPI document (`DomainName`, `Deployed`, `MultiAZ`, structured options...).
 */
export const OPERATION_SPECS = {
  BuildSuggesters: { params: { DomainName: "string" }, required: ["DomainName"] },
  CreateDomain: { params: { DomainName: "string" }, required: ["DomainName"] },
  DefineAnalysisScheme: {
    params: { DomainName: "string", AnalysisScheme: "json" },
    required: ["DomainName", "AnalysisScheme"],
  },
  DefineExpression: {
    params: { DomainName: "string", Expression: "json" },
    required: ["DomainName", "Expression"],
  },
  DefineIndexField: {
    params: { DomainName: "string", IndexField: "json" },
    required: ["DomainName", "IndexField"],
  },
  DefineSuggester: {
    params: { DomainName: "string", Suggester: "json" },
    required: ["DomainName", "Suggester"],
  },
  DeleteAnalysisScheme: {
    params: { DomainName: "string", AnalysisSchemeName: "string" },
    required: ["DomainName", "AnalysisSchemeName"],
  },
  DeleteDomain: { params: { DomainName: "string" }, required: ["DomainName"] },
  DeleteExpression: {
    params: { DomainName: "string", ExpressionName: "string" },
    required: ["DomainName", "ExpressionName"],
  },
  DeleteIndexField: {
    params: { DomainName: "string", IndexFieldName: "string" },
    required: ["DomainName", "IndexFieldName"],
  },
  DeleteSuggester: {
    params: { DomainName: "string", SuggesterName: "string" },
    required: ["DomainName", "SuggesterName"],
  },
  DescribeAnalysisSchemes: {
    params: { DomainName: "string", AnalysisSchemeNames: "stringList", Deployed: "boolean" },
    required: ["DomainName"],
  },
  DescribeAvailabilityOptions: {
    params: { DomainName: "string", Deployed: "boolean" },
    required: ["DomainName"],
  },
  DescribeDomainEndpointOptions: {
    params: { DomainName: "string", Deployed: "boolean" },
    required: ["DomainName"],
  },
  DescribeDomains: { params: { DomainNames: "stringList" }, required: [] },
  DescribeExpressions: {
    params: { DomainName: "string", ExpressionNames: "stringList", Deployed: "boolean" },
    required: ["DomainName"],
  },
  DescribeIndexFields: {
    params: { DomainName: "string", FieldNames: "stringList", Deployed: "boolean" },
    required: ["DomainName"],
  },
  DescribeScalingParameters: { params: { DomainName: "string" }, required: ["DomainName"] },
  DescribeServiceAccessPolicies: {
    params: { DomainName: "string", Deployed: "boolean" },
    required: ["DomainName"],
  },
  DescribeSuggesters: {
    params: { DomainName: "string", SuggesterNames: "stringList", Deployed: "boolean" },
    required: ["DomainName"],
  },
  IndexDocuments: { params: { DomainName: "string" }, required: ["DomainName"] },
  ListDomainNames: { params: {}, required: [] },
  UpdateAvailabilityOptions: {
    params: { DomainName: "string", MultiAZ: "boolean" },
    required: ["DomainName", "MultiAZ"],
  },
  UpdateDomainEndpointOptions: {
    params: { DomainName: "string", DomainEndpointOptions: "json" },
    required: ["DomainName", "DomainEndpointOptions"],
  },
  UpdateScalingParameters: {
    params: { DomainName: "string", ScalingParameters: "json" },
    required: ["DomainName", "ScalingParameters"],
  },
  UpdateServiceAccessPolicies: {
    params: { DomainName: "string", AccessPolicies: "string" },
    required: ["DomainName", "AccessPolicies"],
  },
} as const satisfies Record<string, OperationSpec>;

/** Name of a CloudSearch action. */
export type ActionName = keyof typeof OPERATION_SPECS;

/** Names of the parameters required by an action. */
export type RequiredParam<K extends ActionName> =
  (typeof OPERATION_SPECS)[K]["required"][number];

/** Typed parameter bag for one action. */
export type InvokeParams<K extends ActionName> = {
  readonly [P in RequiredParam<K>]: ParamValue;
} & { readonly [P: string]: ParamValue | undefined };

/** Path template used by every action of this API. */
export function actionPath(action: ActionName): string {
  return `/#Action=${action}`;
}

/** 100% of the operations defined in the OpenAPI document (26 actions x GET/POST). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (
  Object.keys(OPERATION_SPECS) as ActionName[]
).flatMap((action): EndpointSpec[] => [
  { method: "GET", path: actionPath(action), operationId: `GET_${action}` },
  { method: "POST", path: actionPath(action), operationId: `POST_${action}` },
]);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Raw response returned by an operation. */
export interface OperationResult {
  readonly status: number;
  readonly contentType: string;
  readonly headers: Headers;
  readonly body: string;
}

/** Constructor options for {@link CloudSearchClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional CloudSearch endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

/** True when the value is a plain (non-array, non-null) object. */
export function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringList(value: unknown): value is readonly string[] {
  return Array.isArray(value);
}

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

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function toXml(name: string, value: ParamValue): string {
  if (isStringList(value)) {
    return value.map((item) => toXml(name, item)).join("");
  }
  if (isPlainRecord(value)) {
    const inner = Object.entries(value)
      .map(([key, child]) => toXml(key, child as ParamValue))
      .join("");
    return `<${name}>${inner}</${name}>`;
  }
  return `<${name}>${escapeXml(String(value))}</${name}>`;
}

/**
 * Typed client for the Amazon CloudSearch configuration service.
 *
 * @example
 * const client = new CloudSearchClient({ region: "eu-west-1" });
 * const result = await client.get("DescribeDomains", { DomainNames: ["movies"] });
 */
export class CloudSearchClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? `https://cloudsearch.${this.region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an action, optionally with query parameters. */
  buildUrl(
    action: ActionName,
    query?: Readonly<Record<string, ParamValue | undefined>>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const url = new URL(`${base}/`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("Action", action);
    url.searchParams.set("Version", API_VERSION);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined) continue;
      if (isStringList(value)) {
        for (const item of value) url.searchParams.append(key, item);
      } else if (isPlainRecord(value)) {
        url.searchParams.set(key, JSON.stringify(value));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke an action using `GET` (parameters travel in the query string). */
  get<K extends ActionName>(
    action: K,
    params?: InvokeParams<K>,
    options?: RequestOptions
  ): Promise<OperationResult> {
    return this.invoke(action, params, "GET", options);
  }

  /** Invoke an action using `POST` (parameters travel in the XML request body). */
  post<K extends ActionName>(
    action: K,
    params?: InvokeParams<K>,
    options?: RequestOptions
  ): Promise<OperationResult> {
    return this.invoke(action, params, "POST", options);
  }

  /** Invoke one of the 52 OpenAPI operations. */
  async invoke(
    action: ActionName,
    params?: Readonly<Record<string, ParamValue | undefined>>,
    method: HttpMethod = "GET",
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const spec: OperationSpec = OPERATION_SPECS[action];
    const values: Record<string, ParamValue> = {};
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value !== undefined) values[key] = value;
    }
    for (const required of spec.required) {
      if (values[required] === undefined) {
        throw new TypeError(`${action} requires parameter ${required}`);
      }
    }
    const domainName = values["DomainName"];
    if (typeof domainName === "string" && !DOMAIN_NAME_PATTERN.test(domainName)) {
      throw new TypeError(`Invalid DomainName: ${domainName}`);
    }

    const query: Record<string, ParamValue | undefined> = method === "GET" ? values : {};
    const url = this.buildUrl(action, query);
    const body =
      method === "POST"
        ? `<${action}Request>${Object.entries(values)
            .map(([key, value]) => toXml(key, value))
            .join("")}</${action}Request>`
        : null;

    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "text/xml");
        if (body !== null) {
          headers.set("Content-Type", "text/xml");
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return {
            status: response.status,
            contentType: response.headers.get("Content-Type") ?? "",
            headers: response.headers,
            body: text,
          };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${action}`,
          response.status,
          text
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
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
    if (lastError instanceof Error) throw lastError;
    throw new Error(`Request failed: ${method} ${action}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CloudSearchClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudSearchClient {
  return new CloudSearchClient(options);
}
