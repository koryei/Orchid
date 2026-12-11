/**
 * Zero-dependency TypeScript SDK for Netlify's API
 * (`apisguru-apis-netlify.com-2.16.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted value (path parameters, query values, headers, bodies) is
 * hardened in `./security` before it can reach the network.
 */
import {
  assertSafePayload,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  SanitizeError,
} from "./security";
import type { ResponseTypes } from "./models";

export type { ResponseTypes } from "./models";
export { SanitizeError } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload. */
export type Json = Record<string, unknown>;

/** OAuth token state handed to the refresh callback. */
export interface TokenState {
  readonly accessToken: string;
  readonly refreshToken?: string;
}

/** Refreshes an expired access token; called at most once per race window. */
export type RefreshHandler = (state: TokenState) => Promise<TokenState>;

/** Per-request options. */
export interface RequestOptions {
  /** Extra query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON (or raw) request body. */
  body?: unknown;
  /** Content type of the request body (default `application/json`). */
  contentType?: string;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** OAuth access token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** OAuth refresh token handed to {@link ClientOptions.refresh}. */
  refreshToken?: string;
  /** Concurrent-safe OAuth refresh callback. */
  refresh?: RefreshHandler;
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

const DEFAULT_BASE_URL = "https://api.netlify.com/api/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, params?: Record<string, string | number>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return sanitizePathParam(key, value);
  });
}

function appendQuery(url: URL, query?: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
}

// ---------------------------------------------------------------------------
// Operation table
// ---------------------------------------------------------------------------

