/**
 * Zero-dependency TypeScript SDK for the AWS Single Sign-On (IAM Identity
 * Center portal) API, 2019-06-10.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is described by
 * `specs/valid/apisguru-apis-amazonaws.com-sso-2019-06-10-openapi.json`.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link SsoClient}. */
export interface SsoClientConfig {
  /** Full service endpoint; wins over {@link SsoClientConfig.region}. */
  baseUrl?: string;
  /** AWS region used to build the default endpoint. */
  region?: string;
  /** Suffix appended to the region host (`amazonaws.com.cn` for China). */
  hostSuffix?: string;
  /** Bearer token issued by the IAM Identity Center OIDC CreateToken call. */
  accessToken?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error body returned by the documented 4xx responses. */
export interface SsoErrorBody {
  message?: string;
  Message?: string;
  __type?: string;
}

/** Error thrown for every non-2xx response. */
export class SsoApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SsoApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_HOST_SUFFIX = "amazonaws.com";
export const BEARER_HEADER = "x-amz-sso_bearer_token";

/** Builds the regional portal endpoint for a region. */
export function defaultBaseUrl(
  region: string = DEFAULT_REGION,
  hostSuffix: string = DEFAULT_HOST_SUFFIX
): string {
  return `https://portal.sso.${region}.${hostSuffix}`;
}

export const DEFAULT_BASE_URL = defaultBaseUrl();

/** Every operation id defined by the SSO portal API. */
export const OPERATION_IDS = [
  "GetRoleCredentials",
  "ListAccountRoles",
  "ListAccounts",
  "Logout",
] as const;

/** Union of the operation ids exposed by this SDK. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** HTTP method of every operation, exactly as the OpenAPI document declares. */
export const METHODS: Record<OperationId, "GET" | "POST"> = {
  GetRoleCredentials: "GET",
  ListAccountRoles: "GET",
  ListAccounts: "GET",
  Logout: "POST",
};

const PATHS: Record<OperationId, string> = {
  GetRoleCredentials: "/federation/credentials#role_name&account_id&x-amz-sso_bearer_token",
  ListAccountRoles: "/assignment/roles#x-amz-sso_bearer_token&account_id",
  ListAccounts: "/assignment/accounts#x-amz-sso_bearer_token",
  Logout: "/logout#x-amz-sso_bearer_token",
};

/** Fragment entries that the OpenAPI document declares as header parameters. */
export const TEMPLATE_HEADER_PARAMS: ReadonlySet<string> = new Set([BEARER_HEADER]);

/** Returns the documented OpenAPI path template of an operation. */
export function endpointPath(operationId: OperationId): string {
  return PATHS[operationId];
}

/** Every (method, path) pair exposed by this SDK, 100% of the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: METHODS[operationId],
  path: PATHS[operationId],
  operationId,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Scalar query value types accepted by {@link appendQuery}. */
export type QueryValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | ReadonlyArray<string | number>;

/** Query parameter bag. */
export type QueryParams = Record<string, QueryValue>;

/** Result of splitting an OpenAPI path template on its `#` fragment marker. */
export interface TemplateParts {
  /** The concrete HTTP path portion of the template. */
  readonly path: string;
  /** Query parameter names encoded in the fragment (`#a&b`). */
  readonly queryKeys: string[];
  /** Header name/value pairs encoded in the fragment (`#Header=value`). */
  readonly headers: Record<string, string>;
}

/**
 * Splits a path template such as `/logout#x-amz-sso_bearer_token` into its
 * HTTP path, header pairs and query keys.
 *
 * The fragment is documentation in the OpenAPI document; on the wire those
 * parameters travel either as headers (entries listed in `headerParams`, or
 * `key=value` pairs) or as query parameters (bare `key`).
 */
export function splitTemplate(
  template: string,
  headerParams: ReadonlySet<string> = TEMPLATE_HEADER_PARAMS
): TemplateParts {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template, queryKeys: [], headers: {} };
  }
  const headers: Record<string, string> = {};
  const queryKeys: string[] = [];
  for (const part of template.slice(hashAt + 1).split("&")) {
    const eq = part.indexOf("=");
    if (eq > 0) {
      headers[part.slice(0, eq)] = part.slice(eq + 1);
    } else if (headerParams.has(part)) {
      headers[part] = "";
    } else if (part.length > 0) {
      queryKeys.push(part);
    }
  }
  return { path: template.slice(0, hashAt), queryKeys, headers };
}

/** True when a query value would be dropped on the wire. */
export function isMissingQueryValue(value: QueryValue): boolean {
  if (value === undefined || value === null) {
    return true;
  }
  if (typeof value === "string") {
    return value.length === 0;
  }
  if (Array.isArray(value)) {
    return value.length === 0;
  }
  return false;
}

/**
 * Percent-encodes one path parameter, rejecting traversal and
 * control-character payloads.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n\t\\]/.test(raw) || /(^|[/\\])\.\.?([/\\]|$)/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Substitutes `{name}` placeholders in a path template with encoded values.
 *
 * @throws Error when a placeholder has no value or a value is unsafe.
 */
