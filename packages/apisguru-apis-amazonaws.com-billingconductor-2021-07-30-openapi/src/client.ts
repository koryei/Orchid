/**
 * Zero-dependency TypeScript SDK for the AWS Billing Conductor API (2021-07-30).
 *
 * Every operation is one short row of the operation table; the SDK methods,
 * `SDK_ENDPOINTS` and the MCP tool metadata are derived from that table, so an
 * operation costs one row instead of a method plus a schema. Only Web Standards
 * are used: fetch, URL, URLSearchParams, Headers and AbortController.
 *
 * The public type surface lives in `./types` and is re-exported here; types are
 * erased at build time so they cost nothing in the shipped bundle.
 */
import type * as T from "./types";

export * from "./types";

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://billingconductor.${DEFAULT_REGION}.amazonaws.com`;

/** Deepest object nesting accepted in a request body. */
export const MAX_PAYLOAD_DEPTH = 32;
/** Largest serialized request body accepted, in characters. */
export const MAX_PAYLOAD_BYTES = 1_048_576;

/**
 * Operation table: one line per OpenAPI operation, `METHOD path operationId`,
 * with a trailing `q` when the operation also accepts query parameters.
 */
const TABLE = `POST /associate-accounts AssociateAccounts
PUT /associate-pricing-rules AssociatePricingRules
PUT /batch-associate-resources-to-custom-line-item BatchAssociateResourcesToCustomLineItem
PUT /batch-disassociate-resources-from-custom-line-item BatchDisassociateResourcesFromCustomLineItem
POST /create-billing-group CreateBillingGroup
POST /create-custom-line-item CreateCustomLineItem
POST /create-pricing-plan CreatePricingPlan
POST /create-pricing-rule CreatePricingRule
POST /delete-billing-group DeleteBillingGroup
POST /delete-custom-line-item DeleteCustomLineItem
POST /delete-pricing-plan DeletePricingPlan
POST /delete-pricing-rule DeletePricingRule
POST /disassociate-accounts DisassociateAccounts
PUT /disassociate-pricing-rules DisassociatePricingRules
POST /list-account-associations ListAccountAssociations q
POST /list-billing-group-cost-reports ListBillingGroupCostReports q
POST /list-billing-groups ListBillingGroups q
POST /list-custom-line-item-versions ListCustomLineItemVersions q
POST /list-custom-line-items ListCustomLineItems q
POST /list-pricing-plans ListPricingPlans q
POST /list-pricing-plans-associated-with-pricing-rule ListPricingPlansAssociatedWithPricingRule q
POST /list-pricing-rules ListPricingRules q
POST /list-pricing-rules-associated-to-pricing-plan ListPricingRulesAssociatedToPricingPlan q
POST /list-resources-associated-to-custom-line-item ListResourcesAssociatedToCustomLineItem q
GET /tags/{ResourceArn} ListTagsForResource
POST /tags/{ResourceArn} TagResource
DELETE /tags/{ResourceArn}#tagKeys UntagResource q
POST /update-billing-group UpdateBillingGroup
POST /update-custom-line-item UpdateCustomLineItem
PUT /update-pricing-plan UpdatePricingPlan
PUT /update-pricing-rule UpdatePricingRule`;

/** One row of {@link OPERATIONS}: method, path template, operation id, query flag. */
export type OperationRow = readonly [method: string, path: string, operationId: string, paged: boolean];

/** Every operation of the service, parsed once from {@link TABLE}. */
export const OPERATIONS: readonly OperationRow[] = TABLE.split("\n").map((line) => {
  const [method = "", path = "", operationId = "", flag] = line.split(" ");
  return [method, path, operationId, flag === "q"] as const;
});

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly T.EndpointSpec[] = OPERATIONS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Looks up one row of {@link OPERATIONS} by operation id. */
function findOperation(operationId: string): OperationRow {
  const operation = OPERATIONS.find((row) => row[2] === operationId);
  if (operation === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return operation;
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const CRLF = /[\r\n]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const PRE_ENCODED_TRAVERSAL = /%2e|%2f|%5c/i;
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Encodes one path segment, rejecting CRLF and traversal attempts. */
export function encodeSegment(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (value.length === 0) {
    throw new Error("Path parameter must be a non-empty string");
  }
  if (value.includes("..") || PRE_ENCODED_TRAVERSAL.test(value) || value.includes("\\")) {
    throw new Error("Refusing path traversal sequence in path parameter");
  }
  return encodeURIComponent(value);
}

/** Substitutes `{name}` placeholders in a path template. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeSegment(value);
  });
}

function assertSafeQueryPart(key: string, value: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Refusing forbidden query key: ${key}`);
  }
  if (CONTROL_CHARS.test(value) || CRLF.test(value)) {
    throw new Error("Invalid control character in query parameter");
  }
}

/** Appends query parameters to `path`, preserving any fragment. */
export function appendQuery(path: string, params: Record<string, T.QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        assertSafeQueryPart(key, item);
        search.append(key, item);
      }
    } else {
      const text = String(value);
      assertSafeQueryPart(key, text);
      search.append(key, text);
    }
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

/** Strips credentials and secret tokens from a message before it is surfaced. */
export function redactSecrets(input: string): string {
  return input
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [redacted]")
    .replace(/\b[A-Za-z0-9+/]{20,}={0,2}\b/g, "[redacted]")
    .replace(
      /([?&](?:X-Amz-Signature|X-Amz-Credential|X-Amz-Security-Token|token|api[_-]?key)=)[^&\s]*/gi,
      "$1[redacted]"
    );
}

/** Validates a header name and value, refusing CRLF injection. */
export function sanitizeHeader(name: string, value: string): { name: string; value: string } {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
  }
  return { name, value };
}