const ENDPOINTS = [
  ["GET", "/accounts", "listAccountsForUser"],
  ["POST", "/accounts", "createAccount"],
  ["GET", "/accounts/types", "listAccountTypesForUser"],
  ["DELETE", "/accounts/{account_id}", "cancelAccount"],
  ["GET", "/accounts/{account_id}", "getAccount"],
  ["PUT", "/accounts/{account_id}", "updateAccount"],
  ["GET", "/accounts/{account_id}/audit", "listAccountAuditEvents"],
  ["GET", "/accounts/{account_id}/env", "getEnvVars"],
  ["POST", "/accounts/{account_id}/env", "createEnvVars"],
  ["DELETE", "/accounts/{account_id}/env/{key}", "deleteEnvVar"],
  ["GET", "/accounts/{account_id}/env/{key}", "getEnvVar"],
  ["PATCH", "/accounts/{account_id}/env/{key}", "setEnvVarValue"],
  ["PUT", "/accounts/{account_id}/env/{key}", "updateEnvVar"],
  ["DELETE", "/accounts/{account_id}/env/{key}/value/{id}", "deleteEnvVarValue"],
  ["GET", "/billing/payment_methods", "listPaymentMethodsForUser"],
  ["GET", "/builds/{build_id}", "getSiteBuild"],
  ["POST", "/builds/{build_id}/log", "updateSiteBuildLog"],
  ["POST", "/builds/{build_id}/start", "notifyBuildStart"],
  ["GET", "/deploy_keys", "listDeployKeys"],
  ["POST", "/deploy_keys", "createDeployKey"],
  ["DELETE", "/deploy_keys/{key_id}", "deleteDeployKey"],
  ["GET", "/deploy_keys/{key_id}", "getDeployKey"],
  ["DELETE", "/deploys/{deploy_id}", "deleteDeploy"],
  ["GET", "/deploys/{deploy_id}", "getDeploy"],
  ["POST", "/deploys/{deploy_id}/cancel", "cancelSiteDeploy"],
  ["PUT", "/deploys/{deploy_id}/files/{path}", "uploadDeployFile"],
  ["PUT", "/deploys/{deploy_id}/functions/{name}", "uploadDeployFunction"],
  ["POST", "/deploys/{deploy_id}/lock", "lockDeploy"],
  ["POST", "/deploys/{deploy_id}/plugin_runs", "createPluginRun"],
  ["POST", "/deploys/{deploy_id}/unlock", "unlockDeploy"],
  ["GET", "/dns_zones", "getDnsZones"],
  ["POST", "/dns_zones", "createDnsZone"],
  ["DELETE", "/dns_zones/{zone_id}", "deleteDnsZone"],
  ["GET", "/dns_zones/{zone_id}", "getDnsZone"],
  ["GET", "/dns_zones/{zone_id}/dns_records", "getDnsRecords"],
  ["POST", "/dns_zones/{zone_id}/dns_records", "createDnsRecord"],
  ["DELETE", "/dns_zones/{zone_id}/dns_records/{dns_record_id}", "deleteDnsRecord"],
  ["GET", "/dns_zones/{zone_id}/dns_records/{dns_record_id}", "getIndividualDnsRecord"],
  ["PUT", "/dns_zones/{zone_id}/transfer", "transferDnsZone"],
  ["GET", "/forms/{form_id}/submissions", "listFormSubmissions"],
  ["GET", "/hooks", "listHooksBySiteId"],
  ["POST", "/hooks", "createHookBySiteId"],
  ["GET", "/hooks/types", "listHookTypes"],
  ["DELETE", "/hooks/{hook_id}", "deleteHook"],
  ["GET", "/hooks/{hook_id}", "getHook"],
  ["PUT", "/hooks/{hook_id}", "updateHook"],
  ["POST", "/hooks/{hook_id}/enable", "enableHook"],
  ["POST", "/oauth/tickets", "createTicket"],
  ["GET", "/oauth/tickets/{ticket_id}", "showTicket"],
  ["POST", "/oauth/tickets/{ticket_id}/exchange", "exchangeTicket"],
  ["GET", "/services/", "getServices"],
  ["GET", "/services/{addonName}", "showService"],
  ["GET", "/services/{addonName}/manifest", "showServiceManifest"],
  ["GET", "/sites", "listSites"],
  ["POST", "/sites", "createSite"],
  ["DELETE", "/sites/{site_id}", "deleteSite"],
  ["GET", "/sites/{site_id}", "getSite"],
  ["PATCH", "/sites/{site_id}", "updateSite"],
  ["GET", "/sites/{site_id}/assets", "listSiteAssets"],
  ["POST", "/sites/{site_id}/assets", "createSiteAsset"],
  ["DELETE", "/sites/{site_id}/assets/{asset_id}", "deleteSiteAsset"],
  ["GET", "/sites/{site_id}/assets/{asset_id}", "getSiteAssetInfo"],
  ["PUT", "/sites/{site_id}/assets/{asset_id}", "updateSiteAsset"],
  ["GET", "/sites/{site_id}/assets/{asset_id}/public_signature", "getSiteAssetPublicSignature"],
  ["GET", "/sites/{site_id}/build_hooks", "listSiteBuildHooks"],
  ["POST", "/sites/{site_id}/build_hooks", "createSiteBuildHook"],
  ["DELETE", "/sites/{site_id}/build_hooks/{id}", "deleteSiteBuildHook"],
  ["GET", "/sites/{site_id}/build_hooks/{id}", "getSiteBuildHook"],
  ["PUT", "/sites/{site_id}/build_hooks/{id}", "updateSiteBuildHook"],
  ["GET", "/sites/{site_id}/builds", "listSiteBuilds"],
  ["POST", "/sites/{site_id}/builds", "createSiteBuild"],
  ["GET", "/sites/{site_id}/deployed-branches", "listSiteDeployedBranches"],
  ["GET", "/sites/{site_id}/deploys", "listSiteDeploys"],
  ["POST", "/sites/{site_id}/deploys", "createSiteDeploy"],
  ["DELETE", "/sites/{site_id}/deploys/{deploy_id}", "deleteSiteDeploy"],
  ["GET", "/sites/{site_id}/deploys/{deploy_id}", "getSiteDeploy"],
  ["PUT", "/sites/{site_id}/deploys/{deploy_id}", "updateSiteDeploy"],
  ["POST", "/sites/{site_id}/deploys/{deploy_id}/restore", "restoreSiteDeploy"],
  ["GET", "/sites/{site_id}/dns", "getDNSForSite"],
  ["PUT", "/sites/{site_id}/dns", "configureDNSForSite"],
  ["GET", "/sites/{site_id}/files", "listSiteFiles"],
  ["GET", "/sites/{site_id}/files/{file_path}", "getSiteFileByPathName"],
  ["GET", "/sites/{site_id}/forms", "listSiteForms"],
  ["DELETE", "/sites/{site_id}/forms/{form_id}", "deleteSiteForm"],
  ["GET", "/sites/{site_id}/metadata", "getSiteMetadata"],
  ["PUT", "/sites/{site_id}/metadata", "updateSiteMetadata"],
  ["GET", "/sites/{site_id}/plugin_runs/latest", "getLatestPluginRuns"],
  ["PUT", "/sites/{site_id}/plugins/{package}", "updatePlugin"],
  ["PUT", "/sites/{site_id}/rollback", "rollbackSiteDeploy"],
  ["GET", "/sites/{site_id}/service-instances", "listServiceInstancesForSite"],
  ["POST", "/sites/{site_id}/services/{addon}/instances", "createServiceInstance"],
  ["DELETE", "/sites/{site_id}/services/{addon}/instances/{instance_id}", "deleteServiceInstance"],
  ["GET", "/sites/{site_id}/services/{addon}/instances/{instance_id}", "showServiceInstance"],
  ["PUT", "/sites/{site_id}/services/{addon}/instances/{instance_id}", "updateServiceInstance"],
  ["GET", "/sites/{site_id}/snippets", "listSiteSnippets"],
  ["POST", "/sites/{site_id}/snippets", "createSiteSnippet"],
  ["DELETE", "/sites/{site_id}/snippets/{snippet_id}", "deleteSiteSnippet"],
  ["GET", "/sites/{site_id}/snippets/{snippet_id}", "getSiteSnippet"],
  ["PUT", "/sites/{site_id}/snippets/{snippet_id}", "updateSiteSnippet"],
  ["GET", "/sites/{site_id}/ssl", "showSiteTLSCertificate"],
  ["POST", "/sites/{site_id}/ssl", "provisionSiteTLSCertificate"],
  ["GET", "/sites/{site_id}/submissions", "listSiteSubmissions"],
  ["GET", "/sites/{site_id}/traffic_splits", "getSplitTests"],
  ["POST", "/sites/{site_id}/traffic_splits", "createSplitTest"],
  ["GET", "/sites/{site_id}/traffic_splits/{split_test_id}", "getSplitTest"],
  ["PUT", "/sites/{site_id}/traffic_splits/{split_test_id}", "updateSplitTest"],
  ["POST", "/sites/{site_id}/traffic_splits/{split_test_id}/publish", "enableSplitTest"],
  ["POST", "/sites/{site_id}/traffic_splits/{split_test_id}/unpublish", "disableSplitTest"],
  ["PUT", "/sites/{site_id}/unlink_repo", "unlinkSiteRepo"],
  ["DELETE", "/submissions/{submission_id}", "deleteSubmission"],
  ["GET", "/submissions/{submission_id}", "listFormSubmission"],
  ["GET", "/user", "getCurrentUser"],
  ["GET", "/{account_id}/builds/status", "getAccountBuildStatus"],
  ["GET", "/{account_slug}/members", "listMembersForAccount"],
  ["POST", "/{account_slug}/members", "addMemberToAccount"],
  ["DELETE", "/{account_slug}/members/{member_id}", "removeAccountMember"],
  ["GET", "/{account_slug}/members/{member_id}", "getAccountMember"],
  ["PUT", "/{account_slug}/members/{member_id}", "updateAccountMember"],
  ["GET", "/{account_slug}/sites", "listSitesForAccount"],
  ["POST", "/{account_slug}/sites", "createSiteInTeam"],
] as const;

