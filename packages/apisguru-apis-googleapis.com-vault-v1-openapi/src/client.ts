/**
 * Zero-dependency TypeScript SDK for the Google Vault API
 * (`apisguru-apis-googleapis.com-vault-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { fillPath } from "./path";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/matters", operationId: "vault.matters.list" },
  { method: "POST", path: "/v1/matters", operationId: "vault.matters.create" },
  { method: "DELETE", path: "/v1/matters/{matterId}", operationId: "vault.matters.delete" },
  { method: "GET", path: "/v1/matters/{matterId}", operationId: "vault.matters.get" },
  { method: "PUT", path: "/v1/matters/{matterId}", operationId: "vault.matters.update" },
  { method: "GET", path: "/v1/matters/{matterId}/exports", operationId: "vault.matters.exports.list" },
  { method: "POST", path: "/v1/matters/{matterId}/exports", operationId: "vault.matters.exports.create" },
  { method: "DELETE", path: "/v1/matters/{matterId}/exports/{exportId}", operationId: "vault.matters.exports.delete" },
  { method: "GET", path: "/v1/matters/{matterId}/exports/{exportId}", operationId: "vault.matters.exports.get" },
  { method: "GET", path: "/v1/matters/{matterId}/holds", operationId: "vault.matters.holds.list" },
  { method: "POST", path: "/v1/matters/{matterId}/holds", operationId: "vault.matters.holds.create" },
  { method: "DELETE", path: "/v1/matters/{matterId}/holds/{holdId}", operationId: "vault.matters.holds.delete" },
  { method: "GET", path: "/v1/matters/{matterId}/holds/{holdId}", operationId: "vault.matters.holds.get" },
  { method: "PUT", path: "/v1/matters/{matterId}/holds/{holdId}", operationId: "vault.matters.holds.update" },
  { method: "GET", path: "/v1/matters/{matterId}/holds/{holdId}/accounts", operationId: "vault.matters.holds.accounts.list" },
  { method: "POST", path: "/v1/matters/{matterId}/holds/{holdId}/accounts", operationId: "vault.matters.holds.accounts.create" },
  { method: "DELETE", path: "/v1/matters/{matterId}/holds/{holdId}/accounts/{accountId}", operationId: "vault.matters.holds.accounts.delete" },
  { method: "POST", path: "/v1/matters/{matterId}/holds/{holdId}:addHeldAccounts", operationId: "vault.matters.holds.addHeldAccounts" },
  { method: "POST", path: "/v1/matters/{matterId}/holds/{holdId}:removeHeldAccounts", operationId: "vault.matters.holds.removeHeldAccounts" },
  { method: "GET", path: "/v1/matters/{matterId}/savedQueries", operationId: "vault.matters.savedQueries.list" },
  { method: "POST", path: "/v1/matters/{matterId}/savedQueries", operationId: "vault.matters.savedQueries.create" },
  { method: "DELETE", path: "/v1/matters/{matterId}/savedQueries/{savedQueryId}", operationId: "vault.matters.savedQueries.delete" },
  { method: "GET", path: "/v1/matters/{matterId}/savedQueries/{savedQueryId}", operationId: "vault.matters.savedQueries.get" },
  { method: "POST", path: "/v1/matters/{matterId}:addPermissions", operationId: "vault.matters.addPermissions" },
  { method: "POST", path: "/v1/matters/{matterId}:close", operationId: "vault.matters.close" },
  { method: "POST", path: "/v1/matters/{matterId}:count", operationId: "vault.matters.count" },
  { method: "POST", path: "/v1/matters/{matterId}:removePermissions", operationId: "vault.matters.removePermissions" },
  { method: "POST", path: "/v1/matters/{matterId}:reopen", operationId: "vault.matters.reopen" },
  { method: "POST", path: "/v1/matters/{matterId}:undelete", operationId: "vault.matters.undelete" },
  { method: "DELETE", path: "/v1/{name}", operationId: "vault.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "vault.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "vault.operations.cancel" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or header-driven parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object used for polymorphic request and response fields. */
export type JsonObject = Record<string, unknown>;

/** A generic empty response. */
export type Empty = Record<string, never>;

/** A `google.rpc.Status` payload. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** A matter collaborator or owner. */
export interface MatterPermission {
  accountId?: string;
  role?: "ROLE_UNSPECIFIED" | "COLLABORATOR" | "OWNER";
}

/** A Vault matter. */
export interface Matter {
  matterId?: string;
  name?: string;
  description?: string;
  state?: "STATE_UNSPECIFIED" | "OPEN" | "CLOSED" | "DELETED";
  matterPermissions?: MatterPermission[];
}

/** Accounts targeted by a search. */
export interface AccountInfo {
  emails?: string[];
}

