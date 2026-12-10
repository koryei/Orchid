/**
 * Zero-dependency TypeScript SDK for the Azure API Management Group API
 * (Microsoft.ApiManagement 2020-06-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Base path of the Group collection resource. */
export const GROUPS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups";

/** Base path of a single Group resource. */
export const GROUP_PATH = `${GROUPS_PATH}/{groupId}`;

/** Base path of the Group member (user) collection. */
export const GROUP_USERS_PATH = `${GROUP_PATH}/users`;

/** Base path of a single Group member (user) resource. */
export const GROUP_USER_PATH = `${GROUP_USERS_PATH}/{userId}`;

/** Properties of a group contract. */
export interface GroupContractProperties {
  displayName: string;
  description?: string;
  builtIn?: boolean;
  type?: "system" | "custom" | "external";
  externalId?: string;
}

/** A group entity returned by the service. */
export interface GroupContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: GroupContractProperties;
}

/** Paged collection of groups. */
export interface GroupCollection {
  value: GroupContract[];
  count?: number;
  nextLink?: string;
}

/** Body of a group create-or-update request. */
export interface GroupCreateParameters {
  properties: {
    displayName: string;
    description?: string;
    type?: "system" | "custom" | "external";
    externalId?: string;
  };
}

/** Body of a group update request. */
export interface GroupUpdateParameters {
  properties?: {
    displayName?: string;
    description?: string;
    type?: "system" | "custom" | "external";
    externalId?: string;
  };
}

/** Properties of a user contract. */
export interface UserContractProperties {
  firstName?: string;
  lastName?: string;
  email?: string;
  registrationDate?: string;
  groups?: GroupContract[];
  state?: "active" | "blocked" | "pending" | "deleted";
  note?: string;
  identities?: Array<{ provider: string; id: string }>;
}

/** A user entity returned by the service. */
export interface UserContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: UserContractProperties;
}

/** Paged collection of users. */
export interface UserCollection {
  value: UserContract[];
  count?: number;
  nextLink?: string;
}

/** Azure management error payload. */
export interface ErrorResponse {
  error?: {
    code?: string;
    message?: string;
    details?: Array<{ code?: string; message?: string; target?: string }>;
  };
}

/** Entity tag returned by HEAD requests. */
export interface EntityTagResult {
  etag?: string;
}

/** Addresses the API Management service instance. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Addresses a single group. */
export interface GroupScope extends ServiceScope {
  groupId: string;
}

/** Addresses a single group member. */
export interface GroupUserScope extends GroupScope {
  userId: string;
}

/** OData paging and filtering options for list operations. */
export interface ListOptions {
  filter?: string;
  top?: number;
  skip?: number;
}

export const DEFAULT_BASE_URL = "https://management.azure.com";

export const DEFAULT_API_VERSION = "2020-06-01-preview";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "GET", path: GROUPS_PATH, operationId: "Group_ListByService" },
  { method: "HEAD", path: GROUP_PATH, operationId: "Group_GetEntityTag" },
  { method: "GET", path: GROUP_PATH, operationId: "Group_Get" },
  { method: "PUT", path: GROUP_PATH, operationId: "Group_CreateOrUpdate" },
  { method: "PATCH", path: GROUP_PATH, operationId: "Group_Update" },
  { method: "DELETE", path: GROUP_PATH, operationId: "Group_Delete" },
  { method: "GET", path: GROUP_USERS_PATH, operationId: "GroupUser_List" },
  { method: "HEAD", path: GROUP_USER_PATH, operationId: "GroupUser_CheckEntityExists" },
  { method: "PUT", path: GROUP_USER_PATH, operationId: "GroupUser_Create" },
  { method: "DELETE", path: GROUP_USER_PATH, operationId: "GroupUser_Delete" },
] as const;

export interface SDKConfig {
  /** Management endpoint, defaults to the public Azure Resource Manager. */
  baseUrl?: string;
  /** API version query parameter. */
  apiVersion?: string;
  /** Azure Active Directory bearer token. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
  /** Retries for retryable status codes (429/502/503/504). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. */
  baseDelayMs?: number;
  /** Injectable fetch implementation (defaults to globalThis.fetch). */
  fetch?: typeof globalThis.fetch;
}

/** Error raised for transport failures and non-success service responses. */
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

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new ApiError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new ApiError(`Missing path parameter: ${name}`, 0, undefined);
    }
    return encodeURIComponent(value);
  });
}

