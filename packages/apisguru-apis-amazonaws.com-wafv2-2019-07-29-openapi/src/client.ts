/**
 * Zero-dependency TypeScript SDK for the AWS WAFV2 API
 * (`apisguru-apis-amazonaws.com-wafv2-2019-07-29-openapi`).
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
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.AssociateWebACL", operationId: "AssociateWebACL" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.CheckCapacity", operationId: "CheckCapacity" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.CreateAPIKey", operationId: "CreateAPIKey" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.CreateIPSet", operationId: "CreateIPSet" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.CreateRegexPatternSet", operationId: "CreateRegexPatternSet" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.CreateRuleGroup", operationId: "CreateRuleGroup" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.CreateWebACL", operationId: "CreateWebACL" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.DeleteFirewallManagerRuleGroups", operationId: "DeleteFirewallManagerRuleGroups" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.DeleteIPSet", operationId: "DeleteIPSet" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.DeleteLoggingConfiguration", operationId: "DeleteLoggingConfiguration" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.DeletePermissionPolicy", operationId: "DeletePermissionPolicy" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.DeleteRegexPatternSet", operationId: "DeleteRegexPatternSet" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.DeleteRuleGroup", operationId: "DeleteRuleGroup" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.DeleteWebACL", operationId: "DeleteWebACL" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.DescribeAllManagedProducts", operationId: "DescribeAllManagedProducts" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.DescribeManagedProductsByVendor", operationId: "DescribeManagedProductsByVendor" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.DescribeManagedRuleGroup", operationId: "DescribeManagedRuleGroup" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.DisassociateWebACL", operationId: "DisassociateWebACL" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.GenerateMobileSdkReleaseUrl", operationId: "GenerateMobileSdkReleaseUrl" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.GetDecryptedAPIKey", operationId: "GetDecryptedAPIKey" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.GetIPSet", operationId: "GetIPSet" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.GetLoggingConfiguration", operationId: "GetLoggingConfiguration" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.GetManagedRuleSet", operationId: "GetManagedRuleSet" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.GetMobileSdkRelease", operationId: "GetMobileSdkRelease" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.GetPermissionPolicy", operationId: "GetPermissionPolicy" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.GetRateBasedStatementManagedKeys", operationId: "GetRateBasedStatementManagedKeys" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.GetRegexPatternSet", operationId: "GetRegexPatternSet" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.GetRuleGroup", operationId: "GetRuleGroup" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.GetSampledRequests", operationId: "GetSampledRequests" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.GetWebACL", operationId: "GetWebACL" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.GetWebACLForResource", operationId: "GetWebACLForResource" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.ListAPIKeys", operationId: "ListAPIKeys" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.ListAvailableManagedRuleGroupVersions", operationId: "ListAvailableManagedRuleGroupVersions" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.ListAvailableManagedRuleGroups", operationId: "ListAvailableManagedRuleGroups" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.ListIPSets", operationId: "ListIPSets" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.ListLoggingConfigurations", operationId: "ListLoggingConfigurations" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.ListManagedRuleSets", operationId: "ListManagedRuleSets" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.ListMobileSdkReleases", operationId: "ListMobileSdkReleases" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.ListRegexPatternSets", operationId: "ListRegexPatternSets" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.ListResourcesForWebACL", operationId: "ListResourcesForWebACL" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.ListRuleGroups", operationId: "ListRuleGroups" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.ListTagsForResource", operationId: "ListTagsForResource" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.ListWebACLs", operationId: "ListWebACLs" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.PutLoggingConfiguration", operationId: "PutLoggingConfiguration" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.PutManagedRuleSetVersions", operationId: "PutManagedRuleSetVersions" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.PutPermissionPolicy", operationId: "PutPermissionPolicy" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.TagResource", operationId: "TagResource" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.UntagResource", operationId: "UntagResource" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.UpdateIPSet", operationId: "UpdateIPSet" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.UpdateManagedRuleSetVersionExpiryDate", operationId: "UpdateManagedRuleSetVersionExpiryDate" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.UpdateRegexPatternSet", operationId: "UpdateRegexPatternSet" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.UpdateRuleGroup", operationId: "UpdateRuleGroup" },
  { method: "POST", path: "/#X-Amz-Target=AWSWAF_20190729.UpdateWebACL", operationId: "UpdateWebACL" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON-compatible value. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload sent in the request body. */