/** Organizational unit targeted by a search. */
export interface OrgUnitInfo {
  orgUnitId?: string;
}

/** The query definition used for search, count and export. */
export interface Query {
  corpus?: string;
  dataScope?: string;
  method?: string;
  searchMethod?: string;
  terms?: string;
  startTime?: string;
  endTime?: string;
  timeZone?: string;
  accountInfo?: AccountInfo;
  orgUnitInfo?: OrgUnitInfo;
  driveOptions?: JsonObject;
  mailOptions?: JsonObject;
  calendarOptions?: JsonObject;
  hangoutsChatInfo?: JsonObject;
  hangoutsChatOptions?: JsonObject;
  sharedDriveInfo?: JsonObject;
  sitesUrlInfo?: JsonObject;
  teamDriveInfo?: JsonObject;
  voiceOptions?: JsonObject;
}

/** Export progress counters. */
export interface ExportStats {
  exportedArtifactCount?: string;
  sizeInBytes?: string;
  totalArtifactCount?: string;
}

/** A user's display name and email address. */
export interface UserInfo {
  displayName?: string;
  email?: string;
}

/** An export of data from a matter. */
export interface Export {
  id?: string;
  matterId?: string;
  name?: string;
  parentExportId?: string;
  createTime?: string;
  status?: "EXPORT_STATUS_UNSPECIFIED" | "COMPLETED" | "FAILED" | "IN_PROGRESS";
  query?: Query;
  exportOptions?: JsonObject;
  cloudStorageSink?: JsonObject;
  requester?: UserInfo;
  stats?: ExportStats;
}

/** An organizational unit covered by a hold. */
export interface HeldOrgUnit {
  orgUnitId?: string;
  holdTime?: string;
}

/** An account covered by a hold. */
export interface HeldAccount {
  accountId?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  holdTime?: string;
}

/** A hold on a Google Workspace service. */
export interface Hold {
  holdId?: string;
  name?: string;
  corpus?: string;
  updateTime?: string;
  accounts?: HeldAccount[];
  orgUnit?: HeldOrgUnit;
  query?: JsonObject;
}

/** A reusable saved query. */
export interface SavedQuery {
  savedQueryId?: string;
  matterId?: string;
  displayName?: string;
  createTime?: string;
  query?: Query;
}

/** A long-running operation. */
export interface Operation {
  name?: string;
  done?: boolean;
  metadata?: JsonObject;
  response?: JsonObject;
  error?: Status;
}

/** Response of `matters.list`. */
export interface ListMattersResponse {
  matters?: Matter[];
  nextPageToken?: string;
}

/** Response of `matters.exports.list`. */
export interface ListExportsResponse {
  exports?: Export[];
  nextPageToken?: string;
}

/** Response of `matters.holds.list`. */
export interface ListHoldsResponse {
  holds?: Hold[];
  nextPageToken?: string;
}

/** Response of `matters.savedQueries.list`. */
export interface ListSavedQueriesResponse {
  savedQueries?: SavedQuery[];
  nextPageToken?: string;
}

/** Response of `matters.holds.accounts.list`. */
export interface ListHeldAccountsResponse {
  accounts?: HeldAccount[];
}

/** Response of `operations.list`. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** Response of `matters.close`. */
export interface CloseMatterResponse {
  matter?: Matter;
}

/** Response of `matters.reopen`. */
export interface ReopenMatterResponse {
  matter?: Matter;
}

/** Response of `matters.count`. */
export interface CountArtifactsResponse {
  totalCount?: string;
  mailCountResult?: JsonObject;
  groupsCountResult?: JsonObject;
}

/**
 * Query parameters accepted by every Google API operation
 * (`$.xgafv`, `access_token`, `alt`, `callback`, `fields`, `key`,
 * `oauth_token`, `prettyPrint`, `quotaUser`, `uploadType`, `upload_protocol`),
 * plus the operation-specific parameters documented on each method.
 */
