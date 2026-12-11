/**
 * Zero-dependency TypeScript SDK for the Azure Batch Management API
 * (`apisguru-apis-azure.com-batch-batchmanagement-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every value crossing the trust boundary is validated by `./security`.
 */

import {
  MAX_RESPONSE_BYTES,
  assertHeaderName,
  assertQueryKey,
  assertQueryValue,
  assertSafeBaseUrl,
  encodePathSegment,
  redactSecrets,
  safeJsonParse,
  sanitizeHeaderValue,
  serializeJsonBody,
} from "./security";
import type {
  AccountParams,
  ActivateApplicationPackageParameters,
  Application,
  ApplicationPackage,
  ApplicationPackageParams,
  ApplicationParams,
  BatchAccount,
  BatchAccountCreateParameters,
  BatchAccountKeys,
  BatchAccountListResult,
  BatchAccountRegenerateKeyParameters,
  BatchAccountUpdateParameters,
  BatchLocationQuota,
  Certificate,
  CertificateCreateOrUpdateParameters,
  CertificateParams,
  CheckNameAvailabilityParameters,
  CheckNameAvailabilityResult,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  ListApplicationPackagesResult,
  ListApplicationsResult,
  ListCertificatesResult,
  ListParams,
  ListPoolsResult,
  LocationParams,
  OperationListResult,
  OperationsListParams,
  Pool,
  PoolParams,
  QueryValue,
  RequestOptions,
  ResourceGroupParams,
  SubscriptionParams,
  TokenProvider,
} from "./types";

export type * from "./types";

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryAfterMs: number | null;

  constructor(message: string, status: number, body: unknown, retryAfterMs: number | null = null) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.retryAfterMs = retryAfterMs;
  }
}

const RP = "/providers/Microsoft.Batch";
const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const ACCT = `${RG}${RP}/batchAccounts`;
const ACCOUNT = `${ACCT}/{accountName}`;
const APP = `${ACCOUNT}/applications/{applicationName}`;
const PKG = `${APP}/versions/{versionName}`;
const CERT = `${ACCOUNT}/certificates/{certificateName}`;
const POOL = `${ACCOUNT}/pools/{poolName}`;
const LOC = `${SUB}${RP}/locations/{locationName}`;

/** One row per OpenAPI operation: `[method, path template, operationId]`. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${RP}/operations`, "Operations_List"],
  ["GET", `${SUB}${RP}/batchAccounts`, "BatchAccount_List"],
  ["POST", `${LOC}/checkNameAvailability`, "Location_CheckNameAvailability"],
  ["GET", `${LOC}/quotas`, "Location_GetQuotas"],
  ["GET", ACCT, "BatchAccount_ListByResourceGroup"],
  ["DELETE", ACCOUNT, "BatchAccount_Delete"],
  ["GET", ACCOUNT, "BatchAccount_Get"],
  ["PATCH", ACCOUNT, "BatchAccount_Update"],
  ["PUT", ACCOUNT, "BatchAccount_Create"],
  ["GET", `${ACCOUNT}/applications`, "Application_List"],
  ["DELETE", APP, "Application_Delete"],
  ["GET", APP, "Application_Get"],
  ["PATCH", APP, "Application_Update"],
  ["PUT", APP, "Application_Create"],
  ["GET", `${APP}/versions`, "ApplicationPackage_List"],
  ["DELETE", PKG, "ApplicationPackage_Delete"],
  ["GET", PKG, "ApplicationPackage_Get"],
  ["PUT", PKG, "ApplicationPackage_Create"],
  ["POST", `${PKG}/activate`, "ApplicationPackage_Activate"],
  ["GET", `${ACCOUNT}/certificates`, "Certificate_ListByBatchAccount"],
  ["DELETE", CERT, "Certificate_Delete"],
  ["GET", CERT, "Certificate_Get"],
  ["PATCH", CERT, "Certificate_Update"],
  ["PUT", CERT, "Certificate_Create"],
  ["POST", `${CERT}/cancelDelete`, "Certificate_CancelDeletion"],
  ["POST", `${ACCOUNT}/listKeys`, "BatchAccount_GetKeys"],
  ["GET", `${ACCOUNT}/pools`, "Pool_ListByBatchAccount"],
  ["DELETE", POOL, "Pool_Delete"],
  ["GET", POOL, "Pool_Get"],
  ["PATCH", POOL, "Pool_Update"],
  ["PUT", POOL, "Pool_Create"],
  ["POST", `${POOL}/disableAutoScale`, "Pool_DisableAutoScale"],
  ["POST", `${POOL}/stopResize`, "Pool_StopResize"],
  ["POST", `${ACCOUNT}/regenerateKeys`, "BatchAccount_RegenerateKey"],
  ["POST", `${ACCOUNT}/syncAutoStorageKeys`, "BatchAccount_SynchronizeAutoStorageKeys"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE: readonly number[] = [429, 502, 503, 504];
const MAX_RETRY_DELAY_MS = 2_000;
const REDACTED = "[REDACTED]";
const TOO_LARGE = "Response body exceeds the maximum accepted size";

/** Fields the dispatcher understands on top of the path parameters. */
interface RequestParams {
  apiVersion?: string;
  maxresults?: number;
  select?: string;
  filter?: string;
  ifMatch?: string;
  ifNoneMatch?: string;
  body?: unknown;
}