/** Recursively copies a JSON value, rejecting prototype keys, cycles and deep nesting. */
export function sanitizeJsonValue(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload exceeds maximum nesting depth");
  }
  if (typeof value === "string") {
    if (CONTROL_CHARS.test(value)) {
      throw new Error("Invalid control character in payload");
    }
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Non finite number in payload");
    }
    return value;
  }
  if (typeof value === "bigint" || typeof value === "function" || typeof value === "symbol") {
    throw new Error(`Unsupported payload value of type ${typeof value}`);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (seen.has(value)) {
    throw new Error("Cyclic payload is not allowed");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    const items = value.map((entry) => sanitizeJsonValue(entry, depth + 1, seen));
    seen.delete(value);
    return items;
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Refusing forbidden payload key: ${key}`);
    }
    if (CONTROL_CHARS.test(key)) {
      throw new Error("Invalid control character in payload key");
    }
    out[key] = sanitizeJsonValue(entry, depth + 1, seen);
  }
  seen.delete(value);
  return out;
}

/** Sanitizes a request body and enforces the maximum serialized size. */
export function sanitizePayload(body: T.JsonObject): T.JsonObject {
  const clean = sanitizeJsonValue(body) as Record<string, unknown>;
  if (JSON.stringify(clean).length > MAX_PAYLOAD_BYTES) {
    throw new Error("Payload exceeds maximum size");
  }
  return clean as T.JsonObject;
}

/** Error thrown for every non-2xx response. */
export class BillingConductorApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BillingConductorApiError";
    this.status = status;
    this.body = body;
  }
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function backoff(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 2000) : 50 * (attempt + 1);
}

function aborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Sleeps for `ms`, rejecting early when `signal` aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (aborted(signal)) {
      reject(new Error("Request aborted"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort(): void {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function resolveBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Base URL must use http or https");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return url;
}

/**
 * Client for the AWS Billing Conductor API.
 *
 * Transport concerns (origin locking, payload sanitization, header injection
 * checks, single-flight token refresh, timeouts, abort signals, retry with
 * backoff) live in one place, so an endpoint costs one row in {@link OPERATIONS}.
 */
export class BillingConductorClient {
  private readonly baseOrigin: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokenProvider: ((staleToken?: string) => Promise<string>) | undefined;
  private readonly authHeader: string;
  private cachedToken: string | null = null;
  private pendingToken: Promise<string> | null = null;

  constructor(config: T.BillingConductorClientConfig = {}) {
    const base = resolveBaseUrl(
      config.baseUrl ?? `https://billingconductor.${config.region ?? DEFAULT_REGION}.amazonaws.com`
    );
    this.baseOrigin = base.origin;
    this.defaultHeaders = { "Content-Type": "application/json", Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      const safe = sanitizeHeader(key, value);
      this.defaultHeaders[safe.name] = safe.value;
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.tokenProvider = config.tokenProvider;
    this.authHeader = config.authHeader ?? "Authorization";
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    if (CRLF.test(relative)) {
      throw new Error("Invalid CRLF sequence in request path");
    }
    const url = new URL(`${this.baseOrigin}${relative}`);
    if (url.origin !== this.baseOrigin || url.username !== "" || url.password !== "") {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /** Drops the cached token so the next request refreshes it. */
  invalidateToken(): void {
    this.cachedToken = null;
  }

  /**
   * Returns the token, sharing one in-flight refresh across concurrent callers.
   * A refresh failure is never cached, so the next caller starts a fresh attempt.
   */
  private authToken(): Promise<string | null> {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return Promise.resolve(null);
    }
    if (this.cachedToken !== null) {
      return Promise.resolve(this.cachedToken);
    }
    if (this.pendingToken === null) {
      this.pendingToken = provider(this.cachedToken ?? undefined)
        .then((token) => {
          if (typeof token !== "string" || token.length === 0 || CRLF.test(token)) {
            throw new Error("Token provider returned an invalid token");
          }
          this.cachedToken = token;
          return token;
        })
        .finally(() => {
          this.pendingToken = null;
        });
    }
    return this.pendingToken;
  }

  /** Refreshes once after a 401, sharing the refresh with concurrent callers. */
  private async refreshAfterUnauthorized(used: string): Promise<string | null> {
    if (this.cachedToken !== null && this.cachedToken !== used) {
      return this.cachedToken;
    }
    this.invalidateToken();
    return this.authToken();
  }

  /** One request: sanitization, auth, timeout, retry and error mapping. */
  private async send(
    method: string,
    path: string,
    body?: T.JsonObject,
    options?: T.RequestOptions
  ): Promise<unknown> {
    const external = options?.signal ?? this.signal;
    if (aborted(external)) {
      throw new Error(`Request aborted before dispatch: ${path}`);
    }
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    const baseHeaders = new Headers(this.defaultHeaders);
    for (const [key, value] of Object.entries(options?.headers ?? {})) {
      const safe = sanitizeHeader(key, value);
      baseHeaders.set(safe.name, safe.value);
    }
    let token = await this.authToken();
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(baseHeaders);
        if (token !== null) {
          headers.set(this.authHeader, token);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && token !== null) {
          const refreshed = await this.refreshAfterUnauthorized(token);
          if (refreshed !== null && attempt < this.maxRetries) {
            token = refreshed;
            continue;
          }
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoff(attempt, response.headers.get("Retry-After")), external);
          continue;
        }
        throw new BillingConductorApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof BillingConductorApiError) {
          throw error;
        }
        if (aborted(external) || attempt >= this.maxRetries) {
          break;
        }
        try {
          await sleep(backoff(attempt, null), external);
        } catch {
          break;
        }
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new Error(redactSecrets(lastError instanceof Error ? lastError.message : String(lastError)));
  }

  /** Dispatches a row of {@link OPERATIONS} by operation id. */
  dispatch(
    operationId: string,
    body?: T.JsonObject,
    query: Record<string, T.QueryValue> = {},
    pathParams: Record<string, string> = {},
    options?: T.RequestOptions
  ): Promise<unknown> {
    const [method, template] = findOperation(operationId);
    return this.send(
      method,
      appendQuery(fillPath(template.split("#")[0] ?? template, pathParams), query),
      body,
      options
    );
  }

  /** Lists the tags of a resource. */
  listTagsForResource(resourceArn: T.ResourceArn, options?: T.RequestOptions): Promise<T.ListTagsForResourceResponse> {
    return this.dispatch("ListTagsForResource", undefined, {}, { ResourceArn: resourceArn }, options) as Promise<
      T.ListTagsForResourceResponse
    >;
  }

  /** Associates the specified tags with a resource. */
  tagResource(
    resourceArn: T.ResourceArn,
    body: T.TagResourceRequest,
    options?: T.RequestOptions
  ): Promise<T.EmptyResponse> {
    return this.dispatch("TagResource", body, {}, { ResourceArn: resourceArn }, options) as Promise<T.EmptyResponse>;
  }

  /** Deletes specified tags from a resource. */
  untagResource(
    resourceArn: T.ResourceArn,
    tagKeys: readonly string[],
    options?: T.RequestOptions
  ): Promise<T.EmptyResponse> {
    return this.dispatch(
      "UntagResource",
      undefined,
      { tagKeys },
      { ResourceArn: resourceArn },
      options
    ) as Promise<T.EmptyResponse>;
  }
}

