/**
 * Zero-dependency TypeScript SDK for the Google People API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every `(METHOD, path)` pair of
 * `specs/valid/apisguru-apis-googleapis.com-people-v1-openapi.json` is exposed
 * here and declared in {@link SDK_ENDPOINTS}.
 */
import type {
  BatchCreateContactsRequest,
  BatchCreateContactsResponse,
  BatchDeleteContactsRequest,
  BatchGetContactGroupsResponse,
  BatchUpdateContactsRequest,
  BatchUpdateContactsResponse,
  CommonQueryParams,
  ContactGroup,
  CopyOtherContactToMyContactsGroupRequest,
  CreateContactGroupRequest,
  DeleteContactPhotoResponse,
  Empty,
  GetPeopleResponse,
  ListConnectionsResponse,
  ListContactGroupsResponse,
  ListDirectoryPeopleResponse,
  ListOtherContactsResponse,
  ModifyContactGroupMembersRequest,
  ModifyContactGroupMembersResponse,
  Person,
  SearchDirectoryPeopleResponse,
  SearchResponse,
  UpdateContactGroupRequest,
  UpdateContactPhotoRequest,
  UpdateContactPhotoResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A scalar query value; arrays are appended once per item. */
export type QueryValue = string | number | boolean;

/** A loose dictionary of query values for callers that build queries dynamically. */
export type QueryParams = Record<string, QueryValue | ReadonlyArray<QueryValue> | undefined>;

/** Configuration for {@link PeopleClient}. */
export interface PeopleClientOptions {
  /** API root, defaults to `https://people.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth bearer token. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Google API key, sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by {@link PeopleClient.request}. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: object;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class PeopleApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PeopleApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://people.googleapis.com";

function guardHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes one path parameter. Slashes are preserved because Google resource
 * names are hierarchical (`people/me`, `contactGroups/123`), while empty,
 * `.` and `..` segments, backslashes, percent-escapes and CR/LF are rejected
 * to prevent path traversal and request smuggling.
 */
export function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("\\") || raw.includes("%") || raw.includes("?")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment.length === 0) {
        throw new Error(`Unsafe path parameter (empty segment): ${raw}`);
      }
      if (segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter (traversal): ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Resolves a templated path against a base URL, rejecting input that could
 * escape the configured origin.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: object
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query) as [string, unknown][]) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value as unknown[]) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof PeopleApiError) return RETRYABLE_STATUS.has(err.status);
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google People API v1. */
export class PeopleClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: PeopleClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query = { ...(opts.query ?? {}) } as Record<string, unknown>;
    if (this.apiKey !== undefined && query.key === undefined) query.key = this.apiKey;
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) throw err;
        const hinted =
          err instanceof PeopleApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) headers.set(key, guardHeader(value));
    for (const [key, value] of Object.entries(opts.headers ?? {})) headers.set(key, guardHeader(value));
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) headers.set("Authorization", guardHeader(`Bearer ${bearer}`));
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof FormData) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) return parsed as T;
      const error = new PeopleApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- contact groups -----------------------------------------------------

  /** `GET /v1/contactGroups` - people.contactGroups.list */
  contactGroupsList(params: ContactGroupsListParams = {}): Promise<ListContactGroupsResponse> {
    return this.request<ListContactGroupsResponse>("GET", "/v1/contactGroups", { query: params });
  }

  /** `POST /v1/contactGroups` - people.contactGroups.create */
  contactGroupsCreate(body: CreateContactGroupRequest, params: CommonQueryParams = {}): Promise<ContactGroup> {
    return this.request<ContactGroup>("POST", "/v1/contactGroups", { query: params, body });
  }

  /** `GET /v1/contactGroups:batchGet` - people.contactGroups.batchGet */
  contactGroupsBatchGet(params: ContactGroupsBatchGetParams = {}): Promise<BatchGetContactGroupsResponse> {
    return this.request<BatchGetContactGroupsResponse>("GET", "/v1/contactGroups:batchGet", { query: params });
  }

  /** `DELETE /v1/{resourceName}` - people.contactGroups.delete */
  contactGroupsDelete(resourceName: string, params: ContactGroupsDeleteParams = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{resourceName}", { pathParams: { resourceName }, query: params });
  }

  /** `PUT /v1/{resourceName}` - people.contactGroups.update */
  contactGroupsUpdate(
    resourceName: string,
    body: UpdateContactGroupRequest,
    params: CommonQueryParams = {}
  ): Promise<ContactGroup> {
    return this.request<ContactGroup>("PUT", "/v1/{resourceName}", {
      pathParams: { resourceName },
      query: params,
      body,
    });
  }

  /** `POST /v1/{resourceName}/members:modify` - people.contactGroups.members.modify */
  contactGroupsMembersModify(
    resourceName: string,
    body: ModifyContactGroupMembersRequest,
    params: CommonQueryParams = {}
  ): Promise<ModifyContactGroupMembersResponse> {
    return this.request<ModifyContactGroupMembersResponse>("POST", "/v1/{resourceName}/members:modify", {
      pathParams: { resourceName },
      query: params,
      body,
    });
  }

  // ---- other contacts -----------------------------------------------------

  /** `GET /v1/otherContacts` - people.otherContacts.list */
  otherContactsList(params: OtherContactsListParams = {}): Promise<ListOtherContactsResponse> {
    return this.request<ListOtherContactsResponse>("GET", "/v1/otherContacts", { query: params });
  }

  /** `GET /v1/otherContacts:search` - people.otherContacts.search */
  otherContactsSearch(params: OtherContactsSearchParams = {}): Promise<SearchResponse> {
    return this.request<SearchResponse>("GET", "/v1/otherContacts:search", { query: params });
  }

  /** `POST /v1/{resourceName}:copyOtherContactToMyContactsGroup` - people.otherContacts.copyOtherContactToMyContactsGroup */
  otherContactsCopyOtherContactToMyContactsGroup(
    resourceName: string,
    body: CopyOtherContactToMyContactsGroupRequest,
    params: CommonQueryParams = {}
  ): Promise<Person> {
    return this.request<Person>("POST", "/v1/{resourceName}:copyOtherContactToMyContactsGroup", {
      pathParams: { resourceName },
      query: params,
      body,
    });
  }

  // ---- people -------------------------------------------------------------

  /** `GET /v1/people:batchGet` - people.people.getBatchGet */
  peopleBatchGet(params: PeopleBatchGetParams = {}): Promise<GetPeopleResponse> {
    return this.request<GetPeopleResponse>("GET", "/v1/people:batchGet", { query: params });
  }

  /** `POST /v1/people:batchCreateContacts` - people.people.batchCreateContacts */
  peopleBatchCreateContacts(
    body: BatchCreateContactsRequest,
    params: CommonQueryParams = {}
  ): Promise<BatchCreateContactsResponse> {
    return this.request<BatchCreateContactsResponse>("POST", "/v1/people:batchCreateContacts", {
      query: params,
      body,
    });
  }

  /** `POST /v1/people:batchDeleteContacts` - people.people.batchDeleteContacts */
  peopleBatchDeleteContacts(body: BatchDeleteContactsRequest, params: CommonQueryParams = {}): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/people:batchDeleteContacts", { query: params, body });
  }

  /** `POST /v1/people:batchUpdateContacts` - people.people.batchUpdateContacts */
  peopleBatchUpdateContacts(
    body: BatchUpdateContactsRequest,
    params: CommonQueryParams = {}
  ): Promise<BatchUpdateContactsResponse> {
    return this.request<BatchUpdateContactsResponse>("POST", "/v1/people:batchUpdateContacts", {
      query: params,
      body,
    });
  }

  /** `POST /v1/people:createContact` - people.people.createContact */
  peopleCreateContact(body: Person, params: PeopleCreateContactParams = {}): Promise<Person> {
    return this.request<Person>("POST", "/v1/people:createContact", { query: params, body });
  }

  /** `GET /v1/people:listDirectoryPeople` - people.people.listDirectoryPeople */
  peopleListDirectoryPeople(
    params: PeopleListDirectoryPeopleParams = {}
  ): Promise<ListDirectoryPeopleResponse> {
    return this.request<ListDirectoryPeopleResponse>("GET", "/v1/people:listDirectoryPeople", { query: params });
  }

  /** `GET /v1/people:searchContacts` - people.people.searchContacts */
  peopleSearchContacts(params: PeopleSearchContactsParams = {}): Promise<SearchResponse> {
    return this.request<SearchResponse>("GET", "/v1/people:searchContacts", { query: params });
  }

  /** `GET /v1/people:searchDirectoryPeople` - people.people.searchDirectoryPeople */
  peopleSearchDirectoryPeople(
    params: PeopleSearchDirectoryPeopleParams = {}
  ): Promise<SearchDirectoryPeopleResponse> {
    return this.request<SearchDirectoryPeopleResponse>("GET", "/v1/people:searchDirectoryPeople", {
      query: params,
    });
  }

  /** `GET /v1/{resourceName}` - people.people.get */
  peopleGet(resourceName: string, params: PeopleGetParams = {}): Promise<Person> {
    return this.request<Person>("GET", "/v1/{resourceName}", { pathParams: { resourceName }, query: params });
  }

  /** `GET /v1/{resourceName}/connections` - people.people.connections.list */
  peopleConnectionsList(
    resourceName: string,
    params: PeopleConnectionsListParams = {}
  ): Promise<ListConnectionsResponse> {
    return this.request<ListConnectionsResponse>("GET", "/v1/{resourceName}/connections", {
      pathParams: { resourceName },
      query: params,
    });
  }

  /** `DELETE /v1/{resourceName}:deleteContact` - people.people.deleteContact */
  peopleDeleteContact(resourceName: string, params: CommonQueryParams = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{resourceName}:deleteContact", {
      pathParams: { resourceName },
      query: params,
    });
  }

  /** `DELETE /v1/{resourceName}:deleteContactPhoto` - people.people.deleteContactPhoto */
  peopleDeleteContactPhoto(
    resourceName: string,
    params: PeopleDeleteContactPhotoParams = {}
  ): Promise<DeleteContactPhotoResponse> {
    return this.request<DeleteContactPhotoResponse>("DELETE", "/v1/{resourceName}:deleteContactPhoto", {
      pathParams: { resourceName },
      query: params,
    });
  }

  /** `PATCH /v1/{resourceName}:updateContact` - people.people.updateContact */
  peopleUpdateContact(
    resourceName: string,
    body: Person,
    params: PeopleUpdateContactParams = {}
  ): Promise<Person> {
    return this.request<Person>("PATCH", "/v1/{resourceName}:updateContact", {
      pathParams: { resourceName },
      query: params,
      body,
    });
  }

  /** `PATCH /v1/{resourceName}:updateContactPhoto` - people.people.updateContactPhoto */
  peopleUpdateContactPhoto(
    resourceName: string,
    body: UpdateContactPhotoRequest,
    params: CommonQueryParams = {}
  ): Promise<UpdateContactPhotoResponse> {
    return this.request<UpdateContactPhotoResponse>("PATCH", "/v1/{resourceName}:updateContactPhoto", {
      pathParams: { resourceName },
      query: params,
      body,
    });
  }
}