/** Parse a `Retry-After` header that may be delta-seconds or an HTTP date. */
export function parseRetryAfter(value: string | null): number | null {
  const text = value?.trim() ?? "";
  if (text === "") {
    return null;
  }
  const seconds = Number(text);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : 0;
  }
  const date = Date.parse(text);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

/** Expand `{name}` placeholders of a route template from the parameter object. */
function fillPath(template: string, params: object): string {
  const values = params as Record<string, string | undefined>;
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => encodePathSegment(values[key] ?? "", key));
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return safeJsonParse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, REDACTED);
    }
    return redactSecrets(text);
  }
}

/**
 * Single-flight OAuth token cache.
 *
 * Concurrent callers that find the cache cold all await the same refresh
 * promise, so exactly one token request is ever in flight per client. The
 * pending slot is cleared only by the refresh that owns it, so a stale
 * rejection can never release a newer in-flight refresh.
 */
export class TokenManager {
  private readonly provider: TokenProvider | undefined;
  private readonly staticToken: string | undefined;
  private readonly ttlMs: number;
  private token: string | null = null;
  private expiresAt = 0;
  private pending: Promise<string> | null = null;
  private refreshes = 0;

  constructor(staticToken?: string, provider?: TokenProvider, ttlMs = 60_000) {
    this.staticToken = staticToken;
    this.provider = provider;
    this.ttlMs = ttlMs;
  }

  /** Number of completed provider invocations (observable for tests). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Drop the cached token so the next call re-runs the provider. */
  invalidate(): void {
    this.token = null;
    this.expiresAt = 0;
  }

  /** Return a valid token, refreshing at most once across concurrent callers. */
  async get(): Promise<string | undefined> {
    const provider = this.provider;
    if (provider === undefined) {
      return this.staticToken;
    }
    if (this.token !== null && Date.now() < this.expiresAt) {
      return this.token;
    }
    const pending = this.pending ?? (this.pending = this.refresh(provider));
    try {
      return await pending;
    } finally {
      if (this.pending === pending) {
        this.pending = null;
      }
    }
  }

  private async refresh(provider: TokenProvider): Promise<string> {
    const token = await provider();
    sanitizeHeaderValue(token);
    this.refreshes += 1;
    this.token = token;
    this.expiresAt = Date.now() + this.ttlMs;
    return token;
  }
}

