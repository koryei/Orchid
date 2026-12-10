/**
 * Zero-dependency TypeScript SDK for the Google Tag Manager API v1
 * (`apisguru-apis-googleapis.com-tagmanager-v1-openapi`).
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
  { method: "GET", path: "/tagmanager/v1/accounts", operationId: "tagmanager.accounts.list" },
  { method: "GET", path: "/tagmanager/v1/accounts/{accountId}", operationId: "tagmanager.accounts.get" },
  { method: "PUT", path: "/tagmanager/v1/accounts/{accountId}", operationId: "tagmanager.accounts.update" },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers",
    operationId: "tagmanager.accounts.containers.list",
  },
  {
    method: "POST",
    path: "/tagmanager/v1/accounts/{accountId}/containers",
    operationId: "tagmanager.accounts.containers.create",
  },
  {
    method: "DELETE",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}",
    operationId: "tagmanager.accounts.containers.delete",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}",
    operationId: "tagmanager.accounts.containers.get",
  },
  {
    method: "PUT",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}",
    operationId: "tagmanager.accounts.containers.update",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments",
    operationId: "tagmanager.accounts.containers.environments.list",
  },
  {
    method: "POST",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments",
    operationId: "tagmanager.accounts.containers.environments.create",
  },
  {
    method: "DELETE",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments/{environmentId}",
    operationId: "tagmanager.accounts.containers.environments.delete",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments/{environmentId}",
    operationId: "tagmanager.accounts.containers.environments.get",
  },
  {
    method: "PUT",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments/{environmentId}",
    operationId: "tagmanager.accounts.containers.environments.update",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders",
    operationId: "tagmanager.accounts.containers.folders.list",
  },
  {
    method: "POST",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders",
    operationId: "tagmanager.accounts.containers.folders.create",
  },
  {
    method: "DELETE",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}",
    operationId: "tagmanager.accounts.containers.folders.delete",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}",
    operationId: "tagmanager.accounts.containers.folders.get",
  },
  {
    method: "PUT",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}",
    operationId: "tagmanager.accounts.containers.folders.update",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}/entities",
    operationId: "tagmanager.accounts.containers.folders.entities.list",
  },
  {
    method: "PUT",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/move_folders/{folderId}",
    operationId: "tagmanager.accounts.containers.move_folders.update",
  },
  {
    method: "PUT",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/reauthorize_environments/{environmentId}",
    operationId: "tagmanager.accounts.containers.reauthorize_environments.update",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags",
    operationId: "tagmanager.accounts.containers.tags.list",
  },
  {
    method: "POST",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags",
    operationId: "tagmanager.accounts.containers.tags.create",
  },
  {
    method: "DELETE",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags/{tagId}",
    operationId: "tagmanager.accounts.containers.tags.delete",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags/{tagId}",
    operationId: "tagmanager.accounts.containers.tags.get",
  },
  {
    method: "PUT",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags/{tagId}",
    operationId: "tagmanager.accounts.containers.tags.update",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers",
    operationId: "tagmanager.accounts.containers.triggers.list",
  },
  {
    method: "POST",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers",
    operationId: "tagmanager.accounts.containers.triggers.create",
  },
  {
    method: "DELETE",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers/{triggerId}",
    operationId: "tagmanager.accounts.containers.triggers.delete",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers/{triggerId}",
    operationId: "tagmanager.accounts.containers.triggers.get",
  },
  {
    method: "PUT",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers/{triggerId}",
    operationId: "tagmanager.accounts.containers.triggers.update",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables",
    operationId: "tagmanager.accounts.containers.variables.list",
  },
  {
    method: "POST",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables",
    operationId: "tagmanager.accounts.containers.variables.create",
  },
  {
    method: "DELETE",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables/{variableId}",
    operationId: "tagmanager.accounts.containers.variables.delete",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables/{variableId}",
    operationId: "tagmanager.accounts.containers.variables.get",
  },
  {
    method: "PUT",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables/{variableId}",
    operationId: "tagmanager.accounts.containers.variables.update",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions",
    operationId: "tagmanager.accounts.containers.versions.list",
  },
  {
    method: "POST",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions",
    operationId: "tagmanager.accounts.containers.versions.create",
  },
  {
    method: "DELETE",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}",
    operationId: "tagmanager.accounts.containers.versions.delete",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}",
    operationId: "tagmanager.accounts.containers.versions.get",
  },
  {
    method: "PUT",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}",
    operationId: "tagmanager.accounts.containers.versions.update",
  },
  {
    method: "POST",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}/publish",
    operationId: "tagmanager.accounts.containers.versions.publish",
  },
  {
    method: "POST",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}/restore",
    operationId: "tagmanager.accounts.containers.versions.restore",
  },
  {
    method: "POST",
    path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}/undelete",
    operationId: "tagmanager.accounts.containers.versions.undelete",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/permissions",
    operationId: "tagmanager.accounts.permissions.list",
  },
  {
    method: "POST",
    path: "/tagmanager/v1/accounts/{accountId}/permissions",
    operationId: "tagmanager.accounts.permissions.create",
  },
  {
    method: "DELETE",
    path: "/tagmanager/v1/accounts/{accountId}/permissions/{permissionId}",
    operationId: "tagmanager.accounts.permissions.delete",
  },
  {
    method: "GET",
    path: "/tagmanager/v1/accounts/{accountId}/permissions/{permissionId}",
    operationId: "tagmanager.accounts.permissions.get",
  },
  {
    method: "PUT",
    path: "/tagmanager/v1/accounts/{accountId}/permissions/{permissionId}",
    operationId: "tagmanager.accounts.permissions.update",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Structural JSON object used for entities that carry free-form fields. */