// ---- per-operation query parameter types -----------------------------------

/** Query parameters for `contactGroups.list`. */
export interface ContactGroupsListParams extends CommonQueryParams {
  groupFields?: string;
  pageSize?: number;
  pageToken?: string;
  syncToken?: string;
}

/** Query parameters for `contactGroups.batchGet`. */
export interface ContactGroupsBatchGetParams extends CommonQueryParams {
  groupFields?: string;
  maxMembers?: number;
  resourceNames?: string[];
}

/** Query parameters for `contactGroups.delete`. */
export interface ContactGroupsDeleteParams extends CommonQueryParams {
  deleteContacts?: boolean;
}

/** Query parameters for `otherContacts.list`. */
export interface OtherContactsListParams extends CommonQueryParams {
  pageSize?: number;
  pageToken?: string;
  readMask?: string;
  requestSyncToken?: boolean;
  sources?: string[];
  syncToken?: string;
}

/** Query parameters for `otherContacts.search`. */
export interface OtherContactsSearchParams extends CommonQueryParams {
  pageSize?: number;
  query?: string;
  readMask?: string;
}

/** Query parameters for `people.getBatchGet`. */
export interface PeopleBatchGetParams extends CommonQueryParams {
  personFields?: string;
  "requestMask.includeField"?: string;
  resourceNames?: string[];
  sources?: string[];
}