function joinUrl(baseUrl: string, path: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new ApiError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${path}`);
  if (url.origin !== base.origin) {
    throw new ApiError("URL origin mismatch", 0, undefined);
  }
  return url;
}

function parseBody(text: string, status: number, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

interface RequestOptions {
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  headers?: Record<string, string | undefined>;
  /** Status codes treated as a success instead of an error. */
  acceptStatuses?: readonly number[];
}

interface RawResponse {
  status: number;
  headers: Headers;
  body: unknown;
}

export class ApiManagementClient {
  private readonly cfg: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
  }

  private async request(method: string, path: string, options: RequestOptions = {}): Promise<RawResponse> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch;
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 30_000;
    const url = joinUrl(this.cfg.baseUrl ?? DEFAULT_BASE_URL, path);
    url.searchParams.set("api-version", this.cfg.apiVersion ?? DEFAULT_API_VERSION);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    const target = url.toString();

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const [key, value] of Object.entries(this.cfg.headers ?? {})) {
        headers.set(key, headerValue(value, key));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        if (value !== undefined) headers.set(key, headerValue(value, key));
      }
      if (this.cfg.accessToken) {
        headers.set("Authorization", headerValue(`Bearer ${this.cfg.accessToken}`, "Authorization"));
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(target, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const accepted = options.acceptStatuses ?? [];
        const success = response.ok || accepted.includes(response.status);
        const parsed = parseBody(text, response.status, success);
        if (success) {
          return { status: response.status, headers: response.headers, body: parsed };
        }
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const backoff = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
          await delay(backoff);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        const terminal = error instanceof ApiError && error.status !== 0 && error.status < 500 && error.status !== 429;
        if (terminal) throw error;
        if (attempt < maxRetries) {
          await delay(baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private scopePath(template: string, scope: ServiceScope): string {
    return expandPath(template, {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
    });
  }

  private groupPath(scope: GroupScope): string {
    return expandPath(GROUP_PATH, {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
      groupId: scope.groupId,
    });
  }

  private groupUsersPath(scope: GroupScope): string {
    return expandPath(GROUP_USERS_PATH, {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
      groupId: scope.groupId,
    });
  }

  private groupUserPath(scope: GroupUserScope): string {
    return expandPath(GROUP_USER_PATH, {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
      groupId: scope.groupId,
      userId: scope.userId,
    });
  }

  /** Lists a collection of groups defined within a service instance. */
  async listGroups(scope: ServiceScope, options: ListOptions = {}): Promise<GroupCollection> {
    const res = await this.request("GET", this.scopePath(GROUPS_PATH, scope), {
      query: { $filter: options.filter, $top: options.top, $skip: options.skip },
    });
    return res.body as GroupCollection;
  }

  /** Gets the entity state (Etag) version of the group. */
  async getGroupEntityTag(scope: GroupScope): Promise<EntityTagResult> {
    const res = await this.request("HEAD", this.groupPath(scope));
    return { etag: res.headers.get("ETag") ?? undefined };
  }

  /** Gets the details of the group specified by its identifier. */
  async getGroup(scope: GroupScope): Promise<GroupContract> {
    const res = await this.request("GET", this.groupPath(scope));
    return res.body as GroupContract;
  }

  /** Creates or updates a group. */
  async createOrUpdateGroup(
    scope: GroupScope,
    body: GroupCreateParameters,
    ifMatch?: string
  ): Promise<GroupContract> {
    const res = await this.request("PUT", this.groupPath(scope), {
      body,
      headers: { "If-Match": ifMatch },
    });
    return res.body as GroupContract;
  }

  /** Updates the details of the group specified by its identifier. */
  async updateGroup(scope: GroupScope, body: GroupUpdateParameters, ifMatch: string): Promise<GroupContract> {
    const res = await this.request("PATCH", this.groupPath(scope), {
      body,
      headers: { "If-Match": ifMatch },
    });
    return res.body as GroupContract;
  }

  /** Deletes specific group of the API Management service instance. */
  async deleteGroup(scope: GroupScope, ifMatch: string): Promise<void> {
    await this.request("DELETE", this.groupPath(scope), {
      headers: { "If-Match": ifMatch },
      acceptStatuses: [200, 204],
    });
  }

  /** Lists a collection of user entities associated with the group. */
  async listGroupUsers(scope: GroupScope, options: ListOptions = {}): Promise<UserCollection> {
    const res = await this.request("GET", this.groupUsersPath(scope), {
      query: { $filter: options.filter, $top: options.top, $skip: options.skip },
    });
    return res.body as UserCollection;
  }

  /** Checks that the user entity is associated with the group entity. */
  async checkGroupUserEntityExists(scope: GroupUserScope): Promise<boolean> {
    const res = await this.request("HEAD", this.groupUserPath(scope), { acceptStatuses: [204, 404] });
    return res.status === 204;
  }

  /** Adds an existing user to an existing group. */
  async addUserToGroup(scope: GroupUserScope): Promise<UserContract> {
    const res = await this.request("PUT", this.groupUserPath(scope));
    return res.body as UserContract;
  }

  /** Removes an existing user from an existing group. */
  async removeUserFromGroup(scope: GroupUserScope): Promise<void> {
    await this.request("DELETE", this.groupUserPath(scope), { acceptStatuses: [200, 204] });
  }
}

export function createClient(config: SDKConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}