export type JsonObject = Record<string, unknown>;

/** Query parameters shared by every Google API v1 operation. */
export interface CommonQuery {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Represents a Google Tag Manager Account. */
export interface Account extends JsonObject {
  accountId?: string;
  fingerprint?: string;
  name?: string;
  shareData?: boolean;
}

/** Defines the Google Tag Manager Account access permissions. */
export interface AccountAccess extends JsonObject {
  permission?: string[];
}

/** Represents a predicate. */
export interface Condition extends JsonObject {
  parameter?: Parameter[];
  type?: string;
}

/** Represents a Google Tag Manager Container. */
export interface Container extends JsonObject {
  accountId?: string;
  containerId?: string;
  domainName?: string[];
  enabledBuiltInVariable?: string[];
  fingerprint?: string;
  name?: string;
  notes?: string;
  publicId?: string;
  timeZoneCountryId?: string;
  timeZoneId?: string;
  usageContext?: string[];
}

/** Defines the Google Tag Manager Container access permissions. */
export interface ContainerAccess extends JsonObject {
  containerId?: string;
  permission?: string[];
}

/** Represents a Google Tag Manager Container Version. */
export interface ContainerVersion extends JsonObject {
  accountId?: string;
  container?: Container;
  containerId?: string;
  containerVersionId?: string;
  deleted?: boolean;
  fingerprint?: string;
  folder?: Folder[];
  name?: string;
  notes?: string;
  tag?: Tag[];
  trigger?: Trigger[];
  variable?: Variable[];
}

/** Represents a Google Tag Manager Container Version Header. */
export interface ContainerVersionHeader extends JsonObject {
  accountId?: string;
  containerId?: string;
  containerVersionId?: string;
  deleted?: boolean;
  name?: string;
  numTags?: string;
  numTriggers?: string;
  numVariables?: string;
}

/** Options for new container versions. */
export interface CreateContainerVersionRequestVersionOptions extends JsonObject {
  name?: string;
  notes?: string;
  quickPreview?: boolean;
}

/** Create container versions response. */
export interface CreateContainerVersionResponse extends JsonObject {
  compilerError?: boolean;
  containerVersion?: ContainerVersion;
}

/** Represents a Google Tag Manager Environment. */
export interface Environment extends JsonObject {
  accountId?: string;
  authorizationCode?: string;
  authorizationTimestampMs?: string;
  containerId?: string;
  containerVersionId?: string;
  description?: string;
  enableDebug?: boolean;
  environmentId?: string;
  fingerprint?: string;
  name?: string;
  type?: "user" | "live" | "latest" | "draft";
  url?: string;
}

/** Represents a Google Tag Manager Folder. */
export interface Folder extends JsonObject {
  accountId?: string;
  containerId?: string;
  fingerprint?: string;
  folderId?: string;
  name?: string;
}

/** Represents a Google Tag Manager Folder's contents. */
export interface FolderEntities extends JsonObject {
  tag?: Tag[];
  trigger?: Trigger[];
  variable?: Variable[];
}

/** List AccountUsers Response. */
export interface ListAccountUsersResponse extends JsonObject {
  userAccess?: UserAccess[];
}

/** List Accounts Response. */
export interface ListAccountsResponse extends JsonObject {
  accounts?: Account[];
}

/** List container versions response. */
export interface ListContainerVersionsResponse extends JsonObject {
  containerVersion?: ContainerVersion[];
  containerVersionHeader?: ContainerVersionHeader[];
}

/** List Containers Response. */
export interface ListContainersResponse extends JsonObject {
  containers?: Container[];
}

/** List Environments Response. */
export interface ListEnvironmentsResponse extends JsonObject {
  environments?: Environment[];
}

/** List Folders Response. */
export interface ListFoldersResponse extends JsonObject {
  folders?: Folder[];
}

/** List Tags Response. */
export interface ListTagsResponse extends JsonObject {
  tags?: Tag[];
}

/** List triggers response. */
export interface ListTriggersResponse extends JsonObject {
  triggers?: Trigger[];
}

/** List Variables Response. */
export interface ListVariablesResponse extends JsonObject {
  variables?: Variable[];
}

/** Represents a Google Tag Manager Parameter. */
export interface Parameter extends JsonObject {
  key?: string;
  list?: Parameter[];
  map?: Parameter[];
  type?: string;
  value?: string;
}

/** Publish container version response. */
export interface PublishContainerVersionResponse extends JsonObject {
  compilerError?: boolean;
  containerVersion?: ContainerVersion;
}

export interface SetupTag extends JsonObject {
  stopOnSetupFailure?: boolean;
  tagName?: string;
}

/** Represents a Google Tag Manager Tag. */
export interface Tag extends JsonObject {
  accountId?: string;
  blockingTriggerId?: string[];
  containerId?: string;
  fingerprint?: string;
  firingTriggerId?: string[];
  liveOnly?: boolean;
  name?: string;
  notes?: string;
  parameter?: Parameter[];
  parentFolderId?: string;
  paused?: boolean;
  priority?: Parameter;
  scheduleEndMs?: string;
  scheduleStartMs?: string;
  setupTag?: SetupTag[];
  tagFiringOption?: "unlimited" | "oncePerEvent" | "oncePerLoad";
  tagId?: string;
  teardownTag?: TeardownTag[];
  type?: string;
}

export interface TeardownTag extends JsonObject {
  stopTeardownOnFailure?: boolean;
  tagName?: string;
}

/** Represents a Google Tag Manager Trigger. */
export interface Trigger extends JsonObject {
  accountId?: string;
  autoEventFilter?: Condition[];
  checkValidation?: Parameter;
  containerId?: string;
  customEventFilter?: Condition[];
  eventName?: Parameter;
  filter?: Condition[];
  fingerprint?: string;
  interval?: Parameter;
  limit?: Parameter;
  name?: string;
  parameter?: Parameter[];
  parentFolderId?: string;
  selector?: Parameter;
  triggerId?: string;
  type?: string;
  uniqueTriggerId?: Parameter;
  visibilitySelector?: Parameter;
  visiblePercentageMax?: Parameter;
  visiblePercentageMin?: Parameter;
  waitForTags?: Parameter;
  waitForTagsTimeout?: Parameter;
}

/** Represents a user's permissions to an account and its container. */
export interface UserAccess extends JsonObject {
  accountAccess?: AccountAccess;
  accountId?: string;
  containerAccess?: ContainerAccess[];
  emailAddress?: string;
  permissionId?: string;
}

/** Represents a Google Tag Manager Variable. */
export interface Variable extends JsonObject {
  accountId?: string;
  containerId?: string;
  disablingTriggerId?: string[];
  enablingTriggerId?: string[];
  fingerprint?: string;
  name?: string;
  notes?: string;
  parameter?: Parameter[];
  parentFolderId?: string;
  scheduleEndMs?: string;
  scheduleStartMs?: string;
  type?: string;
  variableId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth access token sent as a Bearer header. */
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

const DEFAULT_BASE_URL = "https://tagmanager.googleapis.com";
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

function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function toQuery(params: Record<string, QueryValue | readonly string[]>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      if (value.length > 0) {
        out[key] = value.join(",");
      }
    } else if (value !== undefined && value !== null && value !== "") {
      out[key] = value as QueryValue;
    }
  }
  return out;
}

