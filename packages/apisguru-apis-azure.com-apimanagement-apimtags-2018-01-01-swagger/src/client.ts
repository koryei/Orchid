/**
 * Zero-dependency TypeScript SDK for the Azure API Management Tag service.
 * Web Standards only (`fetch`, `URL`, `Headers`, `AbortController`), every
 * untrusted value validated before it can reach the network.
 */
import { TokenGate, redactDeep, redactText } from "./security";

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
/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** The Resource definition shared by every API Management entity. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}
/** Tag contract properties. */
export interface TagContractProperties {
  readonly displayName: string;
}
/** Tag Contract details. */
export interface TagContract extends ResourceContract {
  readonly properties?: TagContractProperties;
}
/** Paged Tag list representation. */
export interface TagCollection {
  readonly nextLink?: string;
  readonly value?: readonly TagContract[];
}
/** Parameters supplied to Create/Update Tag operations. */
export interface TagCreateUpdateParameters {
  readonly properties?: TagContractProperties;
}
/** Parameters supplied to the Create TagDescription operation. */
export interface TagDescriptionBaseProperties {
  readonly description?: string;
  readonly externalDocsDescription?: string;
  readonly externalDocsUrl?: string;
}
/** TagDescription contract Properties. */
export interface TagDescriptionContractProperties extends TagDescriptionBaseProperties {
  readonly displayName?: string;
}
/** Contract details of a tag description. */
export interface TagDescriptionContract extends ResourceContract {
  readonly properties?: TagDescriptionContractProperties;
}
/** Paged TagDescription list representation. */
export interface TagDescriptionCollection {
  readonly nextLink?: string;
  readonly value?: readonly TagDescriptionContract[];
}
/** Parameters supplied to the Create TagDescription operation. */
export interface TagDescriptionCreateParameters {
  readonly properties?: TagDescriptionBaseProperties;
}
/** Product profile as embedded in a tag resource. */
export interface TagProductContract {
  readonly id?: string;
  readonly name: string;
  readonly approvalRequired?: boolean;
  readonly description?: string;
  readonly state?: "notPublished" | "published";
  readonly subscriptionRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}