export interface CommonParams {
  alt?: "json" | "media" | "proto";
  fields?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  callback?: string;
  uploadType?: string;
  [key: string]: QueryValue;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 access token sent as a Bearer authorization header. */
  accessToken?: string;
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

/** Internal per-call options including path, query and body. */
interface CallOptions extends RequestOptions {
  path?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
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

const DEFAULT_BASE_URL = "https://vault.googleapis.com";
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
 * Typed client for the Google Vault API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.VAULT_TOKEN });
 * const page = await client.listMatters({ pageSize: 10, view: "BASIC" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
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
    const url = new URL(`${base}${relative}`);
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
    if (this.apiKey !== undefined) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** `GET /v1/matters` — lists matters the requestor has access to. */
  async listMatters(params: CommonParams = {}, options: RequestOptions = {}): Promise<ListMattersResponse> {
    return this.send("GET", "/v1/matters", { ...options, query: params });
  }

  /** `POST /v1/matters` — creates a matter. */
  async createMatter(matter: Matter, params: CommonParams = {}, options: RequestOptions = {}): Promise<Matter> {
    return this.send("POST", "/v1/matters", { ...options, query: params, body: matter });
  }

  /** `DELETE /v1/matters/{matterId}` — deletes a matter. */
  async deleteMatter(matterId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Matter> {
    return this.send("DELETE", "/v1/matters/{matterId}", { ...options, path: { matterId }, query: params });
  }

  /** `GET /v1/matters/{matterId}` — gets a matter. */
  async getMatter(matterId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Matter> {
    return this.send("GET", "/v1/matters/{matterId}", { ...options, path: { matterId }, query: params });
  }

  /** `PUT /v1/matters/{matterId}` — updates a matter's name and description. */
  async updateMatter(matterId: string, matter: Matter, params: CommonParams = {}, options: RequestOptions = {}): Promise<Matter> {
    return this.send("PUT", "/v1/matters/{matterId}", { ...options, path: { matterId }, query: params, body: matter });
  }

  /** `GET /v1/matters/{matterId}/exports` — lists exports of a matter. */
  async listExports(matterId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<ListExportsResponse> {
    return this.send("GET", "/v1/matters/{matterId}/exports", { ...options, path: { matterId }, query: params });
  }

  /** `POST /v1/matters/{matterId}/exports` — creates an export. */
  async createExport(matterId: string, body: Export, params: CommonParams = {}, options: RequestOptions = {}): Promise<Export> {
    return this.send("POST", "/v1/matters/{matterId}/exports", { ...options, path: { matterId }, query: params, body });
  }

  /** `DELETE /v1/matters/{matterId}/exports/{exportId}` — deletes an export. */
  async deleteExport(matterId: string, exportId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.send("DELETE", "/v1/matters/{matterId}/exports/{exportId}", { ...options, path: { matterId, exportId }, query: params });
  }

  /** `GET /v1/matters/{matterId}/exports/{exportId}` — gets an export. */
  async getExport(matterId: string, exportId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Export> {
    return this.send("GET", "/v1/matters/{matterId}/exports/{exportId}", { ...options, path: { matterId, exportId }, query: params });
  }

  /** `GET /v1/matters/{matterId}/holds` — lists the holds of a matter. */
  async listHolds(matterId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<ListHoldsResponse> {
    return this.send("GET", "/v1/matters/{matterId}/holds", { ...options, path: { matterId }, query: params });
  }

  /** `POST /v1/matters/{matterId}/holds` — creates a hold. */
  async createHold(matterId: string, hold: Hold, params: CommonParams = {}, options: RequestOptions = {}): Promise<Hold> {
    return this.send("POST", "/v1/matters/{matterId}/holds", { ...options, path: { matterId }, query: params, body: hold });
  }

  /** `DELETE /v1/matters/{matterId}/holds/{holdId}` — removes a hold. */
  async deleteHold(matterId: string, holdId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.send("DELETE", "/v1/matters/{matterId}/holds/{holdId}", { ...options, path: { matterId, holdId }, query: params });
  }

  /** `GET /v1/matters/{matterId}/holds/{holdId}` — gets a hold. */
  async getHold(matterId: string, holdId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Hold> {
    return this.send("GET", "/v1/matters/{matterId}/holds/{holdId}", { ...options, path: { matterId, holdId }, query: params });
  }

  /** `PUT /v1/matters/{matterId}/holds/{holdId}` — updates a hold. */
  async updateHold(matterId: string, holdId: string, hold: Hold, params: CommonParams = {}, options: RequestOptions = {}): Promise<Hold> {
    return this.send("PUT", "/v1/matters/{matterId}/holds/{holdId}", { ...options, path: { matterId, holdId }, query: params, body: hold });
  }

  /** `GET /v1/matters/{matterId}/holds/{holdId}/accounts` — lists held accounts. */
  async listHeldAccounts(matterId: string, holdId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<ListHeldAccountsResponse> {
    return this.send("GET", "/v1/matters/{matterId}/holds/{holdId}/accounts", { ...options, path: { matterId, holdId }, query: params });
  }

  /** `POST /v1/matters/{matterId}/holds/{holdId}/accounts` — adds an account to a hold. */
  async createHeldAccount(matterId: string, holdId: string, account: HeldAccount, params: CommonParams = {}, options: RequestOptions = {}): Promise<HeldAccount> {
    return this.send("POST", "/v1/matters/{matterId}/holds/{holdId}/accounts", { ...options, path: { matterId, holdId }, query: params, body: account });
  }

  /** `DELETE /v1/matters/{matterId}/holds/{holdId}/accounts/{accountId}` — removes an account from a hold. */
  async deleteHeldAccount(matterId: string, holdId: string, accountId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.send("DELETE", "/v1/matters/{matterId}/holds/{holdId}/accounts/{accountId}", { ...options, path: { matterId, holdId, accountId }, query: params });
  }

  /** `POST /v1/matters/{matterId}/holds/{holdId}:addHeldAccounts` — adds accounts to a hold. */
  async addHeldAccounts(matterId: string, holdId: string, body: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send("POST", "/v1/matters/{matterId}/holds/{holdId}:addHeldAccounts", { ...options, path: { matterId, holdId }, query: params, body });
  }

  /** `POST /v1/matters/{matterId}/holds/{holdId}:removeHeldAccounts` — removes accounts from a hold. */
  async removeHeldAccounts(matterId: string, holdId: string, body: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send("POST", "/v1/matters/{matterId}/holds/{holdId}:removeHeldAccounts", { ...options, path: { matterId, holdId }, query: params, body });
  }

  /** `GET /v1/matters/{matterId}/savedQueries` — lists the saved queries of a matter. */
  async listSavedQueries(matterId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<ListSavedQueriesResponse> {
    return this.send("GET", "/v1/matters/{matterId}/savedQueries", { ...options, path: { matterId }, query: params });
  }

  /** `POST /v1/matters/{matterId}/savedQueries` — creates a saved query. */
  async createSavedQuery(matterId: string, savedQuery: SavedQuery, params: CommonParams = {}, options: RequestOptions = {}): Promise<SavedQuery> {
    return this.send("POST", "/v1/matters/{matterId}/savedQueries", { ...options, path: { matterId }, query: params, body: savedQuery });
  }

  /** `DELETE /v1/matters/{matterId}/savedQueries/{savedQueryId}` — deletes a saved query. */
  async deleteSavedQuery(matterId: string, savedQueryId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.send("DELETE", "/v1/matters/{matterId}/savedQueries/{savedQueryId}", { ...options, path: { matterId, savedQueryId }, query: params });
  }

  /** `GET /v1/matters/{matterId}/savedQueries/{savedQueryId}` — gets a saved query. */
  async getSavedQuery(matterId: string, savedQueryId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<SavedQuery> {
    return this.send("GET", "/v1/matters/{matterId}/savedQueries/{savedQueryId}", { ...options, path: { matterId, savedQueryId }, query: params });
  }

  /** `POST /v1/matters/{matterId}:addPermissions` — adds a matter collaborator. */
  async addMatterPermissions(matterId: string, body: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<MatterPermission> {
    return this.send("POST", "/v1/matters/{matterId}:addPermissions", { ...options, path: { matterId }, query: params, body });
  }

  /** `POST /v1/matters/{matterId}:close` — closes a matter. */
  async closeMatter(matterId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<CloseMatterResponse> {
    return this.send("POST", "/v1/matters/{matterId}:close", { ...options, path: { matterId }, query: params, body: {} });
  }

  /** `POST /v1/matters/{matterId}:count` — counts the accounts processed by a query. */
  async countMatter(matterId: string, body: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.send("POST", "/v1/matters/{matterId}:count", { ...options, path: { matterId }, query: params, body });
  }

  /** `POST /v1/matters/{matterId}:removePermissions` — removes a matter collaborator. */
  async removeMatterPermissions(matterId: string, body: JsonObject, params: CommonParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.send("POST", "/v1/matters/{matterId}:removePermissions", { ...options, path: { matterId }, query: params, body });
  }

  /** `POST /v1/matters/{matterId}:reopen` — reopens a matter. */
  async reopenMatter(matterId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<ReopenMatterResponse> {
    return this.send("POST", "/v1/matters/{matterId}:reopen", { ...options, path: { matterId }, query: params, body: {} });
  }

  /** `POST /v1/matters/{matterId}:undelete` — undeletes a matter. */
  async undeleteMatter(matterId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Matter> {
    return this.send("POST", "/v1/matters/{matterId}:undelete", { ...options, path: { matterId }, query: params, body: {} });
  }

  /** `DELETE /v1/{name}` — deletes a long-running operation. */
  async deleteOperation(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.send("DELETE", "/v1/{name}", { ...options, path: { name }, query: params });
  }

  /** `GET /v1/{name}` — lists operations matching a filter. */
  async listOperations(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.send("GET", "/v1/{name}", { ...options, path: { name }, query: params });
  }

  /** `POST /v1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  async cancelOperation(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.send("POST", "/v1/{name}:cancel", { ...options, path: { name }, query: params, body: {} });
  }

  private async send<T>(method: string, template: string, options: CallOptions = {}): Promise<T> {
    const path = fillPath(template, options.path);
    const url = this.buildUrl(path, options.query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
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