export type JsonObject = { [key: string]: JsonValue };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional endpoint of {@link ClientOptions.region}. */
  baseUrl?: string;
  /** AWS region substituted into the default endpoint (default `us-east-1`). */
  region?: string;
  /** Static headers merged into every request (for example `Authorization`). */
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function defaultBaseUrl(region: string): string {
  return `https://wafv2.${region}.amazonaws.com`;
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

function operationTarget(path: string): string {
  const marker = "X-Amz-Target=";
  const index = path.indexOf(marker);
  if (index < 0) {
    throw new Error(`Path is not an X-Amz-Target operation: ${path}`);
  }
  return decodeURIComponent(path.slice(index + marker.length));
}

/**
 * Typed client for the AWS WAFV2 API.
 *
 * Every operation is exposed twice: as a named method (`client.listWebACLs(...)`)
 * and through the generic `call(operationId, payload)` dispatcher.
 *
 * @example
 * const client = new OrchidClient({ region: "eu-west-1" });
 * const acls = await client.listWebACLs({ Scope: "REGIONAL" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Resolve a region-specific client sharing this client's configuration. */
  withRegion(region: string): OrchidClient {
    return new OrchidClient({
      baseUrl: defaultBaseUrl(region),
      region,
      headers: { ...this.headers },
      timeoutMs: this.timeoutMs,
      maxRetries: this.maxRetries,
      baseDelayMs: this.baseDelayMs,
      fetch: this.fetchFn,
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//") || path.split("/").includes("..")) {
      throw new Error(`Unsafe request path rejected: ${path}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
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

  /** Dispatch by OpenAPI `operationId` with a raw JSON payload. */
  async call(
    operationId: string,
    payload: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request(endpoint.path, payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.AssociateWebACL` */
  associateWebACL(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("AssociateWebACL", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.CheckCapacity` */
  checkCapacity(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("CheckCapacity", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.CreateAPIKey` */
  createAPIKey(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("CreateAPIKey", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.CreateIPSet` */
  createIPSet(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("CreateIPSet", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.CreateRegexPatternSet` */
  createRegexPatternSet(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("CreateRegexPatternSet", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.CreateRuleGroup` */
  createRuleGroup(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("CreateRuleGroup", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.CreateWebACL` */
  createWebACL(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("CreateWebACL", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.DeleteFirewallManagerRuleGroups` */
  deleteFirewallManagerRuleGroups(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DeleteFirewallManagerRuleGroups", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.DeleteIPSet` */
  deleteIPSet(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DeleteIPSet", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.DeleteLoggingConfiguration` */
  deleteLoggingConfiguration(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DeleteLoggingConfiguration", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.DeletePermissionPolicy` */
  deletePermissionPolicy(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DeletePermissionPolicy", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.DeleteRegexPatternSet` */
  deleteRegexPatternSet(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DeleteRegexPatternSet", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.DeleteRuleGroup` */
  deleteRuleGroup(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DeleteRuleGroup", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.DeleteWebACL` */
  deleteWebACL(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DeleteWebACL", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.DescribeAllManagedProducts` */
  describeAllManagedProducts(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DescribeAllManagedProducts", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.DescribeManagedProductsByVendor` */
  describeManagedProductsByVendor(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DescribeManagedProductsByVendor", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.DescribeManagedRuleGroup` */
  describeManagedRuleGroup(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DescribeManagedRuleGroup", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.DisassociateWebACL` */
  disassociateWebACL(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DisassociateWebACL", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.GenerateMobileSdkReleaseUrl` */
  generateMobileSdkReleaseUrl(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GenerateMobileSdkReleaseUrl", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.GetDecryptedAPIKey` */
  getDecryptedAPIKey(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GetDecryptedAPIKey", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.GetIPSet` */
  getIPSet(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GetIPSet", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.GetLoggingConfiguration` */
  getLoggingConfiguration(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GetLoggingConfiguration", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.GetManagedRuleSet` */
  getManagedRuleSet(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GetManagedRuleSet", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.GetMobileSdkRelease` */
  getMobileSdkRelease(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GetMobileSdkRelease", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.GetPermissionPolicy` */
  getPermissionPolicy(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GetPermissionPolicy", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.GetRateBasedStatementManagedKeys` */
  getRateBasedStatementManagedKeys(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GetRateBasedStatementManagedKeys", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.GetRegexPatternSet` */
  getRegexPatternSet(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GetRegexPatternSet", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.GetRuleGroup` */
  getRuleGroup(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GetRuleGroup", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.GetSampledRequests` */
  getSampledRequests(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GetSampledRequests", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.GetWebACL` */
  getWebACL(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GetWebACL", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.GetWebACLForResource` */
  getWebACLForResource(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GetWebACLForResource", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.ListAPIKeys` */
  listAPIKeys(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("ListAPIKeys", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.ListAvailableManagedRuleGroupVersions` */
  listAvailableManagedRuleGroupVersions(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("ListAvailableManagedRuleGroupVersions", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.ListAvailableManagedRuleGroups` */
  listAvailableManagedRuleGroups(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("ListAvailableManagedRuleGroups", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.ListIPSets` */
  listIPSets(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("ListIPSets", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.ListLoggingConfigurations` */
  listLoggingConfigurations(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("ListLoggingConfigurations", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.ListManagedRuleSets` */
  listManagedRuleSets(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("ListManagedRuleSets", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.ListMobileSdkReleases` */
  listMobileSdkReleases(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("ListMobileSdkReleases", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.ListRegexPatternSets` */
  listRegexPatternSets(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("ListRegexPatternSets", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.ListResourcesForWebACL` */
  listResourcesForWebACL(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("ListResourcesForWebACL", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.ListRuleGroups` */
  listRuleGroups(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("ListRuleGroups", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.ListTagsForResource` */
  listTagsForResource(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("ListTagsForResource", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.ListWebACLs` */
  listWebACLs(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("ListWebACLs", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.PutLoggingConfiguration` */
  putLoggingConfiguration(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("PutLoggingConfiguration", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.PutManagedRuleSetVersions` */
  putManagedRuleSetVersions(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("PutManagedRuleSetVersions", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.PutPermissionPolicy` */
  putPermissionPolicy(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("PutPermissionPolicy", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.TagResource` */
  tagResource(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("TagResource", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.UntagResource` */
  untagResource(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("UntagResource", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.UpdateIPSet` */
  updateIPSet(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("UpdateIPSet", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.UpdateManagedRuleSetVersionExpiryDate` */
  updateManagedRuleSetVersionExpiryDate(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("UpdateManagedRuleSetVersionExpiryDate", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.UpdateRegexPatternSet` */
  updateRegexPatternSet(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("UpdateRegexPatternSet", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.UpdateRuleGroup` */
  updateRuleGroup(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("UpdateRuleGroup", payload, options);
  }

  /** `POST /#X-Amz-Target=AWSWAF_20190729.UpdateWebACL` */
  updateWebACL(payload: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("UpdateWebACL", payload, options);
  }

  private async request(path: string, payload: JsonObject, options: RequestOptions): Promise<unknown> {
    const url = this.buildUrl(path);
    const target = operationTarget(path);
    const body = JSON.stringify(payload);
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
        headers.set("Content-Type", "application/x-amz-json-1.1");
        headers.set("X-Amz-Target", sanitizeHeaderValue(target));

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${target}`, response.status, parsed);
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
    throw new Error(`Request failed: ${target}`);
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