/** Typed method surface generated from {@link OPERATIONS}, merged into the client. */
export interface BillingConductorClient {
  associateAccounts(body: T.AssociateAccountsRequest, options?: T.RequestOptions): Promise<T.AssociateAccountsOutput>;
  associatePricingRules(
    body: T.AssociatePricingRulesRequest,
    options?: T.RequestOptions
  ): Promise<T.AssociatePricingRulesOutput>;
  batchAssociateResourcesToCustomLineItem(
    body: T.BatchAssociateResourcesToCustomLineItemRequest,
    options?: T.RequestOptions
  ): Promise<T.BatchAssociateResourcesToCustomLineItemOutput>;
  batchDisassociateResourcesFromCustomLineItem(
    body: T.BatchDisassociateResourcesFromCustomLineItemRequest,
    options?: T.RequestOptions
  ): Promise<T.BatchDisassociateResourcesFromCustomLineItemOutput>;
  createBillingGroup(
    body: T.CreateBillingGroupRequest,
    options?: T.RequestOptions
  ): Promise<T.BillingGroupArnOutput>;
  createCustomLineItem(
    body: T.CreateCustomLineItemRequest,
    options?: T.RequestOptions
  ): Promise<T.CustomLineItemArnOutput>;
  createPricingPlan(body: T.CreatePricingPlanRequest, options?: T.RequestOptions): Promise<T.PricingPlanArnOutput>;
  createPricingRule(body: T.CreatePricingRuleRequest, options?: T.RequestOptions): Promise<T.PricingRuleArnOutput>;
  deleteBillingGroup(
    body: T.DeleteBillingGroupRequest,
    options?: T.RequestOptions
  ): Promise<T.BillingGroupArnOutput>;
  deleteCustomLineItem(
    body: T.DeleteCustomLineItemRequest,
    options?: T.RequestOptions
  ): Promise<T.CustomLineItemArnOutput>;
  deletePricingPlan(body: T.DeletePricingPlanRequest, options?: T.RequestOptions): Promise<T.PricingPlanArnOutput>;
  deletePricingRule(body: T.DeletePricingRuleRequest, options?: T.RequestOptions): Promise<T.PricingRuleArnOutput>;
  disassociateAccounts(
    body: T.DisassociateAccountsRequest,
    options?: T.RequestOptions
  ): Promise<T.AssociateAccountsOutput>;
  disassociatePricingRules(
    body: T.DisassociatePricingRulesRequest,
    options?: T.RequestOptions
  ): Promise<T.AssociatePricingRulesOutput>;
  listAccountAssociations(
    body?: T.ListAccountAssociationsRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListAccountAssociationsOutput>;
  listBillingGroupCostReports(
    body?: T.ListBillingGroupCostReportsRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListBillingGroupCostReportsOutput>;
  listBillingGroups(
    body?: T.ListBillingGroupsRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListBillingGroupsOutput>;
  listCustomLineItemVersions(
    body: T.ListCustomLineItemVersionsRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListCustomLineItemVersionsOutput>;
  listCustomLineItems(
    body?: T.ListCustomLineItemsRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListCustomLineItemsOutput>;
  listPricingPlans(
    body?: T.ListPricingPlansRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListPricingPlansOutput>;
  listPricingPlansAssociatedWithPricingRule(
    body: T.ListPricingPlansAssociatedWithPricingRuleRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListPricingPlansAssociatedWithPricingRuleOutput>;
  listPricingRules(
    body?: T.ListPricingRulesRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListPricingRulesOutput>;
  listPricingRulesAssociatedToPricingPlan(
    body: T.ListPricingRulesAssociatedToPricingPlanRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListPricingRulesAssociatedToPricingPlanOutput>;
  listResourcesAssociatedToCustomLineItem(
    body: T.ListResourcesAssociatedToCustomLineItemRequest,
    query?: T.PagingQuery,
    options?: T.RequestOptions
  ): Promise<T.ListResourcesAssociatedToCustomLineItemOutput>;
  updateBillingGroup(
    body: T.UpdateBillingGroupRequest,
    options?: T.RequestOptions
  ): Promise<T.UpdateBillingGroupOutput>;
  updateCustomLineItem(
    body: T.UpdateCustomLineItemRequest,
    options?: T.RequestOptions
  ): Promise<T.UpdateCustomLineItemOutput>;
  updatePricingPlan(
    body: T.UpdatePricingPlanRequest,
    options?: T.RequestOptions
  ): Promise<T.UpdatePricingPlanOutput>;
  updatePricingRule(body: T.UpdatePricingRuleRequest, options?: T.RequestOptions): Promise<T.UpdatePricingRuleOutput>;
}

type GeneratedMethod = (
  body?: T.JsonObject,
  second?: unknown,
  third?: T.RequestOptions
) => Promise<unknown>;

const methodTable = BillingConductorClient.prototype as unknown as Record<string, GeneratedMethod>;

// One generated method per body/query operation; the path operations are written above.
for (const [, path, operationId, paged] of OPERATIONS) {
  if (path.includes("{")) {
    continue;
  }
  methodTable[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function (
    this: BillingConductorClient,
    body?: T.JsonObject,
    second?: unknown,
    third?: T.RequestOptions
  ): Promise<unknown> {
    return paged
      ? this.dispatch(operationId, body, (second ?? {}) as T.PagingQuery, {}, third)
      : this.dispatch(operationId, body, {}, {}, second as T.RequestOptions);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: T.BillingConductorClientConfig = {}): BillingConductorClient {
  return new BillingConductorClient(config);
}