/** One entry of the literal operation table: `[method, path, operationId]`. */
export type EndpointTuple = (typeof ENDPOINTS)[number];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS.map(
  ([method, path, operationId]): EndpointSpec => ({ method, path, operationId })
);

/** Path parameter names extracted from an OpenAPI path template. */
export type PathParamNames<P extends string> = P extends `${string}{${infer K}}${infer R}`
  ? K | PathParamNames<R>
  : never;

/** Parameters accepted by a generated operation method. */
export type CallParams<P extends string = string> = RequestOptions &
  ([PathParamNames<P>] extends [never]
    ? { path?: Record<string, string | number> }
    : { path: Record<PathParamNames<P>, string | number> });

/** The operation methods generated for every OpenAPI operation. */
export type Operations = {
  [Entry in EndpointTuple as Entry[2]]: (
    params?: CallParams<Entry[1]>
  ) => Promise<Entry[2] extends keyof ResponseTypes ? ResponseTypes[Entry[2]] : unknown>;
};

/**
 * Typed client for Netlify's REST API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.NETLIFY_TOKEN });
 * const sites = await client.operations.listSites();
 */
export class OrchidClient {
  readonly baseUrl: string;
  /** One typed method per OpenAPI operation. */
  readonly operations: Operations;
  private token: string | undefined;
  private refreshToken: string | undefined;
  private readonly refresh: RefreshHandler | undefined;
  private readonly refreshInFlight: { current: Promise<TokenState> | null } = { current: null };
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.refreshToken = options.refreshToken;
    this.refresh = options.refresh;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.operations = this.buildOperations();
  }

  /** Current access token (never included in error messages). */
  get accessToken(): string | undefined {
    return this.token;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/[\r\n]/.test(path)) {
      throw new SanitizeError("Invalid CRLF sequence in request path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SanitizeError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new SanitizeError("Credentials in URL are not allowed");
    }
    if (url.origin !== new URL(base).origin) {
      throw new SanitizeError("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** Invoke an operation by HTTP method and path template. */
  async call<T>(
    method: string,
    template: string,
    params: CallParams = {},
    pathParams?: Record<string, string | number>
  ): Promise<T> {
    return this.request<T>(method, fillPath(template, pathParams ?? params.path), params);
  }

  /**
   * Refresh the access token at most once per race window: concurrent callers
   * share the single in-flight refresh instead of minting parallel tokens.
   */
  refreshAccessToken(): Promise<TokenState> {
    const inFlight = this.refreshInFlight.current;
    if (inFlight !== null) {
      return inFlight;
    }
    const handler = this.refresh;
    if (handler === undefined) {
      return Promise.reject(new SanitizeError("No OAuth refresh handler configured"));
    }
    const state: TokenState = { accessToken: this.token ?? "", refreshToken: this.refreshToken };
    const pending = handler(state).then((next) => {
      this.token = next.accessToken;
      this.refreshToken = next.refreshToken;
      this.refreshInFlight.current = null;
      return next;
    });
    this.refreshInFlight.current = pending.catch(() => {
      this.refreshInFlight.current = null;
      return state;
    });
    return pending;
  }

  /** Redact every known credential from a message. */
  redact(message: string): string {
    return redactSecrets(message, [this.token, this.refreshToken]);
  }

  /** Low-level request with timeout, retry and abort handling. */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.query);
    if (options.body !== undefined && typeof options.body !== "string") {
      assertSafePayload(options.body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
        let body: BodyInit | undefined;
        if (typeof options.body === "string" || options.body instanceof Blob) {
          body = options.body;
        } else if (options.body !== undefined) {
          body = JSON.stringify(options.body);
          headers.set("Content-Type", options.contentType ?? "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.refresh !== undefined && attempt < this.maxRetries) {
          await this.refreshAccessToken().catch(() => undefined);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || error instanceof SanitizeError) {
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
    throw new Error(this.redact(`Request failed: ${method} ${path}`));
  }

  private buildOperations(): Operations {
    const ops: Record<string, (params?: CallParams) => Promise<unknown>> = {};
    for (const endpoint of SDK_ENDPOINTS) {
      ops[endpoint.operationId] = (params?: CallParams) =>
        this.call(endpoint.method, endpoint.path, params ?? {}, params?.path);
    }
    return ops as unknown as Operations;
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
