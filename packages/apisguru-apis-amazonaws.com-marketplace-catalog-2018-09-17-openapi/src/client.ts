/**
 * Zero-dependency TypeScript SDK for the AWS Marketplace Catalog Service API
 * (`apisguru-apis-amazonaws.com-marketplace-catalog-2018-09-17-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "PATCH", path: "/CancelChangeSet#catalog&changeSetId", operationId: "CancelChangeSet" },
  { method: "DELETE", path: "/DeleteResourcePolicy#resourceArn", operationId: "DeleteResourcePolicy" },
  { method: "GET", path: "/DescribeChangeSet#catalog&changeSetId", operationId: "DescribeChangeSet" },
  { method: "GET", path: "/DescribeEntity#catalog&entityId", operationId: "DescribeEntity" },
  { method: "GET", path: "/GetResourcePolicy#resourceArn", operationId: "GetResourcePolicy" },
  { method: "POST", path: "/ListChangeSets", operationId: "ListChangeSets" },
  { method: "POST", path: "/ListEntities", operationId: "ListEntities" },
  { method: "POST", path: "/ListTagsForResource", operationId: "ListTagsForResource" },
  { method: "POST", path: "/PutResourcePolicy", operationId: "PutResourcePolicy" },
  { method: "POST", path: "/StartChangeSet", operationId: "StartChangeSet" },
  { method: "POST", path: "/TagResource", operationId: "TagResource" },
  { method: "POST", path: "/UntagResource", operationId: "UntagResource" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A tag key/value pair. */
export interface Tag {
  readonly Key: string;
  readonly Value: string;
}

/** Filter object accepted by `ListEntities` and `ListChangeSets`. */
export interface Filter {
  readonly Name?: string;
  readonly ValueList?: readonly string[];
}

/** Sort descriptor accepted by `ListEntities` and `ListChangeSets`. */
export interface Sort {
  readonly SortBy?: string;
  readonly SortOrder?: "ASCENDING" | "DESCENDING";
}

/** Pagination parameters shared by the list operations. */
export interface PaginationParams {
  readonly MaxResults?: string;
  readonly NextToken?: string;
}

/** Body of `ListChangeSets`. */
export interface ListChangeSetsInput {
  readonly Catalog: string;
  readonly FilterList?: readonly Filter[];
  readonly Sort?: Sort;
  readonly MaxResults?: number;
  readonly NextToken?: string;
}

/** Body of `ListEntities`. */
export interface ListEntitiesInput {
  readonly Catalog: string;
  readonly EntityType: string;
  readonly FilterList?: readonly Filter[];
  readonly Sort?: Sort;
  readonly NextToken?: string;
  readonly MaxResults?: number;
  readonly OwnershipType?: "SELF" | "SHARED";
}

/** A change requested through `StartChangeSet`. */
export interface Change {
  readonly ChangeType: string;
  readonly Entity: { readonly Type: string; readonly Identifier?: string };
  readonly Details: string;
  readonly EntityTags?: readonly Tag[];
  readonly ChangeName?: string;
}

/** Body of `StartChangeSet`. */
export interface StartChangeSetInput {
  readonly Catalog: string;
  readonly ChangeSet: readonly Change[];
  readonly ChangeSetName?: string;
  readonly ClientRequestToken?: string;
  readonly ChangeSetTags?: readonly Tag[];
}

/** Change summary embedded in change set descriptions. */
export interface ChangeSummary {
  readonly ChangeType?: string;
  readonly Entity?: { readonly Type?: string; readonly Identifier?: string };
  readonly Details?: string;
  readonly ErrorDetailList?: readonly { readonly ErrorCode?: string; readonly ErrorMessage?: string }[];
  readonly ChangeName?: string;
}

/** Change set summary item returned by `ListChangeSets`. */
export interface ChangeSetSummaryListItem {
  readonly ChangeSetId?: string;
  readonly ChangeSetArn?: string;
  readonly ChangeSetName?: string;
  readonly StartTime?: string;
  readonly EndTime?: string;
  readonly Status?: string;
  readonly EntityIdList?: readonly string[];
  readonly FailureCode?: string;
}

/** Entity summary item returned by `ListEntities`. */
export interface EntitySummary {
  readonly Name?: string;
  readonly EntityType?: string;
  readonly EntityId?: string;
  readonly EntityArn?: string;
  readonly LastModifiedDate?: string;
  readonly Visibility?: string;
}

/** Response of `CancelChangeSet`. */
export interface CancelChangeSetResponse {
  readonly ChangeSetId?: string;
  readonly ChangeSetArn?: string;
}

/** Response of `DescribeChangeSet`. */
export interface DescribeChangeSetResponse {
  readonly ChangeSetId?: string;
  readonly ChangeSetArn?: string;
  readonly ChangeSetName?: string;
  readonly StartTime?: string;
  readonly EndTime?: string;
  readonly Status?: string;
  readonly FailureCode?: string;
  readonly FailureDescription?: string;
  readonly ChangeSet?: readonly ChangeSummary[];
}

/** Response of `DescribeEntity`. */
export interface DescribeEntityResponse {
  readonly EntityType?: string;
  readonly EntityIdentifier?: string;
  readonly EntityArn?: string;
  readonly LastModifiedDate?: string;
  readonly Details?: string;
}

/** Response of `GetResourcePolicy`. */
export interface GetResourcePolicyResponse {
  readonly Policy?: string;
}

/** Response of `ListChangeSets`. */
export interface ListChangeSetsResponse {
  readonly ChangeSetSummaryList?: readonly ChangeSetSummaryListItem[];
  readonly NextToken?: string;
}

/** Response of `ListEntities`. */
export interface ListEntitiesResponse {
  readonly EntitySummaryList?: readonly EntitySummary[];
  readonly NextToken?: string;
}