export function fillPath(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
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

/**
 * Appends query parameters to `path`, preserving any existing query and
 * fragment. Missing values (see {@link isMissingQueryValue}) are dropped;
 * array values are appended once per element.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (isMissingQueryValue(value) || value === null || value === undefined) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}

/** Temporary AWS credential identifier. */
export type AccessKeyType = string;
/** Temporary AWS secret access key. */
export type SecretAccessKeyType = string;
/** Temporary AWS session token. */
export type SessionTokenType = string;
/** Epoch milliseconds at which credentials expire. */
export type ExpirationTimestampType = number;
/** Friendly role name assigned to the user. */
export type RoleNameType = string;
/** AWS account identifier. */
export type AccountIdType = string;
/** Display name of the AWS account. */
export type AccountNameType = string;
/** Email address of the AWS account. */
export type EmailAddressType = string;
/** Opaque page token. */
export type NextTokenType = string;
/** Page size, 1-100. */
export type MaxResultType = number;

/** STS short-term credentials for one role. */
export interface RoleCredentials {
  accessKeyId?: AccessKeyType;
  secretAccessKey?: SecretAccessKeyType;
  sessionToken?: SessionTokenType;
  expiration?: ExpirationTimestampType;
}

/** Information about one role assigned to the user. */
export interface RoleInfo {
  roleName?: RoleNameType;
  accountId?: AccountIdType;
}

/** Information about one AWS account assigned to the user. */
export interface AccountInfo {
  accountId?: AccountIdType;
  accountName?: AccountNameType;
  emailAddress?: EmailAddressType;
}

export type RoleListType = RoleInfo[];
export type AccountListType = AccountInfo[];

export interface GetRoleCredentialsRequest {
  /** Friendly name of the role assigned to the user. */
  roleName: RoleNameType;
  /** Identifier of the AWS account assigned to the user. */
  accountId: AccountIdType;
}

export interface GetRoleCredentialsResponse {
  roleCredentials?: RoleCredentials;
}

export interface ListAccountRolesRequest {
  /** AWS account identifier whose roles are listed. */
  accountId: AccountIdType;
  /** Page token from the previous response. */
  next_token?: NextTokenType;
  /** Number of items per page, 1-100. */
  max_result?: MaxResultType;
  /** Pagination limit (alias of max_result). */
  maxResults?: NextTokenType;
  /** Pagination token (alias of next_token). */
  nextToken?: NextTokenType;
}

export interface ListAccountRolesResponse {
  nextToken?: NextTokenType;
  roleList?: RoleListType;
}

export interface ListAccountsRequest {
  /** Page token from the previous response. */
  next_token?: NextTokenType;
  /** Number of items per page, 1-100. */
  max_result?: MaxResultType;
  /** Pagination limit (alias of max_result). */
  maxResults?: NextTokenType;
  /** Pagination token (alias of next_token). */
  nextToken?: NextTokenType;
}

export interface ListAccountsResponse {
  nextToken?: NextTokenType;
  accountList?: AccountListType;
}

/** Body-less response of the Logout operation. */
export type LogoutResponse = Record<string, never>;

interface CallOptions {
  query?: QueryParams;
  headers?: Record<string, string>;
  signal?: AbortSignal;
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS SSO (IAM Identity Center portal) API.
 *
 * Origin locking, timeouts, abort signals and retry with exponential backoff
 * live in one transport method so each endpoint stays a thin typed wrapper.
 */
export class SsoClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private accessToken: string | undefined;

  constructor(config: SsoClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? defaultBaseUrl(region, config.hostSuffix ?? DEFAULT_HOST_SUFFIX)
    ).replace(/\/+$/, "");
    this.accessToken = config.accessToken;
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Sets the bearer token sent as `x-amz-sso_bearer_token`. */
  setAccessToken(token: string | undefined): void {
    this.accessToken = token;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(operationId: OperationId, options: CallOptions = {}): Promise<T> {
    const parts = splitTemplate(PATHS[operationId]);
    const query: QueryParams = { ...options.query };
    for (const key of parts.queryKeys) {
      if (isMissingQueryValue(query[key])) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, {}), query);
    const method = METHODS[operationId];
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [name, value] of Object.entries(parts.headers)) {
          const resolved = name === BEARER_HEADER ? this.accessToken : value;
          if (resolved !== undefined && resolved !== "") {
            headers.set(name, resolved);
          }
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if ((response.status === 429 || response.status >= 500) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SsoApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof SsoApiError) {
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

  /** Returns the STS short-term credentials for a role assigned to the user. */
  getRoleCredentials(
    input: GetRoleCredentialsRequest,
    options?: RequestOptions
  ): Promise<GetRoleCredentialsResponse> {
    return this.request("GetRoleCredentials", {
      query: { role_name: input.roleName, account_id: input.accountId },
      ...options,
    });
  }

  /** Lists all roles assigned to the user for a given AWS account. */
  listAccountRoles(
    input: ListAccountRolesRequest,
    options?: RequestOptions
  ): Promise<ListAccountRolesResponse> {
    return this.request("ListAccountRoles", {
      query: {
        account_id: input.accountId,
        next_token: input.next_token,
        max_result: input.max_result,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      },
      ...options,
    });
  }

  /** Lists all AWS accounts assigned to the user. */
  listAccounts(
    input: ListAccountsRequest = {},
    options?: RequestOptions
  ): Promise<ListAccountsResponse> {
    return this.request("ListAccounts", {
      query: {
        next_token: input.next_token,
        max_result: input.max_result,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      },
      ...options,
    });
  }

  /** Invalidates the user's portal sign-in session. */
  logout(options?: RequestOptions): Promise<LogoutResponse> {
    return this.request("Logout", { ...options });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SsoClientConfig = {}): SsoClient {
  return new SsoClient(config);
}
