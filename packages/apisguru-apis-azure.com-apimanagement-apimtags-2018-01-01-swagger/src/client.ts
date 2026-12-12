/**
 * Zero-dependency TypeScript SDK for the Azure API Management Tag service.
 * Web Standards only (`fetch`, `URL`, `Headers`, `AbortController`), every
 * untrusted value validated before it can reach the network.
 */
import { TokenGate, redactDeep, redactText } from "./security";
import { PATHS, ROUTES } from "./routes";
import {
  ApiError,
  type ApiParams,
  type ApiTagDescriptionParams,
  type ApiTagParams,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type ListOptions,
  type OperationByTagsListOptions,
  type OperationParams,
  type OperationTagParams,
  type PathValue,
  type ProductParams,
  type ProductTagParams,
  type QueryValue,
  type RequestOptions,
  type ServiceParams,
  type TagCollection,
  type TagContract,
  type TagCreateUpdateParameters,
  type TagDescriptionCollection,
  type TagDescriptionContract,
  type TagDescriptionCreateParameters,
  type TagParams,
  type TagResourceCollection,
} from "./types";
import { buildUrl, header, resolveBase, type ResolvedBase } from "./url";

export * from "./types";

const {
  apiTags: AT,
  operationTags: OT,
  productTags: PT,
  serviceTags: ST,
  tag: T,
  tagDescriptions: D,
  operationsByTags: OPERATIONS_BY_TAGS,
} = PATHS;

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

type ResponseType = "json" | "text" | "empty";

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
  private readonly resolved: ResolvedBase;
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
    this.resolved = resolveBase(this.baseUrl);
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    params: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    return buildUrl(this.resolved, template, params, query);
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
    return this.req("GET", OPERATIONS_BY_TAGS, params, options, {
      $filter: list.filter,
      $top: list.top,
      $skip: list.skip,
      tags: list.tags,
    });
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
    const merged: Record<string, QueryValue> = query ? { ...query } : {};
    merged["api-version"] = options.apiVersion ?? this.apiVersion;
    const url = this.buildUrl(template, params as Record<string, PathValue>, merged);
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

/** The Tag service path templates, shared with the MCP tool catalogue. */
export { PATHS } from "./routes";