/** Query parameters for `people.createContact`. */
export interface PeopleCreateContactParams extends CommonQueryParams {
  personFields?: string;
  sources?: string[];
}

/** Query parameters for `people.listDirectoryPeople`. */
export interface PeopleListDirectoryPeopleParams extends CommonQueryParams {
  mergeSources?: string[];
  pageSize?: number;
  pageToken?: string;
  readMask?: string;
  requestSyncToken?: boolean;
  sources?: string[];
  syncToken?: string;
}

/** Query parameters for `people.searchContacts`. */
export interface PeopleSearchContactsParams extends CommonQueryParams {
  pageSize?: number;
  query?: string;
  readMask?: string;
  sources?: string[];
}

/** Query parameters for `people.searchDirectoryPeople`. */
export interface PeopleSearchDirectoryPeopleParams extends CommonQueryParams {
  mergeSources?: string[];
  pageSize?: number;
  pageToken?: string;
  query?: string;
  readMask?: string;
  sources?: string[];
}

/** Query parameters for `people.get`. */
export interface PeopleGetParams extends CommonQueryParams {
  personFields?: string;
  "requestMask.includeField"?: string;
  sources?: string[];
}

/** Query parameters for `people.connections.list`. */
export interface PeopleConnectionsListParams extends CommonQueryParams {
  pageSize?: number;
  pageToken?: string;
  personFields?: string;
  "requestMask.includeField"?: string;
  requestSyncToken?: boolean;
  sortOrder?: "LAST_MODIFIED_ASCENDING" | "LAST_MODIFIED_DESCENDING" | "FIRST_NAME_ASCENDING" | "LAST_NAME_ASCENDING";
  sources?: string[];
  syncToken?: string;
}