/** Response of `ListTagsForResource`. */
export interface ListTagsForResourceResponse {
  readonly ResourceArn?: string;
  readonly Tags?: readonly Tag[];
}

/** Response of `StartChangeSet`. */
export interface StartChangeSetResponse {
  readonly ChangeSetId?: string;
  readonly ChangeSetArn?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request (for example an `Authorization` signature). */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://catalog.marketplace.us-east-1.amazonaws.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the AWS Marketplace Catalog Service.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: signedHeader } });
 * const entities = await client.listEntities({ Catalog: "AWSMarketplace", EntityType: "AmiProduct" });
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
    const encoded = relative
      .split("/")
      .map((segment) => segment.replace(/#/g, "%23"))
      .join("/");
    const url = new URL(`${base}${encoded}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `PATCH /CancelChangeSet#catalog&changeSetId` — cancels an open change request. */
  async cancelChangeSet(
    params: { readonly catalog: string; readonly changeSetId: string },
    options: RequestOptions = {}
  ): Promise<CancelChangeSetResponse> {
    return this.request<CancelChangeSetResponse>(
      "PATCH",
      "/CancelChangeSet#catalog&changeSetId",
      { catalog: params.catalog, changeSetId: params.changeSetId },
      undefined,
      options
    );
  }

  /** `DELETE /DeleteResourcePolicy#resourceArn` — deletes a resource-based policy. */
  async deleteResourcePolicy(
    params: { readonly resourceArn: string },
    options: RequestOptions = {}
  ): Promise<Record<string, never>> {
    return this.request<Record<string, never>>(
      "DELETE",
      "/DeleteResourcePolicy#resourceArn",
      { resourceArn: params.resourceArn },
      undefined,
      options
    );
  }

  /** `GET /DescribeChangeSet#catalog&changeSetId` — describes a change set. */
  async describeChangeSet(
    params: { readonly catalog: string; readonly changeSetId: string },
    options: RequestOptions = {}
  ): Promise<DescribeChangeSetResponse> {
    return this.request<DescribeChangeSetResponse>(
      "GET",
      "/DescribeChangeSet#catalog&changeSetId",
      { catalog: params.catalog, changeSetId: params.changeSetId },
      undefined,
      options
    );
  }

  /** `GET /DescribeEntity#catalog&entityId` — returns entity metadata and content. */
  async describeEntity(
    params: { readonly catalog: string; readonly entityId: string },
    options: RequestOptions = {}
  ): Promise<DescribeEntityResponse> {
    return this.request<DescribeEntityResponse>(
      "GET",
      "/DescribeEntity#catalog&entityId",
      { catalog: params.catalog, entityId: params.entityId },
      undefined,
      options
    );
  }

  /** `GET /GetResourcePolicy#resourceArn` — gets a resource-based policy. */
  async getResourcePolicy(
    params: { readonly resourceArn: string },
    options: RequestOptions = {}
  ): Promise<GetResourcePolicyResponse> {
    return this.request<GetResourcePolicyResponse>(
      "GET",
      "/GetResourcePolicy#resourceArn",
      { resourceArn: params.resourceArn },
      undefined,
      options
    );
  }

  /** `POST /ListChangeSets` — lists change sets owned by the calling account. */
  async listChangeSets(
    body: ListChangeSetsInput,
    pagination: PaginationParams = {},
    options: RequestOptions = {}
  ): Promise<ListChangeSetsResponse> {
    return this.request<ListChangeSetsResponse>(
      "POST",
      "/ListChangeSets",
      { MaxResults: pagination.MaxResults, NextToken: pagination.NextToken },
      body,
      options
    );
  }

  /** `POST /ListEntities` — lists entities of a given type. */
  async listEntities(
    body: ListEntitiesInput,
    pagination: PaginationParams = {},
    options: RequestOptions = {}
  ): Promise<ListEntitiesResponse> {
    return this.request<ListEntitiesResponse>(
      "POST",
      "/ListEntities",
      { MaxResults: pagination.MaxResults, NextToken: pagination.NextToken },
      body,
      options
    );
  }

  /** `POST /ListTagsForResource` — lists tags on an entity or change set. */
  async listTagsForResource(
    body: { readonly ResourceArn: string },
    options: RequestOptions = {}
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "POST",
      "/ListTagsForResource",
      {},
      body,
      options
    );
  }

  /** `POST /PutResourcePolicy` — attaches a resource-based policy to an entity. */
  async putResourcePolicy(
    body: { readonly ResourceArn: string; readonly Policy: string },
    options: RequestOptions = {}
  ): Promise<Record<string, never>> {
    return this.request<Record<string, never>>("POST", "/PutResourcePolicy", {}, body, options);
  }

  /** `POST /StartChangeSet` — requests changes for entities. */
  async startChangeSet(
    body: StartChangeSetInput,
    options: RequestOptions = {}
  ): Promise<StartChangeSetResponse> {
    return this.request<StartChangeSetResponse>("POST", "/StartChangeSet", {}, body, options);
  }

  /** `POST /TagResource` — tags an entity or change set. */
  async tagResource(
    body: { readonly ResourceArn: string; readonly Tags: readonly Tag[] },
    options: RequestOptions = {}
  ): Promise<Record<string, never>> {
    return this.request<Record<string, never>>("POST", "/TagResource", {}, body, options);
  }

  /** `POST /UntagResource` — removes tags from an entity or change set. */
  async untagResource(
    body: { readonly ResourceArn: string; readonly TagKeys: readonly string[] },
    options: RequestOptions = {}
  ): Promise<Record<string, never>> {
    return this.request<Record<string, never>>("POST", "/UntagResource", {}, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