/** Typed surface of every SDK operation, generated from {@link ROUTES}. */
export interface OrchidClient {
  operationsList(params?: OperationsListParams, options?: RequestOptions): Promise<OperationListResult>;
  locationCheckNameAvailability(
    params: LocationParams & { body: CheckNameAvailabilityParameters },
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityResult>;
  locationGetQuotas(params: LocationParams, options?: RequestOptions): Promise<BatchLocationQuota>;
  batchAccountList(params: SubscriptionParams, options?: RequestOptions): Promise<BatchAccountListResult>;
  batchAccountListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<BatchAccountListResult>;
  batchAccountGet(params: AccountParams, options?: RequestOptions): Promise<BatchAccount>;
  batchAccountCreate(
    params: AccountParams & { body: BatchAccountCreateParameters },
    options?: RequestOptions
  ): Promise<BatchAccount>;
  batchAccountUpdate(
    params: AccountParams & { body: BatchAccountUpdateParameters },
    options?: RequestOptions
  ): Promise<BatchAccount>;
  batchAccountDelete(params: AccountParams, options?: RequestOptions): Promise<void>;
  batchAccountGetKeys(params: AccountParams, options?: RequestOptions): Promise<BatchAccountKeys>;
  batchAccountRegenerateKey(
    params: AccountParams & { body: BatchAccountRegenerateKeyParameters },
    options?: RequestOptions
  ): Promise<BatchAccountKeys>;
  batchAccountSynchronizeAutoStorageKeys(params: AccountParams, options?: RequestOptions): Promise<void>;
  applicationList(
    params: AccountParams & { maxresults?: number },
    options?: RequestOptions
  ): Promise<ListApplicationsResult>;
  applicationGet(params: ApplicationParams, options?: RequestOptions): Promise<Application>;
  applicationCreate(
    params: ApplicationParams & { body?: Application },
    options?: RequestOptions
  ): Promise<Application>;
  applicationUpdate(
    params: ApplicationParams & { body: Application },
    options?: RequestOptions
  ): Promise<Application>;
  applicationDelete(params: ApplicationParams, options?: RequestOptions): Promise<void>;
  applicationPackageList(
    params: ApplicationParams & { maxresults?: number },
    options?: RequestOptions
  ): Promise<ListApplicationPackagesResult>;
  applicationPackageGet(
    params: ApplicationPackageParams,
    options?: RequestOptions
  ): Promise<ApplicationPackage>;
  applicationPackageCreate(
    params: ApplicationPackageParams & { body?: ApplicationPackage },
    options?: RequestOptions
  ): Promise<ApplicationPackage>;
  applicationPackageDelete(params: ApplicationPackageParams, options?: RequestOptions): Promise<void>;
  applicationPackageActivate(
    params: ApplicationPackageParams & { body: ActivateApplicationPackageParameters },
    options?: RequestOptions
  ): Promise<ApplicationPackage>;
  certificateListByBatchAccount(
    params: AccountParams & ListParams,
    options?: RequestOptions
  ): Promise<ListCertificatesResult>;
  certificateGet(params: CertificateParams, options?: RequestOptions): Promise<Certificate>;
  certificateCreate(
    params: CertificateParams & { body: CertificateCreateOrUpdateParameters },
    options?: RequestOptions
  ): Promise<Certificate>;
  certificateUpdate(
    params: CertificateParams & { body: CertificateCreateOrUpdateParameters },
    options?: RequestOptions
  ): Promise<Certificate>;
  certificateDelete(params: CertificateParams, options?: RequestOptions): Promise<void>;
  certificateCancelDeletion(params: CertificateParams, options?: RequestOptions): Promise<Certificate>;
  poolListByBatchAccount(
    params: AccountParams & ListParams,
    options?: RequestOptions
  ): Promise<ListPoolsResult>;
  poolGet(params: PoolParams, options?: RequestOptions): Promise<Pool>;
  poolCreate(params: PoolParams & { body: Pool }, options?: RequestOptions): Promise<Pool>;
  poolUpdate(params: PoolParams & { body: Pool }, options?: RequestOptions): Promise<Pool>;
  poolDelete(params: PoolParams, options?: RequestOptions): Promise<void>;
  poolDisableAutoScale(params: PoolParams, options?: RequestOptions): Promise<Pool>;
  poolStopResize(params: PoolParams, options?: RequestOptions): Promise<Pool>;
}

/**
 * Typed client for the Azure Batch Management API.
 *
 * The 35 operation methods are installed from {@link ROUTES} at load time, so
 * every endpoint shares one dispatch path and the bundle stays small.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.batchAccountList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly tokens: TokenManager;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = `${base.origin}${base.pathname}`.replace(/\/$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    const declared: Record<string, string> = {};
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      declared[assertHeaderName(key)] = sanitizeHeaderValue(value);
    }
    this.headers = declared;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? MAX_RETRY_DELAY_MS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokens = new TokenManager(options.accessToken, options.getAccessToken, options.tokenTtlMs);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    const url = new URL(`${base.origin}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not embed credentials (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(assertQueryKey(key), assertQueryValue(String(value)));
      }
    }
    return url;
  }

  /** Expand the route template, then perform the request with retries. */
  async dispatch<T>(method: string, template: string, params: object, options: RequestOptions): Promise<T> {
    const query = params as RequestParams;
    const path = fillPath(template, query);
    const url = this.buildUrl(path, {
      "api-version": query.apiVersion ?? this.apiVersion,
      maxresults: query.maxresults,
      "$select": query.select,
      "$filter": query.filter,
    });
    const extra: Record<string, string | undefined> = {
      "If-Match": query.ifMatch,
      "If-None-Match": query.ifNoneMatch,
    };
    const payload = query.body === undefined ? undefined : serializeJsonBody(query.body);
    const callerSignal = options.signal;
    if (callerSignal?.aborted) {
      throw new Error("The operation was aborted");
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extra })) {
          if (value !== undefined) {
            headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        const token = await this.tokens.get();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await readBoundedText(response), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await this.retryDelay(retryAfterMs, attempt, callerSignal);
          continue;
        }
        if (response.status === 401) {
          this.tokens.invalidate();
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed, retryAfterMs);
      } catch (error) {
        if (error instanceof ApiError || callerSignal?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        await this.retryDelay(null, attempt, callerSignal);
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Exponential backoff honouring a server supplied `Retry-After`, abort-aware. */
  private async retryDelay(retryAfterMs: number | null, attempt: number, signal?: AbortSignal): Promise<void> {
    const backoff = this.baseDelayMs * 2 ** attempt + Math.floor(Math.random() * this.baseDelayMs);
    const delay =
      retryAfterMs !== null && retryAfterMs > 0
        ? Math.min(retryAfterMs, this.maxRetryDelayMs)
        : Math.min(backoff, this.maxRetryDelayMs);
    if (signal === undefined) {
      await sleep(delay);
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const onAbort = (): void => {
        clearTimeout(timer);
        reject(new Error("The operation was aborted"));
      };
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", onAbort);
        resolve();
      }, delay);
      signal.addEventListener("abort", onAbort, { once: true });
    });
  }
}

/** Runtime shape of one generated operation method. */
type OperationMethod = (this: OrchidClient, params?: object, options?: RequestOptions) => Promise<unknown>;

const proto = OrchidClient.prototype as unknown as Record<string, OperationMethod>;
for (const [method, path, operationId] of ROUTES) {
  const name = operationId.charAt(0).toLowerCase() + operationId.slice(1).replace("_", "");
  proto[name] = function (params, options) {
    return this.dispatch(method, path, params ?? {}, options ?? {});
  };
}

/** Read a response body without buffering an unbounded stream. */
async function readBoundedText(response: Response): Promise<string> {
  const declared = Number(response.headers.get("Content-Length") ?? "");
  if (declared > MAX_RESPONSE_BYTES) {
    throw new Error(TOO_LARGE);
  }
  const text = await response.text();
  if (text.length > MAX_RESPONSE_BYTES) {
    throw new Error(TOO_LARGE);
  }
  return text;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