/** Query parameters for `people.deleteContactPhoto`. */
export interface PeopleDeleteContactPhotoParams extends CommonQueryParams {
  personFields?: string;
  sources?: string[];
}

/** Query parameters for `people.updateContact`. */
export interface PeopleUpdateContactParams extends CommonQueryParams {
  personFields?: string;
  sources?: string[];
  updatePersonFields?: string;
}

/**
 * Machine-readable manifest of every operation implemented by this SDK: one
 * entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/contactGroups", operationId: "people.contactGroups.list" },
  { method: "POST", path: "/v1/contactGroups", operationId: "people.contactGroups.create" },
  { method: "GET", path: "/v1/contactGroups:batchGet", operationId: "people.contactGroups.batchGet" },
  { method: "GET", path: "/v1/otherContacts", operationId: "people.otherContacts.list" },
  { method: "GET", path: "/v1/otherContacts:search", operationId: "people.otherContacts.search" },
  { method: "POST", path: "/v1/people:batchCreateContacts", operationId: "people.people.batchCreateContacts" },
  { method: "POST", path: "/v1/people:batchDeleteContacts", operationId: "people.people.batchDeleteContacts" },
  { method: "GET", path: "/v1/people:batchGet", operationId: "people.people.getBatchGet" },
  { method: "POST", path: "/v1/people:batchUpdateContacts", operationId: "people.people.batchUpdateContacts" },
  { method: "POST", path: "/v1/people:createContact", operationId: "people.people.createContact" },
  { method: "GET", path: "/v1/people:listDirectoryPeople", operationId: "people.people.listDirectoryPeople" },
  { method: "GET", path: "/v1/people:searchContacts", operationId: "people.people.searchContacts" },
  { method: "GET", path: "/v1/people:searchDirectoryPeople", operationId: "people.people.searchDirectoryPeople" },
  { method: "DELETE", path: "/v1/{resourceName}", operationId: "people.contactGroups.delete" },
  { method: "GET", path: "/v1/{resourceName}", operationId: "people.people.get" },
  { method: "PUT", path: "/v1/{resourceName}", operationId: "people.contactGroups.update" },
  { method: "GET", path: "/v1/{resourceName}/connections", operationId: "people.people.connections.list" },
  { method: "POST", path: "/v1/{resourceName}/members:modify", operationId: "people.contactGroups.members.modify" },
  {
    method: "POST",
    path: "/v1/{resourceName}:copyOtherContactToMyContactsGroup",
    operationId: "people.otherContacts.copyOtherContactToMyContactsGroup",
  },
  { method: "DELETE", path: "/v1/{resourceName}:deleteContact", operationId: "people.people.deleteContact" },
  {
    method: "DELETE",
    path: "/v1/{resourceName}:deleteContactPhoto",
    operationId: "people.people.deleteContactPhoto",
  },
  { method: "PATCH", path: "/v1/{resourceName}:updateContact", operationId: "people.people.updateContact" },
  {
    method: "PATCH",
    path: "/v1/{resourceName}:updateContactPhoto",
    operationId: "people.people.updateContactPhoto",
  },
];
