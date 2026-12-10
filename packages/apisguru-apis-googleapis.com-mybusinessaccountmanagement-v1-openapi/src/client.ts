/**
 * Zero-dependency TypeScript SDK for the My Business Account Management API
 * (`apisguru-apis-googleapis.com-mybusinessaccountmanagement-v1-openapi`).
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
  { method: "GET", path: "/v1/accounts", operationId: "mybusinessaccountmanagement.accounts.list" },
  { method: "POST", path: "/v1/accounts", operationId: "mybusinessaccountmanagement.accounts.create" },
  { method: "DELETE", path: "/v1/{name}", operationId: "mybusinessaccountmanagement.locations.admins.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "mybusinessaccountmanagement.accounts.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "mybusinessaccountmanagement.locations.admins.patch" },
  { method: "POST", path: "/v1/{name}:accept", operationId: "mybusinessaccountmanagement.accounts.invitations.accept" },
  { method: "POST", path: "/v1/{name}:decline", operationId: "mybusinessaccountmanagement.accounts.invitations.decline" },
  { method: "POST", path: "/v1/{name}:transfer", operationId: "mybusinessaccountmanagement.locations.transfer" },
  { method: "GET", path: "/v1/{parent}/admins", operationId: "mybusinessaccountmanagement.locations.admins.list" },
  { method: "POST", path: "/v1/{parent}/admins", operationId: "mybusinessaccountmanagement.locations.admins.create" },
  { method: "GET", path: "/v1/{parent}/invitations", operationId: "mybusinessaccountmanagement.accounts.invitations.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An account is a container for your location. */
export interface Account {
  accountName?: string;
  accountNumber?: string;
  name?: string;
  organizationInfo?: OrganizationInfo;
  permissionLevel?: string;
  primaryOwner?: string;
  role?: string;
  type?: string;
  verificationState?: string;
  vettedState?: string;
}

/** Additional information stored for an organization. */
export interface OrganizationInfo {
  address?: PostalAddress;
  phoneNumber?: string;
  registeredDomain?: string;
}

/** Represents a postal address. */
export interface PostalAddress {
  addressLines?: string[];
  administrativeArea?: string;
  languageCode?: string;
  locality?: string;
  organization?: string;
  postalCode?: string;
  recipients?: string[];
  regionCode?: string;
  revision?: number;
  sortingCode?: string;
  sublocality?: string;
}

/** An administrator of an Account or a location. */
export interface Admin {
  account?: string;
  admin?: string;
  name?: string;
  pendingInvitation?: boolean;
  role?: string;
}

/** Represents a target location for a pending invitation. */
export interface TargetLocation {
  address?: string;
  locationName?: string;
}

/** Represents a pending invitation. */
export interface Invitation {
  name?: string;
  role?: string;
  targetAccount?: Account;
  targetLocation?: TargetLocation;
  targetType?: string;
}

/** Response message for Accounts.ListAccounts. */
export interface ListAccountsResponse {
  accounts?: Account[];
  nextPageToken?: string;
}

/** Response message for AccessControl.ListLocationAdmins. */
export interface ListLocationAdminsResponse {
  admins?: Admin[];
}

/** Response message for AccessControl.ListInvitations. */
export interface ListInvitationsResponse {
  invitations?: Invitation[];
}

/** A generic empty message. */
export type Empty = Record<string, unknown>;

/** Request message for AccessControl.TransferLocation. */
export interface TransferLocationRequest {
  destinationAccount?: string;
}

/** Parameters accepted by {@link OrchidClient.listAccounts}. */
export interface ListAccountsParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
  parentAccount?: string;
}

/** Parameters accepted by {@link OrchidClient.listInvitations}. */
export interface ListInvitationsParams {
  filter?: string;
}

/** Parameters accepted by {@link OrchidClient.patchAdmin}. */
export interface PatchAdminParams {
  updateMask?: string;
  validateOnly?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional access token sent as a bearer `Authorization` header. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://mybusinessaccountmanagement.googleapis.com";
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

/** Encode one resource name (`a/b/c`) as path segments, rejecting traversal. */
export function encodeResourceName(name: string): string {
  const segments = name.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new Error("Resource name must not be empty");
  }
  return segments
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal is not allowed in resource names");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Typed client for the My Business Account Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const accounts = await client.listAccounts({ pageSize: 10 });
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    const url = new URL(`${baseUrl.origin}${baseUrl.pathname.replace(/\/$/, "")}${relative}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/accounts` — lists all accounts for the authenticated user. */
  async listAccounts(params: ListAccountsParams = {}, options: RequestOptions = {}): Promise<ListAccountsResponse> {
    return this.request<ListAccountsResponse>(
      "GET",
      "/v1/accounts",
      {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        parentAccount: params.parentAccount,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/accounts` — creates an account under the given parent. */
  async createAccount(body: Account, options: RequestOptions = {}): Promise<Account> {
    return this.request<Account>("POST", "/v1/accounts", {}, body, options);
  }

  /** `GET /v1/{name}` — fetches the specified account. */
  async getAccount(name: string, options: RequestOptions = {}): Promise<Account> {
    return this.request<Account>("GET", `/v1/${encodeResourceName(name)}`, {}, undefined, options);
  }

  /** `DELETE /v1/{name}` — removes the specified admin from the location. */
  async deleteAdmin(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", `/v1/${encodeResourceName(name)}`, {}, undefined, options);
  }

  /** `PATCH /v1/{name}` — updates the AdminRole of the specified admin. */
  async patchAdmin(
    name: string,
    body: Admin,
    params: PatchAdminParams = {},
    options: RequestOptions = {}
  ): Promise<Admin> {
    return this.request<Admin>(
      "PATCH",
      `/v1/${encodeResourceName(name)}`,
      { updateMask: params.updateMask, validateOnly: params.validateOnly },
      body,
      options
    );
  }

  /** `POST /v1/{name}:accept` — accepts the specified invitation. */
  async acceptInvitation(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("POST", `/v1/${encodeResourceName(name)}:accept`, {}, {}, options);
  }

  /** `POST /v1/{name}:decline` — declines the specified invitation. */
  async declineInvitation(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("POST", `/v1/${encodeResourceName(name)}:decline`, {}, {}, options);
  }

  /** `POST /v1/{name}:transfer` — moves a location between accounts. */
  async transferLocation(
    name: string,
    body: TransferLocationRequest,
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("POST", `/v1/${encodeResourceName(name)}:transfer`, {}, body, options);
  }

  /** `GET /v1/{parent}/admins` — lists all admins for the specified location. */
  async listLocationAdmins(parent: string, options: RequestOptions = {}): Promise<ListLocationAdminsResponse> {
    return this.request<ListLocationAdminsResponse>(
      "GET",
      `/v1/${encodeResourceName(parent)}/admins`,
      {},
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/admins` — invites a user as an admin of the location. */
  async createLocationAdmin(parent: string, body: Admin, options: RequestOptions = {}): Promise<Admin> {
    return this.request<Admin>("POST", `/v1/${encodeResourceName(parent)}/admins`, {}, body, options);
  }

  /** `GET /v1/{parent}/invitations` — lists pending invitations for the account. */
  async listInvitations(
    parent: string,
    params: ListInvitationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListInvitationsResponse> {
    return this.request<ListInvitationsResponse>(
      "GET",
      `/v1/${encodeResourceName(parent)}/invitations`,
      { filter: params.filter },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { key: this.apiKey, ...query });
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
