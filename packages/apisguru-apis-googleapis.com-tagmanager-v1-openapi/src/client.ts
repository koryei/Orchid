/**
 * Zero-dependency TypeScript SDK for the Google Tag Manager API v1
 * (`apisguru-apis-googleapis.com-tagmanager-v1-openapi`).
 *
 * Every operation lives in one compact row of {@link ROUTES}; a single generic
 * request function dispatches them. Uses only Web Standards: `fetch`, `URL`,
 * `Headers` and `AbortController`.
 */
import { ROUTES, type Route } from "./endpoints";
import type {
  Account,
  ClientOptions,
  CommonQuery,
  Container,
  ContainerVersion,
  CreateContainerVersionRequestVersionOptions,
  CreateContainerVersionResponse,
  EndpointSpec,
  Environment,
  FetchLike,
  Folder,
  FolderEntities,
  ListAccountUsersResponse,
  ListAccountsResponse,
  ListContainerVersionsResponse,
  ListContainersResponse,
  ListEnvironmentsResponse,
  ListFoldersResponse,
  ListTagsResponse,
  ListTriggersResponse,
  ListVariablesResponse,
  PublishContainerVersionResponse,
  QueryValue,
  RequestOptions,
  Tag,
  Trigger,
  UserAccess,
  Variable,
} from "./types";

export type * from "./types";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
const RETRYABLE = [429, 502, 503, 504];