/**
 * Typed client for the Google Tag Manager API v1.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GTM_TOKEN });
 * const accounts = await client.accountsList();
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
    return url;
  }

  /** `GET /tagmanager/v1/accounts` — lists all GTM Accounts a user can access. */
  accountsList(params: CommonQuery = {}, options: RequestOptions = {}): Promise<ListAccountsResponse> {
    return this.call("GET", "/tagmanager/v1/accounts", {}, toQuery({ ...params }), undefined, options);
  }

  /** `GET /tagmanager/v1/accounts/{accountId}` — gets a GTM Account. */
  accountsGet(accountId: string, params: CommonQuery = {}, options: RequestOptions = {}): Promise<Account> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}", { accountId }, toQuery({ ...params }), undefined, options);
  }

  /** `PUT /tagmanager/v1/accounts/{accountId}` — updates a GTM Account. */
  accountsUpdate(
    accountId: string,
    body: Account,
    params: CommonQuery & { fingerprint?: string } = {},
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.call("PUT", "/tagmanager/v1/accounts/{accountId}", { accountId }, toQuery({ ...params }), body, options);
  }

  /** `GET /tagmanager/v1/accounts/{accountId}/containers` — lists containers of an account. */
  containersList(
    accountId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListContainersResponse> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers", { accountId }, toQuery({ ...params }), undefined, options);
  }

  /** `POST /tagmanager/v1/accounts/{accountId}/containers` — creates a Container. */
  containersCreate(
    accountId: string,
    body: Container,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Container> {
    return this.call("POST", "/tagmanager/v1/accounts/{accountId}/containers", { accountId }, toQuery({ ...params }), body, options);
  }

  /** `DELETE /tagmanager/v1/accounts/{accountId}/containers/{containerId}` — deletes a Container. */
  containersDelete(
    accountId: string,
    containerId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}", { accountId, containerId }, toQuery({ ...params }), undefined, options);
  }

  /** `GET /tagmanager/v1/accounts/{accountId}/containers/{containerId}` — gets a Container. */
  containersGet(
    accountId: string,
    containerId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Container> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}", { accountId, containerId }, toQuery({ ...params }), undefined, options);
  }

  /** `PUT /tagmanager/v1/accounts/{accountId}/containers/{containerId}` — updates a Container. */
  containersUpdate(
    accountId: string,
    containerId: string,
    body: Container,
    params: CommonQuery & { fingerprint?: string } = {},
    options: RequestOptions = {}
  ): Promise<Container> {
    return this.call("PUT", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}", { accountId, containerId }, toQuery({ ...params }), body, options);
  }

  /** `GET .../environments` — lists all GTM Environments of a Container. */
  environmentsList(
    accountId: string,
    containerId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListEnvironmentsResponse> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments", { accountId, containerId }, toQuery({ ...params }), undefined, options);
  }

  /** `POST .../environments` — creates a GTM Environment. */
  environmentsCreate(
    accountId: string,
    containerId: string,
    body: Environment,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Environment> {
    return this.call("POST", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments", { accountId, containerId }, toQuery({ ...params }), body, options);
  }

  /** `DELETE .../environments/{environmentId}` — deletes a GTM Environment. */
  environmentsDelete(
    accountId: string,
    containerId: string,
    environmentId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments/{environmentId}", { accountId, containerId, environmentId }, toQuery({ ...params }), undefined, options);
  }

  /** `GET .../environments/{environmentId}` — gets a GTM Environment. */
  environmentsGet(
    accountId: string,
    containerId: string,
    environmentId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Environment> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments/{environmentId}", { accountId, containerId, environmentId }, toQuery({ ...params }), undefined, options);
  }

  /** `PUT .../environments/{environmentId}` — updates a GTM Environment. */
  environmentsUpdate(
    accountId: string,
    containerId: string,
    environmentId: string,
    body: Environment,
    params: CommonQuery & { fingerprint?: string } = {},
    options: RequestOptions = {}
  ): Promise<Environment> {
    return this.call("PUT", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments/{environmentId}", { accountId, containerId, environmentId }, toQuery({ ...params }), body, options);
  }

  /** `GET .../folders` — lists all GTM Folders of a Container. */
  foldersList(
    accountId: string,
    containerId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListFoldersResponse> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders", { accountId, containerId }, toQuery({ ...params }), undefined, options);
  }

  /** `POST .../folders` — creates a GTM Folder. */
  foldersCreate(
    accountId: string,
    containerId: string,
    body: Folder,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Folder> {
    return this.call("POST", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders", { accountId, containerId }, toQuery({ ...params }), body, options);
  }

  /** `DELETE .../folders/{folderId}` — deletes a GTM Folder. */
  foldersDelete(
    accountId: string,
    containerId: string,
    folderId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}", { accountId, containerId, folderId }, toQuery({ ...params }), undefined, options);
  }

  /** `GET .../folders/{folderId}` — gets a GTM Folder. */
  foldersGet(
    accountId: string,
    containerId: string,
    folderId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Folder> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}", { accountId, containerId, folderId }, toQuery({ ...params }), undefined, options);
  }

  /** `PUT .../folders/{folderId}` — updates a GTM Folder. */
  foldersUpdate(
    accountId: string,
    containerId: string,
    folderId: string,
    body: Folder,
    params: CommonQuery & { fingerprint?: string } = {},
    options: RequestOptions = {}
  ): Promise<Folder> {
    return this.call("PUT", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}", { accountId, containerId, folderId }, toQuery({ ...params }), body, options);
  }

  /** `GET .../folders/{folderId}/entities` — lists all entities in a GTM Folder. */
  folderEntitiesList(
    accountId: string,
    containerId: string,
    folderId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<FolderEntities> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}/entities", { accountId, containerId, folderId }, toQuery({ ...params }), undefined, options);
  }

  /** `PUT .../move_folders/{folderId}` — moves entities to a GTM Folder. */
  moveFoldersUpdate(
    accountId: string,
    containerId: string,
    folderId: string,
    body: Folder,
    params: CommonQuery & { tagId?: readonly string[]; triggerId?: readonly string[]; variableId?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("PUT", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/move_folders/{folderId}", { accountId, containerId, folderId }, toQuery({ ...params }), body, options);
  }

  /** `PUT .../reauthorize_environments/{environmentId}` — regenerates an Environment authorization code. */
  reauthorizeEnvironmentsUpdate(
    accountId: string,
    containerId: string,
    environmentId: string,
    body: Environment,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Environment> {
    return this.call("PUT", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/reauthorize_environments/{environmentId}", { accountId, containerId, environmentId }, toQuery({ ...params }), body, options);
  }

  /** `GET .../tags` — lists all GTM Tags of a Container. */
  tagsList(
    accountId: string,
    containerId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListTagsResponse> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags", { accountId, containerId }, toQuery({ ...params }), undefined, options);
  }

  /** `POST .../tags` — creates a GTM Tag. */
  tagsCreate(
    accountId: string,
    containerId: string,
    body: Tag,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Tag> {
    return this.call("POST", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags", { accountId, containerId }, toQuery({ ...params }), body, options);
  }

  /** `DELETE .../tags/{tagId}` — deletes a GTM Tag. */
  tagsDelete(
    accountId: string,
    containerId: string,
    tagId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags/{tagId}", { accountId, containerId, tagId }, toQuery({ ...params }), undefined, options);
  }

  /** `GET .../tags/{tagId}` — gets a GTM Tag. */
  tagsGet(
    accountId: string,
    containerId: string,
    tagId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Tag> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags/{tagId}", { accountId, containerId, tagId }, toQuery({ ...params }), undefined, options);
  }

  /** `PUT .../tags/{tagId}` — updates a GTM Tag. */
  tagsUpdate(
    accountId: string,
    containerId: string,
    tagId: string,
    body: Tag,
    params: CommonQuery & { fingerprint?: string } = {},
    options: RequestOptions = {}
  ): Promise<Tag> {
    return this.call("PUT", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags/{tagId}", { accountId, containerId, tagId }, toQuery({ ...params }), body, options);
  }

  /** `GET .../triggers` — lists all GTM Triggers of a Container. */
  triggersList(
    accountId: string,
    containerId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListTriggersResponse> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers", { accountId, containerId }, toQuery({ ...params }), undefined, options);
  }

  /** `POST .../triggers` — creates a GTM Trigger. */
  triggersCreate(
    accountId: string,
    containerId: string,
    body: Trigger,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Trigger> {
    return this.call("POST", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers", { accountId, containerId }, toQuery({ ...params }), body, options);
  }

  /** `DELETE .../triggers/{triggerId}` — deletes a GTM Trigger. */
  triggersDelete(
    accountId: string,
    containerId: string,
    triggerId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers/{triggerId}", { accountId, containerId, triggerId }, toQuery({ ...params }), undefined, options);
  }

  /** `GET .../triggers/{triggerId}` — gets a GTM Trigger. */
  triggersGet(
    accountId: string,
    containerId: string,
    triggerId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Trigger> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers/{triggerId}", { accountId, containerId, triggerId }, toQuery({ ...params }), undefined, options);
  }

  /** `PUT .../triggers/{triggerId}` — updates a GTM Trigger. */
  triggersUpdate(
    accountId: string,
    containerId: string,
    triggerId: string,
    body: Trigger,
    params: CommonQuery & { fingerprint?: string } = {},
    options: RequestOptions = {}
  ): Promise<Trigger> {
    return this.call("PUT", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers/{triggerId}", { accountId, containerId, triggerId }, toQuery({ ...params }), body, options);
  }

  /** `GET .../variables` — lists all GTM Variables of a Container. */
  variablesList(
    accountId: string,
    containerId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListVariablesResponse> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables", { accountId, containerId }, toQuery({ ...params }), undefined, options);
  }

  /** `POST .../variables` — creates a GTM Variable. */
  variablesCreate(
    accountId: string,
    containerId: string,
    body: Variable,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Variable> {
    return this.call("POST", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables", { accountId, containerId }, toQuery({ ...params }), body, options);
  }

  /** `DELETE .../variables/{variableId}` — deletes a GTM Variable. */
  variablesDelete(
    accountId: string,
    containerId: string,
    variableId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables/{variableId}", { accountId, containerId, variableId }, toQuery({ ...params }), undefined, options);
  }

  /** `GET .../variables/{variableId}` — gets a GTM Variable. */
  variablesGet(
    accountId: string,
    containerId: string,
    variableId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Variable> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables/{variableId}", { accountId, containerId, variableId }, toQuery({ ...params }), undefined, options);
  }

  /** `PUT .../variables/{variableId}` — updates a GTM Variable. */
  variablesUpdate(
    accountId: string,
    containerId: string,
    variableId: string,
    body: Variable,
    params: CommonQuery & { fingerprint?: string } = {},
    options: RequestOptions = {}
  ): Promise<Variable> {
    return this.call("PUT", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables/{variableId}", { accountId, containerId, variableId }, toQuery({ ...params }), body, options);
  }

  /** `GET .../versions` — lists all Container Versions of a Container. */
  versionsList(
    accountId: string,
    containerId: string,
    params: CommonQuery & { headers?: boolean; includeDeleted?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<ListContainerVersionsResponse> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions", { accountId, containerId }, toQuery({ ...params }), undefined, options);
  }

  /** `POST .../versions` — creates a Container Version. */
  versionsCreate(
    accountId: string,
    containerId: string,
    body: CreateContainerVersionRequestVersionOptions,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<CreateContainerVersionResponse> {
    return this.call("POST", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions", { accountId, containerId }, toQuery({ ...params }), body, options);
  }

  /** `DELETE .../versions/{containerVersionId}` — deletes a Container Version. */
  versionsDelete(
    accountId: string,
    containerId: string,
    containerVersionId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}", { accountId, containerId, containerVersionId }, toQuery({ ...params }), undefined, options);
  }

  /** `GET .../versions/{containerVersionId}` — gets a Container Version. */
  versionsGet(
    accountId: string,
    containerId: string,
    containerVersionId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ContainerVersion> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}", { accountId, containerId, containerVersionId }, toQuery({ ...params }), undefined, options);
  }

  /** `PUT .../versions/{containerVersionId}` — updates a Container Version. */
  versionsUpdate(
    accountId: string,
    containerId: string,
    containerVersionId: string,
    body: ContainerVersion,
    params: CommonQuery & { fingerprint?: string } = {},
    options: RequestOptions = {}
  ): Promise<ContainerVersion> {
    return this.call("PUT", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}", { accountId, containerId, containerVersionId }, toQuery({ ...params }), body, options);
  }

  /** `POST .../versions/{containerVersionId}/publish` — publishes a Container Version. */
  versionsPublish(
    accountId: string,
    containerId: string,
    containerVersionId: string,
    params: CommonQuery & { fingerprint?: string } = {},
    options: RequestOptions = {}
  ): Promise<PublishContainerVersionResponse> {
    return this.call("POST", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}/publish", { accountId, containerId, containerVersionId }, toQuery({ ...params }), undefined, options);
  }

  /** `POST .../versions/{containerVersionId}/restore` — restores a Container Version. */
  versionsRestore(
    accountId: string,
    containerId: string,
    containerVersionId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ContainerVersion> {
    return this.call("POST", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}/restore", { accountId, containerId, containerVersionId }, toQuery({ ...params }), undefined, options);
  }

  /** `POST .../versions/{containerVersionId}/undelete` — undeletes a Container Version. */
  versionsUndelete(
    accountId: string,
    containerId: string,
    containerVersionId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ContainerVersion> {
    return this.call("POST", "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}/undelete", { accountId, containerId, containerVersionId }, toQuery({ ...params }), undefined, options);
  }

  /** `GET .../permissions` — lists all users with access to the account. */
  permissionsList(
    accountId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListAccountUsersResponse> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/permissions", { accountId }, toQuery({ ...params }), undefined, options);
  }

  /** `POST .../permissions` — creates a user's Account & Container Permissions. */
  permissionsCreate(
    accountId: string,
    body: UserAccess,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<UserAccess> {
    return this.call("POST", "/tagmanager/v1/accounts/{accountId}/permissions", { accountId }, toQuery({ ...params }), body, options);
  }

  /** `DELETE .../permissions/{permissionId}` — removes a user from the account. */
  permissionsDelete(
    accountId: string,
    permissionId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", "/tagmanager/v1/accounts/{accountId}/permissions/{permissionId}", { accountId, permissionId }, toQuery({ ...params }), undefined, options);
  }

  /** `GET .../permissions/{permissionId}` — gets a user's Account & Container Permissions. */
  permissionsGet(
    accountId: string,
    permissionId: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<UserAccess> {
    return this.call("GET", "/tagmanager/v1/accounts/{accountId}/permissions/{permissionId}", { accountId, permissionId }, toQuery({ ...params }), undefined, options);
  }

  /** `PUT .../permissions/{permissionId}` — updates a user's Account & Container Permissions. */
  permissionsUpdate(
    accountId: string,
    permissionId: string,
    body: UserAccess,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<UserAccess> {
    return this.call("PUT", "/tagmanager/v1/accounts/{accountId}/permissions/{permissionId}", { accountId, permissionId }, toQuery({ ...params }), body, options);
  }

  private async call<T>(
    method: string,
    pathTemplate: string,
    pathValues: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = expandPath(pathTemplate, pathValues);
    const finalQuery: Record<string, QueryValue> = { ...query };
    if (this.apiKey !== undefined && finalQuery.key === undefined) {
      finalQuery.key = this.apiKey;
    }
    const url = this.buildUrl(path, finalQuery);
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