/** API entity as embedded in a tag resource. */
export interface TagApiContract {
  readonly id?: string;
  readonly name?: string;
  readonly path?: string;
  readonly protocols?: readonly string[];
  readonly serviceUrl?: string;
  readonly apiRevision?: string;
  readonly apiRevisionDescription?: string;
  readonly apiVersion?: string;
  readonly apiVersionDescription?: string;
  readonly apiVersionSetId?: string;
  readonly description?: string;
  readonly isCurrent?: boolean;
  readonly isOnline?: boolean;
  readonly type?: "http" | "soap";
}
/** Operation entity as embedded in a tag resource. */
export interface TagOperationContract {
  readonly id?: string;
  readonly apiName?: string;
  readonly apiRevision?: string;
  readonly apiVersion?: string;
  readonly description?: string;
  readonly method?: string;
  readonly name?: string;
  readonly urlTemplate?: string;
}
/** Contract defining the Tag property in the Tag Resource Contract. */
export interface TagResourceTag {
  readonly id?: string;
  readonly name?: string;
}
/** TagResource contract properties. */
export interface TagResourceContract {
  readonly tag: TagResourceTag;
  readonly api?: TagApiContract;
  readonly operation?: TagOperationContract;
  readonly product?: TagProductContract;
}
/** Paged TagResource list representation. */
export interface TagResourceCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly TagResourceContract[];
}
/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}
/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}
/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string | (() => string | Promise<string>);
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}
/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}
/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}
/** Parameters for the API-scoped routes. */
export interface ApiParams extends ServiceParams {
  readonly apiId: string;
}
/** Parameters for the operation-scoped routes. */
export interface OperationParams extends ApiParams {
  readonly operationId: string;
}
/** Parameters for the product-scoped routes. */
export interface ProductParams extends ServiceParams {
  readonly productId: string;
}
/** Parameters for the service-level tag routes. */
export interface TagParams extends ServiceParams {
  readonly tagId: string;
}
/** Parameters for a tag attached to an operation. */
export interface OperationTagParams extends OperationParams {
  readonly tagId: string;
}
/** Parameters for a tag attached to an API. */
export interface ApiTagParams extends ApiParams {
  readonly tagId: string;
}
/** Parameters for a tag description of an API. */
export interface ApiTagDescriptionParams extends ApiParams {
  readonly tagId: string;
}
/** Parameters for a tag attached to a product. */
export interface ProductTagParams extends ProductParams {
  readonly tagId: string;
}
/** OData paging parameters accepted by the list operations. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}
/** OData paging parameters accepted by `operationListByTags`. */
export interface OperationByTagsListOptions extends ListOptions {
  readonly tags?: string;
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

const S =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const A = `${S}/apis/{apiId}`;
const O = `${A}/operations/{operationId}`;
const P = `${S}/products/{productId}`;
const ST = `${S}/tags`;
const T = `${ST}/{tagId}`;
const AT = `${A}/tags`;
const OT = `${O}/tags`;
const PT = `${P}/tags`;
const D = `${A}/tagDescriptions`;

/** `(method, path, operationId)` for 100% of the operations in the OpenAPI document. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", OT, "Tag_ListByOperation"],
  ["DELETE", `${OT}/{tagId}`, "Tag_DetachFromOperation"],
  ["GET", `${OT}/{tagId}`, "Tag_GetByOperation"],
  ["HEAD", `${OT}/{tagId}`, "Tag_GetEntityStateByOperation"],
  ["PUT", `${OT}/{tagId}`, "Tag_AssignToOperation"],
  ["GET", `${A}/operationsByTags`, "Operation_ListByTags"],
  ["GET", D, "TagDescription_ListByApi"],
  ["DELETE", `${D}/{tagId}`, "TagDescription_Delete"],
  ["GET", `${D}/{tagId}`, "TagDescription_Get"],
  ["HEAD", `${D}/{tagId}`, "TagDescription_GetEntityState"],
  ["PUT", `${D}/{tagId}`, "TagDescription_CreateOrUpdate"],
  ["GET", AT, "Tag_ListByApi"],
  ["DELETE", `${AT}/{tagId}`, "Tag_DetachFromApi"],
  ["GET", `${AT}/{tagId}`, "Tag_GetByApi"],
  ["HEAD", `${AT}/{tagId}`, "Tag_GetEntityStateByApi"],
  ["PUT", `${AT}/{tagId}`, "Tag_AssignToApi"],
  ["GET", PT, "Tag_ListByProduct"],
  ["DELETE", `${PT}/{tagId}`, "Tag_DetachFromProduct"],
  ["GET", `${PT}/{tagId}`, "Tag_GetByProduct"],
  ["HEAD", `${PT}/{tagId}`, "Tag_GetEntityStateByProduct"],
  ["PUT", `${PT}/{tagId}`, "Tag_AssignToProduct"],
  ["GET", ST, "Tag_ListByService"],
  ["DELETE", T, "Tag_Delete"],
  ["GET", T, "Tag_Get"],
  ["HEAD", T, "Tag_GetEntityState"],
  ["PATCH", T, "Tag_Update"],
  ["PUT", T, "Tag_CreateOrUpdate"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE = new Set([429, 502, 503, 504]);
const RESERVED = new Set(["authorization", "host", "content-length", "transfer-encoding", "connection"]);
const BAD_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CTRL = /[\u0000-\u001f\u007f]/;
const DOTS = /[.\u2024\u3002\uff0e]{2,}/;
const SEGMENT = /^[\w. -]{1,256}$/;
const FORMATS: Record<string, RegExp> = {
  subscriptionId: /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/,
  resourceGroupName: /^[0-9a-zA-Z._()-]{1,90}$/,
  serviceName: /^[a-zA-Z](?:[a-zA-Z0-9-]{0,48}[a-zA-Z0-9])?$/,
  operationId: /^[\w.:/*+-]{1,256}$/,
};

type ResponseType = "json" | "text" | "empty";

function header(value: string): string {
  if (CTRL.test(value)) {
    throw new Error("Invalid control or CRLF sequence in header value");
  }
  return value;
}

function segment(key: string, value: PathValue): string {
  const raw = String(value);
  if (CTRL.test(raw) || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  if (decoded !== raw || /[/\\]/.test(decoded) || DOTS.test(decoded)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  if (!(FORMATS[key] ?? SEGMENT).test(decoded)) {
    throw new Error(`Invalid path parameter format: ${key}`);
  }
  return encodeURIComponent(decoded);
}

function queryValue(key: string, value: QueryValue): string {
  const text = String(value);
  if (text.length > 4096 || CTRL.test(text)) {
    throw new Error(`Unsafe query parameter: ${key}`);
  }
  if ((key === "$top" || key === "$skip") && !/^\d{1,9}$/.test(text)) {
    throw new Error(`Invalid query parameter format: ${key}`);
  }
  return text;
}

function isIpLiteral(hostname: string): boolean {
  const bare = hostname.replace(/^\[/, "").replace(/\]$/, "");
  if (bare.includes(":")) {
    return true;
  }
  const parts = bare.split(".");
  return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

function parseBase(raw: string): URL {
  let base: URL;
  try {
    base = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Credentials are not allowed in the base URL");
  }
  if (base.search !== "" || base.hash !== "") {
    throw new Error("Query strings and fragments are not allowed in the base URL");
  }
  const host = base.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || isIpLiteral(host) || host.startsWith("0x")) {
    throw new Error("Blocked base URL host (SSRF)");
  }
  return base;
}

function assertSafeBody(body: unknown): void {
  if (body === null || typeof body !== "object") {
    return;
  }
  const queue: { value: unknown; depth: number }[] = [{ value: body, depth: 0 }];
  while (queue.length > 0) {
    const current = queue.pop();
    if (!current) {
      break;
    }
    if (current.depth > 16) {
      throw new Error("Request body nesting too deep");
    }
    const value = current.value;
    if (Array.isArray(value)) {
      for (const item of value) {
        queue.push({ value: item, depth: current.depth + 1 });
      }
      continue;
    }
    if (typeof value !== "object") {
      continue;
    }
    for (const key of Object.getOwnPropertyNames(value)) {
      if (BAD_KEYS.has(key)) {
        throw new Error(`Unsafe object key in request body: ${key}`);
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (descriptor && "value" in descriptor) {
        queue.push({ value: descriptor.value, depth: current.depth + 1 });
      }
    }
  }
}

function parseBody(text: string, ok: boolean, status: number, type: ResponseType): unknown {
  if (type === "empty" || text.length === 0) {
    return undefined;
  }
  if (type === "text") {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function listQuery(list: ListOptions): Record<string, QueryValue> {
  return { $filter: list.filter, $top: list.top, $skip: list.skip };
}

function ifMatch(value?: string): Record<string, string> | undefined {
  return value === undefined ? undefined : { "If-Match": value };
}

/** Typed client for the Azure API Management Tag service. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly gate: TokenGate | null;
  private lastToken: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.gate = typeof options.accessToken === "function" ? new TokenGate(options.accessToken) : null;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    params: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = parseBase(this.baseUrl);
    const path = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = Object.prototype.hasOwnProperty.call(params, key) ? params[key] : undefined;
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return segment(key, value);
    });
    if (path.includes("..") || path.includes("\\") || CTRL.test(path)) {
      throw new Error("Unsafe path template");
    }
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const key of Object.getOwnPropertyNames(query)) {
      if (BAD_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      const value = query[key];
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, queryValue(key, value));
      }
    }
    return url;
  }

  /** `GET .../operations/{operationId}/tags` — lists all tags associated with the operation. */
  tagListByOperation(
    params: OperationParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<TagCollection> {
    return this.req("GET", OT, params, options, listQuery(list));
  }

  /** `DELETE .../operations/{operationId}/tags/{tagId}` — detaches the tag from the operation. */
  tagDetachFromOperation(
    params: OperationTagParams,
    match: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.req("DELETE", `${OT}/{tagId}`, params, options, undefined, ifMatch(match), undefined, "empty");
  }

  /** `GET .../operations/{operationId}/tags/{tagId}` — gets the tag associated with the operation. */
  tagGetByOperation(params: OperationTagParams, options: RequestOptions = {}): Promise<TagContract> {
    return this.req("GET", `${OT}/{tagId}`, params, options);
  }

  /** `HEAD .../operations/{operationId}/tags/{tagId}` — entity state version of the operation tag. */
  tagGetEntityStateByOperation(
    params: OperationTagParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.req("HEAD", `${OT}/{tagId}`, params, options, undefined, undefined, undefined, "empty");
  }

  /** `PUT .../operations/{operationId}/tags/{tagId}` — assigns a tag to the operation. */
  tagAssignToOperation(
    params: OperationTagParams,
    match?: string,
    options: RequestOptions = {}
  ): Promise<TagContract> {
    return this.req("PUT", `${OT}/{tagId}`, params, options, undefined, ifMatch(match));
  }

  /** `GET .../apis/{apiId}/operationsByTags` — lists operations associated with tags. */
  operationListByTags(
    params: ApiParams,
    list: OperationByTagsListOptions = {},
    options: RequestOptions = {}
  ): Promise<TagResourceCollection> {
    return this.req("GET", `${A}/operationsByTags`, params, options, { ...listQuery(list), tags: list.tags });
  }

  /** `GET .../apis/{apiId}/tagDescriptions` — lists all tag descriptions in scope of the API. */
  tagDescriptionListByApi(
    params: ApiParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<TagDescriptionCollection> {
    return this.req("GET", D, params, options, listQuery(list));
  }

  /** `DELETE .../apis/{apiId}/tagDescriptions/{tagId}` — deletes a tag description for the API. */
  tagDescriptionDelete(
    params: ApiTagDescriptionParams,
    match: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.req("DELETE", `${D}/{tagId}`, params, options, undefined, ifMatch(match), undefined, "empty");
  }

  /** `GET .../apis/{apiId}/tagDescriptions/{tagId}` — gets a tag description of the API. */
  tagDescriptionGet(
    params: ApiTagDescriptionParams,
    options: RequestOptions = {}
  ): Promise<TagDescriptionContract> {
    return this.req("GET", `${D}/{tagId}`, params, options);
  }

  /** `HEAD .../apis/{apiId}/tagDescriptions/{tagId}` — entity state version of the tag description. */
  tagDescriptionGetEntityState(
    params: ApiTagDescriptionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.req("HEAD", `${D}/{tagId}`, params, options, undefined, undefined, undefined, "empty");
  }

  /** `PUT .../apis/{apiId}/tagDescriptions/{tagId}` — creates or updates a tag description. */
  tagDescriptionCreateOrUpdate(
    params: ApiTagDescriptionParams,
    body: TagDescriptionCreateParameters,
    match?: string,
    options: RequestOptions = {}
  ): Promise<TagDescriptionContract> {
    return this.req("PUT", `${D}/{tagId}`, params, options, undefined, ifMatch(match), body);
  }

  /** `GET .../apis/{apiId}/tags` — lists all tags associated with the API. */
  tagListByApi(
    params: ApiParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<TagCollection> {
    return this.req("GET", AT, params, options, listQuery(list));
  }

  /** `DELETE .../apis/{apiId}/tags/{tagId}` — detaches the tag from the API. */
  tagDetachFromApi(params: ApiTagParams, match: string, options: RequestOptions = {}): Promise<void> {
    return this.req("DELETE", `${AT}/{tagId}`, params, options, undefined, ifMatch(match), undefined, "empty");
  }

  /** `GET .../apis/{apiId}/tags/{tagId}` — gets the tag associated with the API. */
  tagGetByApi(params: ApiTagParams, options: RequestOptions = {}): Promise<TagContract> {
    return this.req("GET", `${AT}/{tagId}`, params, options);
  }

  /** `HEAD .../apis/{apiId}/tags/{tagId}` — entity state version of the API tag. */
  tagGetEntityStateByApi(params: ApiTagParams, options: RequestOptions = {}): Promise<void> {
    return this.req("HEAD", `${AT}/{tagId}`, params, options, undefined, undefined, undefined, "empty");
  }

  /** `PUT .../apis/{apiId}/tags/{tagId}` — assigns a tag to the API. */
  tagAssignToApi(params: ApiTagParams, match?: string, options: RequestOptions = {}): Promise<TagContract> {
    return this.req("PUT", `${AT}/{tagId}`, params, options, undefined, ifMatch(match));
  }

  /** `GET .../products/{productId}/tags` — lists all tags associated with the product. */
  tagListByProduct(
    params: ProductParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<TagCollection> {
    return this.req("GET", PT, params, options, listQuery(list));
  }

  /** `DELETE .../products/{productId}/tags/{tagId}` — detaches the tag from the product. */
  tagDetachFromProduct(
    params: ProductTagParams,
    match: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.req("DELETE", `${PT}/{tagId}`, params, options, undefined, ifMatch(match), undefined, "empty");
  }

  /** `GET .../products/{productId}/tags/{tagId}` — gets the tag associated with the product. */
  tagGetByProduct(params: ProductTagParams, options: RequestOptions = {}): Promise<TagContract> {
    return this.req("GET", `${PT}/{tagId}`, params, options);
  }

  /** `HEAD .../products/{productId}/tags/{tagId}` — entity state version of the product tag. */
  tagGetEntityStateByProduct(params: ProductTagParams, options: RequestOptions = {}): Promise<void> {
    return this.req("HEAD", `${PT}/{tagId}`, params, options, undefined, undefined, undefined, "empty");
  }

  /** `PUT .../products/{productId}/tags/{tagId}` — assigns a tag to the product. */
  tagAssignToProduct(
    params: ProductTagParams,
    match?: string,
    options: RequestOptions = {}
  ): Promise<TagContract> {
    return this.req("PUT", `${PT}/{tagId}`, params, options, undefined, ifMatch(match));
  }

  /** `GET .../service/{serviceName}/tags` — lists the tags defined within a service instance. */
  tagListByService(
    params: ServiceParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<TagCollection> {
    return this.req("GET", ST, params, options, listQuery(list));
  }

  /** `DELETE .../tags/{tagId}` — deletes a specific tag of the service instance. */
  tagDelete(params: TagParams, match: string, options: RequestOptions = {}): Promise<void> {
    return this.req("DELETE", T, params, options, undefined, ifMatch(match), undefined, "empty");
  }

  /** `GET .../tags/{tagId}` — gets the details of the tag specified by its identifier. */
  tagGet(params: TagParams, options: RequestOptions = {}): Promise<TagContract> {
    return this.req("GET", T, params, options);
  }

  /** `HEAD .../tags/{tagId}` — entity state version of the tag. */
  tagGetEntityState(params: TagParams, options: RequestOptions = {}): Promise<void> {
    return this.req("HEAD", T, params, options, undefined, undefined, undefined, "empty");
  }

  /** `PATCH .../tags/{tagId}` — updates the details of the tag. */
  tagUpdate(
    params: TagParams,
    body: TagCreateUpdateParameters,
    match: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.req("PATCH", T, params, options, undefined, ifMatch(match), body, "empty");
  }

  /** `PUT .../tags/{tagId}` — creates or updates a tag. */
  tagCreateOrUpdate(
    params: TagParams,
    body: TagCreateUpdateParameters,
    options: RequestOptions = {}
  ): Promise<TagContract> {
    return this.req("PUT", T, params, options, undefined, undefined, body);
  }

  private async token(): Promise<string | undefined> {
    const source = this.accessToken;
    let value: string | undefined;
    if (typeof source === "function") {
      value = this.gate ? await this.gate.current() : await source();
    } else {
      value = source;
    }
    this.lastToken = value;
    return value;
  }

  private async req<T>(
    method: string,
    template: string,
    params: object,
    options: RequestOptions = {},
    query?: Record<string, QueryValue>,
    headers?: Record<string, string>,
    body?: unknown,
    type: ResponseType = "json"
  ): Promise<T> {
    const url = this.buildUrl(template, params as Record<string, PathValue>, {
      ...(query ?? {}),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    if (body !== undefined) {
      assertSafeBody(body);
    }
    const aborted = (): Error => new Error(this.redact(`Request aborted: ${method} ${template}`));
    let last: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw aborted();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const out = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (RESERVED.has(key.toLowerCase())) {
            throw new Error(`Reserved header cannot be overridden: ${key}`);
          }
          out.set(key, header(value));
        }
        out.set("Accept", type === "json" ? "application/json" : "*/*");
        for (const [key, value] of Object.entries(headers ?? {})) {
          out.set(key, header(value));
        }
        const token = await this.token();
        if (token) {
          out.set("Authorization", header(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          out.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, {
          method,
          headers: out,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status, type);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.delay(response, attempt));
          continue;
        }
        if (response.status === 401) {
          this.gate?.invalidate();
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${template}`),
          response.status,
          redactDeep(parsed, this.lastToken)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw aborted();
        }
        last = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          error.message = this.redact(error.message);
          throw error;
        }
        throw new Error(this.redact(`Request failed: ${method} ${template}`));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }

    if (last instanceof Error) {
      last.message = this.redact(last.message);
      throw last;
    }
    throw new Error(this.redact(`Request failed: ${method} ${template}`));
  }

  private redact(message: string): string {
    return redactText(message, this.lastToken);
  }

  private delay(response: Response, attempt: number): number {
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