function sanitize(value: string): string {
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

/** Typed method surface of {@link OrchidClient}, installed from the route table. */
export interface OrchidMethods {
  accountsList(params?: CommonQuery, options?: RequestOptions): Promise<ListAccountsResponse>;
  accountsGet(accountId: string, params?: CommonQuery, options?: RequestOptions): Promise<Account>;
  accountsUpdate(
    accountId: string,
    body: Account,
    params?: CommonQuery & { fingerprint?: string },
    options?: RequestOptions
  ): Promise<Account>;
  containersList(accountId: string, params?: CommonQuery, options?: RequestOptions): Promise<ListContainersResponse>;
  containersCreate(
    accountId: string,
    body: Container,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<Container>;
  containersDelete(
    accountId: string,
    containerId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<void>;
  containersGet(
    accountId: string,
    containerId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<Container>;
  containersUpdate(
    accountId: string,
    containerId: string,
    body: Container,
    params?: CommonQuery & { fingerprint?: string },
    options?: RequestOptions
  ): Promise<Container>;
  environmentsList(
    accountId: string,
    containerId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<ListEnvironmentsResponse>;
  environmentsCreate(
    accountId: string,
    containerId: string,
    body: Environment,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<Environment>;
  environmentsDelete(
    accountId: string,
    containerId: string,
    environmentId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<void>;
  environmentsGet(
    accountId: string,
    containerId: string,
    environmentId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<Environment>;
  environmentsUpdate(
    accountId: string,
    containerId: string,
    environmentId: string,
    body: Environment,
    params?: CommonQuery & { fingerprint?: string },
    options?: RequestOptions
  ): Promise<Environment>;
  foldersList(
    accountId: string,
    containerId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<ListFoldersResponse>;
  foldersCreate(
    accountId: string,
    containerId: string,
    body: Folder,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<Folder>;
  foldersDelete(
    accountId: string,
    containerId: string,
    folderId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<void>;
  foldersGet(
    accountId: string,
    containerId: string,
    folderId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<Folder>;
  foldersUpdate(
    accountId: string,
    containerId: string,
    folderId: string,
    body: Folder,
    params?: CommonQuery & { fingerprint?: string },
    options?: RequestOptions
  ): Promise<Folder>;
  folderEntitiesList(
    accountId: string,
    containerId: string,
    folderId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<FolderEntities>;
  moveFoldersUpdate(
    accountId: string,
    containerId: string,
    folderId: string,
    body: Folder,
    params?: CommonQuery & { tagId?: readonly string[]; triggerId?: readonly string[]; variableId?: readonly string[] },
    options?: RequestOptions
  ): Promise<void>;
  reauthorizeEnvironmentsUpdate(
    accountId: string,
    containerId: string,
    environmentId: string,
    body: Environment,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<Environment>;
  tagsList(accountId: string, containerId: string, params?: CommonQuery, options?: RequestOptions): Promise<ListTagsResponse>;
  tagsCreate(accountId: string, containerId: string, body: Tag, params?: CommonQuery, options?: RequestOptions): Promise<Tag>;
  tagsDelete(accountId: string, containerId: string, tagId: string, params?: CommonQuery, options?: RequestOptions): Promise<void>;
  tagsGet(accountId: string, containerId: string, tagId: string, params?: CommonQuery, options?: RequestOptions): Promise<Tag>;
  tagsUpdate(
    accountId: string,
    containerId: string,
    tagId: string,
    body: Tag,
    params?: CommonQuery & { fingerprint?: string },
    options?: RequestOptions
  ): Promise<Tag>;
  triggersList(
    accountId: string,
    containerId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<ListTriggersResponse>;
  triggersCreate(
    accountId: string,
    containerId: string,
    body: Trigger,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<Trigger>;
  triggersDelete(
    accountId: string,
    containerId: string,
    triggerId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<void>;
  triggersGet(
    accountId: string,
    containerId: string,
    triggerId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<Trigger>;
  triggersUpdate(
    accountId: string,
    containerId: string,
    triggerId: string,
    body: Trigger,
    params?: CommonQuery & { fingerprint?: string },
    options?: RequestOptions
  ): Promise<Trigger>;
  variablesList(
    accountId: string,
    containerId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<ListVariablesResponse>;
  variablesCreate(
    accountId: string,
    containerId: string,
    body: Variable,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<Variable>;
  variablesDelete(
    accountId: string,
    containerId: string,
    variableId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<void>;
  variablesGet(
    accountId: string,
    containerId: string,
    variableId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<Variable>;
  variablesUpdate(
    accountId: string,
    containerId: string,
    variableId: string,
    body: Variable,
    params?: CommonQuery & { fingerprint?: string },
    options?: RequestOptions
  ): Promise<Variable>;
  versionsList(
    accountId: string,
    containerId: string,
    params?: CommonQuery & { headers?: boolean; includeDeleted?: boolean },
    options?: RequestOptions
  ): Promise<ListContainerVersionsResponse>;
  versionsCreate(
    accountId: string,
    containerId: string,
    body: CreateContainerVersionRequestVersionOptions,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<CreateContainerVersionResponse>;
  versionsDelete(
    accountId: string,
    containerId: string,
    containerVersionId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<void>;
  versionsGet(
    accountId: string,
    containerId: string,
    containerVersionId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<ContainerVersion>;
  versionsUpdate(
    accountId: string,
    containerId: string,
    containerVersionId: string,
    body: ContainerVersion,
    params?: CommonQuery & { fingerprint?: string },
    options?: RequestOptions
  ): Promise<ContainerVersion>;
  versionsPublish(
    accountId: string,
    containerId: string,
    containerVersionId: string,
    params?: CommonQuery & { fingerprint?: string },
    options?: RequestOptions
  ): Promise<PublishContainerVersionResponse>;
  versionsRestore(
    accountId: string,
    containerId: string,
    containerVersionId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<ContainerVersion>;
  versionsUndelete(
    accountId: string,
    containerId: string,
    containerVersionId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<ContainerVersion>;
  permissionsList(accountId: string, params?: CommonQuery, options?: RequestOptions): Promise<ListAccountUsersResponse>;
  permissionsCreate(
    accountId: string,
    body: UserAccess,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<UserAccess>;
  permissionsDelete(
    accountId: string,
    permissionId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<void>;
  permissionsGet(
    accountId: string,
    permissionId: string,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<UserAccess>;
  permissionsUpdate(
    accountId: string,
    permissionId: string,
    body: UserAccess,
    params?: CommonQuery,
    options?: RequestOptions
  ): Promise<UserAccess>;
}

/** Runtime shape of one table-driven method. */
type Dispatch = (...args: unknown[]) => Promise<unknown>;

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
  private readonly headers: Record<string, string>;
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
    const self = this as unknown as Record<string, Dispatch>;
    for (const row of ROUTES) {
      const [method, template, , name, hasBody] = row;
      self[name] = (...args: unknown[]) => this.dispatch(method, template, hasBody === 1, args);
    }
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

  /** Split positional arguments into path values, body, query params and options. */
  private dispatch(method: string, template: string, hasBody: boolean, args: unknown[]): Promise<unknown> {
    const values: Record<string, string> = {};
    let index = 0;
    for (const token of template.match(/\{[^}]+\}/g) ?? []) {
      values[token.slice(1, -1)] = args[index] as string;
      index += 1;
    }
    const body = hasBody ? args[index++] : undefined;
    const params = (args[index++] ?? {}) as Record<string, QueryValue | readonly string[]>;
    const options = (args[index] ?? {}) as RequestOptions;
    return this.call(method, template, values, toQuery(params), body, options);
  }

  private async call(
    method: string,
    template: string,
    values: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<unknown> {
    const path = expandPath(template, values);
    const finalQuery: Record<string, QueryValue> = { ...query };
    if (this.apiKey !== undefined && finalQuery.key === undefined) {
      finalQuery.key = this.apiKey;
    }
    const url = this.buildUrl(path, finalQuery);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitize(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitize(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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

/** Method surface merged onto {@link OrchidClient} from the route table. */
export interface OrchidClient extends OrchidMethods {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export { ROUTES, type Route };
