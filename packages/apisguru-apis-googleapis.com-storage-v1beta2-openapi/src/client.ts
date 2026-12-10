/**
 * Zero-dependency TypeScript SDK for the Google Cloud Storage JSON API v1beta2.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-googleapis.com-storage-v1beta2-openapi.json`.
 */
import type {
  Bucket,
  BucketAccessControl,
  BucketAccessControls,
  BucketMetadataConditions,
  Buckets,
  Channel,
  ComposeRequest,
  CopySourceConditions,
  ListOptions,
  ObjectAccessControl,
  ObjectAccessControls,
  ObjectConditions,
  ObjectListOptions,
  Objects,
  StandardQuery,
  StorageObject,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link StorageClient}. */
export interface StorageClientOptions {
  /** API root, defaults to `https://storage.googleapis.com/storage/v1beta2`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link StorageClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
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

/** A scalar value accepted in the query string. */
export type QueryValue = string | number | boolean;

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, QueryValue | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class StorageApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "StorageApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://storage.googleapis.com/storage/v1beta2";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("\\") || raw.split("/").includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, QueryValue | undefined>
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof StorageApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Keeps only defined scalar entries so optional parameters never reach the
 * wire and nested request objects never leak into the query string.
 */
function compact(input: object | undefined): Record<string, QueryValue> | undefined {
  if (!input) {
    return undefined;
  }
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/** Standard query parameters supported by every operation. */
export interface CallOptions extends StandardQuery {
  /** Per-call abort signal. */
  signal?: AbortSignal;
}

/** Typed client for the Google Cloud Storage JSON API v1beta2. */
export class StorageClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: StorageClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof StorageApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || typeof opts.body === "string") {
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
      if (response.ok) {
        return parsed as T;
      }
      const error = new StorageApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- buckets ------------------------------------------------------------

  /** `GET /b` - Retrieves a list of buckets for a given project. */
  listBuckets(project: string, opts: ListOptions & CallOptions = {}): Promise<Buckets> {
    return this.request<Buckets>("GET", "/b", { query: { ...compact(opts), project } });
  }

  /** `POST /b` - Creates a new bucket. */
  insertBucket(
    project: string,
    body: Bucket,
    opts: { projection?: "full" | "noAcl" } & CallOptions = {}
  ): Promise<Bucket> {
    return this.request<Bucket>("POST", "/b", { query: { ...compact(opts), project }, body });
  }

  /** `DELETE /b/{bucket}` - Permanently deletes an empty bucket. */
  async deleteBucket(bucket: string, opts: BucketMetadataConditions & CallOptions = {}): Promise<void> {
    await this.request<void>("DELETE", "/b/{bucket}", {
      pathParams: { bucket },
      query: compact(opts),
    });
  }

  /** `GET /b/{bucket}` - Returns metadata for the specified bucket. */
  getBucket(
    bucket: string,
    opts: BucketMetadataConditions & { projection?: "full" | "noAcl" } & CallOptions = {}
  ): Promise<Bucket> {
    return this.request<Bucket>("GET", "/b/{bucket}", { pathParams: { bucket }, query: compact(opts) });
  }

  /** `PATCH /b/{bucket}` - Updates a bucket (patch semantics). */
  patchBucket(
    bucket: string,
    body: Bucket,
    opts: BucketMetadataConditions & { projection?: "full" | "noAcl" } & CallOptions = {}
  ): Promise<Bucket> {
    return this.request<Bucket>("PATCH", "/b/{bucket}", {
      pathParams: { bucket },
      query: compact(opts),
      body,
    });
  }

  /** `PUT /b/{bucket}` - Updates a bucket. */
  updateBucket(
    bucket: string,
    body: Bucket,
    opts: BucketMetadataConditions & { projection?: "full" | "noAcl" } & CallOptions = {}
  ): Promise<Bucket> {
    return this.request<Bucket>("PUT", "/b/{bucket}", {
      pathParams: { bucket },
      query: compact(opts),
      body,
    });
  }

  // ---- bucket ACLs --------------------------------------------------------

  /** `GET /b/{bucket}/acl` - Retrieves ACL entries on the specified bucket. */
  listBucketAcls(bucket: string, opts: CallOptions = {}): Promise<BucketAccessControls> {
    return this.request<BucketAccessControls>("GET", "/b/{bucket}/acl", {
      pathParams: { bucket },
      query: compact(opts),
    });
  }

  /** `POST /b/{bucket}/acl` - Creates a new ACL entry on the specified bucket. */
  insertBucketAcl(bucket: string, body: BucketAccessControl, opts: CallOptions = {}): Promise<BucketAccessControl> {
    return this.request<BucketAccessControl>("POST", "/b/{bucket}/acl", {
      pathParams: { bucket },
      query: compact(opts),
      body,
    });
  }

  /** `DELETE /b/{bucket}/acl/{entity}` - Permanently deletes the ACL entry for an entity on a bucket. */
  async deleteBucketAcl(bucket: string, entity: string, opts: CallOptions = {}): Promise<void> {
    await this.request<void>("DELETE", "/b/{bucket}/acl/{entity}", {
      pathParams: { bucket, entity },
      query: compact(opts),
    });
  }

  /** `GET /b/{bucket}/acl/{entity}` - Returns the ACL entry for an entity on a bucket. */
  getBucketAcl(bucket: string, entity: string, opts: CallOptions = {}): Promise<BucketAccessControl> {
    return this.request<BucketAccessControl>("GET", "/b/{bucket}/acl/{entity}", {
      pathParams: { bucket, entity },
      query: compact(opts),
    });
  }

  /** `PATCH /b/{bucket}/acl/{entity}` - Updates an ACL entry on a bucket (patch semantics). */
  patchBucketAcl(
    bucket: string,
    entity: string,
    body: BucketAccessControl,
    opts: CallOptions = {}
  ): Promise<BucketAccessControl> {
    return this.request<BucketAccessControl>("PATCH", "/b/{bucket}/acl/{entity}", {
      pathParams: { bucket, entity },
      query: compact(opts),
      body,
    });
  }

  /** `PUT /b/{bucket}/acl/{entity}` - Updates an ACL entry on a bucket. */
  updateBucketAcl(
    bucket: string,
    entity: string,
    body: BucketAccessControl,
    opts: CallOptions = {}
  ): Promise<BucketAccessControl> {
    return this.request<BucketAccessControl>("PUT", "/b/{bucket}/acl/{entity}", {
      pathParams: { bucket, entity },
      query: compact(opts),
      body,
    });
  }

  // ---- default object ACLs -----------------------------------------------

  /** `GET /b/{bucket}/defaultObjectAcl` - Retrieves default object ACL entries on a bucket. */
  listDefaultObjectAcls(
    bucket: string,
    opts: BucketMetadataConditions & CallOptions = {}
  ): Promise<ObjectAccessControls> {
    return this.request<ObjectAccessControls>("GET", "/b/{bucket}/defaultObjectAcl", {
      pathParams: { bucket },
      query: compact(opts),
    });
  }

  /** `POST /b/{bucket}/defaultObjectAcl` - Creates a default object ACL entry on a bucket. */
  insertDefaultObjectAcl(
    bucket: string,
    body: ObjectAccessControl,
    opts: CallOptions = {}
  ): Promise<ObjectAccessControl> {
    return this.request<ObjectAccessControl>("POST", "/b/{bucket}/defaultObjectAcl", {
      pathParams: { bucket },
      query: compact(opts),
      body,
    });
  }

  /** `DELETE /b/{bucket}/defaultObjectAcl/{entity}` - Deletes a default object ACL entry. */
  async deleteDefaultObjectAcl(bucket: string, entity: string, opts: CallOptions = {}): Promise<void> {
    await this.request<void>("DELETE", "/b/{bucket}/defaultObjectAcl/{entity}", {
      pathParams: { bucket, entity },
      query: compact(opts),
    });
  }

  /** `GET /b/{bucket}/defaultObjectAcl/{entity}` - Returns a default object ACL entry. */
  getDefaultObjectAcl(bucket: string, entity: string, opts: CallOptions = {}): Promise<ObjectAccessControl> {
    return this.request<ObjectAccessControl>("GET", "/b/{bucket}/defaultObjectAcl/{entity}", {
      pathParams: { bucket, entity },
      query: compact(opts),
    });
  }

  /** `PATCH /b/{bucket}/defaultObjectAcl/{entity}` - Updates a default object ACL entry (patch). */
  patchDefaultObjectAcl(
    bucket: string,
    entity: string,
    body: ObjectAccessControl,
    opts: CallOptions = {}
  ): Promise<ObjectAccessControl> {
    return this.request<ObjectAccessControl>("PATCH", "/b/{bucket}/defaultObjectAcl/{entity}", {
      pathParams: { bucket, entity },
      query: compact(opts),
      body,
    });
  }

  /** `PUT /b/{bucket}/defaultObjectAcl/{entity}` - Updates a default object ACL entry. */
  updateDefaultObjectAcl(
    bucket: string,
    entity: string,
    body: ObjectAccessControl,
    opts: CallOptions = {}
  ): Promise<ObjectAccessControl> {
    return this.request<ObjectAccessControl>("PUT", "/b/{bucket}/defaultObjectAcl/{entity}", {
      pathParams: { bucket, entity },
      query: compact(opts),
      body,
    });
  }

  // ---- objects ------------------------------------------------------------

  /** `GET /b/{bucket}/o` - Retrieves a list of objects matching the criteria. */
  listObjects(bucket: string, opts: ObjectListOptions & CallOptions = {}): Promise<Objects> {
    return this.request<Objects>("GET", "/b/{bucket}/o", { pathParams: { bucket }, query: compact(opts) });
  }

  /** `POST /b/{bucket}/o` - Stores new data blobs and associated metadata. */
  insertObject(
    bucket: string,
    body: StorageObject,
    opts: ObjectConditions & { name?: string; projection?: "full" | "noAcl" } & CallOptions = {}
  ): Promise<StorageObject> {
    return this.request<StorageObject>("POST", "/b/{bucket}/o", {
      pathParams: { bucket },
      query: compact(opts),
      body,
    });
  }

  /** `POST /b/{bucket}/o/watch` - Watch for changes on all objects in a bucket. */
  watchAllObjects(bucket: string, body: Channel, opts: ObjectListOptions & CallOptions = {}): Promise<Channel> {
    return this.request<Channel>("POST", "/b/{bucket}/o/watch", {
      pathParams: { bucket },
      query: compact(opts),
      body,
    });
  }

  /** `DELETE /b/{bucket}/o/{object}` - Deletes data blobs and associated metadata. */
  async deleteObject(bucket: string, object: string, opts: ObjectConditions & CallOptions = {}): Promise<void> {
    await this.request<void>("DELETE", "/b/{bucket}/o/{object}", {
      pathParams: { bucket, object },
      query: compact(opts),
    });
  }

  /** `GET /b/{bucket}/o/{object}` - Retrieves objects or their associated metadata. */
  getObject(
    bucket: string,
    object: string,
    opts: ObjectConditions & { projection?: "full" | "noAcl" } & CallOptions = {}
  ): Promise<StorageObject> {
    return this.request<StorageObject>("GET", "/b/{bucket}/o/{object}", {
      pathParams: { bucket, object },
      query: compact(opts),
    });
  }

  /** `PATCH /b/{bucket}/o/{object}` - Updates a data blob's associated metadata (patch). */
  patchObject(
    bucket: string,
    object: string,
    body: StorageObject,
    opts: ObjectConditions & { projection?: "full" | "noAcl" } & CallOptions = {}
  ): Promise<StorageObject> {
    return this.request<StorageObject>("PATCH", "/b/{bucket}/o/{object}", {
      pathParams: { bucket, object },
      query: compact(opts),
      body,
    });
  }

  /** `PUT /b/{bucket}/o/{object}` - Updates a data blob's associated metadata. */
  updateObject(
    bucket: string,
    object: string,
    body: StorageObject,
    opts: ObjectConditions & { projection?: "full" | "noAcl" } & CallOptions = {}
  ): Promise<StorageObject> {
    return this.request<StorageObject>("PUT", "/b/{bucket}/o/{object}", {
      pathParams: { bucket, object },
      query: compact(opts),
      body,
    });
  }

  /** `GET /b/{bucket}/o/{object}/acl` - Retrieves ACL entries on the specified object. */
  listObjectAcls(
    bucket: string,
    object: string,
    opts: { generation?: string } & CallOptions = {}
  ): Promise<ObjectAccessControls> {
    return this.request<ObjectAccessControls>("GET", "/b/{bucket}/o/{object}/acl", {
      pathParams: { bucket, object },
      query: compact(opts),
    });
  }

  /** `POST /b/{bucket}/o/{object}/acl` - Creates a new ACL entry on the specified object. */
  insertObjectAcl(
    bucket: string,
    object: string,
    body: ObjectAccessControl,
    opts: { generation?: string } & CallOptions = {}
  ): Promise<ObjectAccessControl> {
    return this.request<ObjectAccessControl>("POST", "/b/{bucket}/o/{object}/acl", {
      pathParams: { bucket, object },
      query: compact(opts),
      body,
    });
  }

  /** `DELETE /b/{bucket}/o/{object}/acl/{entity}` - Deletes an object ACL entry. */
  async deleteObjectAcl(
    bucket: string,
    object: string,
    entity: string,
    opts: { generation?: string } & CallOptions = {}
  ): Promise<void> {
    await this.request<void>("DELETE", "/b/{bucket}/o/{object}/acl/{entity}", {
      pathParams: { bucket, object, entity },
      query: compact(opts),
    });
  }

  /** `GET /b/{bucket}/o/{object}/acl/{entity}` - Returns an object ACL entry. */
  getObjectAcl(
    bucket: string,
    object: string,
    entity: string,
    opts: { generation?: string } & CallOptions = {}
  ): Promise<ObjectAccessControl> {
    return this.request<ObjectAccessControl>("GET", "/b/{bucket}/o/{object}/acl/{entity}", {
      pathParams: { bucket, object, entity },
      query: compact(opts),
    });
  }

  /** `PATCH /b/{bucket}/o/{object}/acl/{entity}` - Updates an object ACL entry (patch). */
  patchObjectAcl(
    bucket: string,
    object: string,
    entity: string,
    body: ObjectAccessControl,
    opts: { generation?: string } & CallOptions = {}
  ): Promise<ObjectAccessControl> {
    return this.request<ObjectAccessControl>("PATCH", "/b/{bucket}/o/{object}/acl/{entity}", {
      pathParams: { bucket, object, entity },
      query: compact(opts),
      body,
    });
  }

  /** `PUT /b/{bucket}/o/{object}/acl/{entity}` - Updates an object ACL entry. */
  updateObjectAcl(
    bucket: string,
    object: string,
    entity: string,
    body: ObjectAccessControl,
    opts: { generation?: string } & CallOptions = {}
  ): Promise<ObjectAccessControl> {
    return this.request<ObjectAccessControl>("PUT", "/b/{bucket}/o/{object}/acl/{entity}", {
      pathParams: { bucket, object, entity },
      query: compact(opts),
      body,
    });
  }

  /** `POST /b/{destinationBucket}/o/{destinationObject}/compose` - Concatenates objects into a new object. */
  composeObject(
    destinationBucket: string,
    destinationObject: string,
    body: ComposeRequest,
    opts: { ifGenerationMatch?: string; ifMetagenerationMatch?: string } & CallOptions = {}
  ): Promise<StorageObject> {
    return this.request<StorageObject>("POST", "/b/{destinationBucket}/o/{destinationObject}/compose", {
      pathParams: { destinationBucket, destinationObject },
      query: compact(opts),
      body,
    });
  }

  /** `POST /b/{sourceBucket}/o/{sourceObject}/copyTo/b/{destinationBucket}/o/{destinationObject}` - Copies an object. */
  copyObject(
    sourceBucket: string,
    sourceObject: string,
    destinationBucket: string,
    destinationObject: string,
    body: StorageObject,
    opts: ObjectConditions & CopySourceConditions & { projection?: "full" | "noAcl" } & CallOptions = {}
  ): Promise<StorageObject> {
    return this.request<StorageObject>(
      "POST",
      "/b/{sourceBucket}/o/{sourceObject}/copyTo/b/{destinationBucket}/o/{destinationObject}",
      {
        pathParams: { sourceBucket, sourceObject, destinationBucket, destinationObject },
        query: compact(opts),
        body,
      }
    );
  }

  /** `POST /channels/stop` - Stop watching resources through this channel. */
  async stopChannel(body: Channel, opts: CallOptions = {}): Promise<void> {
    await this.request<void>("POST", "/channels/stop", { query: compact(opts), body });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/b", operationId: "storage.buckets.list" },
  { method: "POST", path: "/b", operationId: "storage.buckets.insert" },
  { method: "DELETE", path: "/b/{bucket}", operationId: "storage.buckets.delete" },
  { method: "GET", path: "/b/{bucket}", operationId: "storage.buckets.get" },
  { method: "PATCH", path: "/b/{bucket}", operationId: "storage.buckets.patch" },
  { method: "PUT", path: "/b/{bucket}", operationId: "storage.buckets.update" },
  { method: "GET", path: "/b/{bucket}/acl", operationId: "storage.bucketAccessControls.list" },
  { method: "POST", path: "/b/{bucket}/acl", operationId: "storage.bucketAccessControls.insert" },
  { method: "DELETE", path: "/b/{bucket}/acl/{entity}", operationId: "storage.bucketAccessControls.delete" },
  { method: "GET", path: "/b/{bucket}/acl/{entity}", operationId: "storage.bucketAccessControls.get" },
  { method: "PATCH", path: "/b/{bucket}/acl/{entity}", operationId: "storage.bucketAccessControls.patch" },
  { method: "PUT", path: "/b/{bucket}/acl/{entity}", operationId: "storage.bucketAccessControls.update" },
  { method: "GET", path: "/b/{bucket}/defaultObjectAcl", operationId: "storage.defaultObjectAccessControls.list" },
  { method: "POST", path: "/b/{bucket}/defaultObjectAcl", operationId: "storage.defaultObjectAccessControls.insert" },
  {
    method: "DELETE",
    path: "/b/{bucket}/defaultObjectAcl/{entity}",
    operationId: "storage.defaultObjectAccessControls.delete",
  },
  {
    method: "GET",
    path: "/b/{bucket}/defaultObjectAcl/{entity}",
    operationId: "storage.defaultObjectAccessControls.get",
  },
  {
    method: "PATCH",
    path: "/b/{bucket}/defaultObjectAcl/{entity}",
    operationId: "storage.defaultObjectAccessControls.patch",
  },
  {
    method: "PUT",
    path: "/b/{bucket}/defaultObjectAcl/{entity}",
    operationId: "storage.defaultObjectAccessControls.update",
  },
  { method: "GET", path: "/b/{bucket}/o", operationId: "storage.objects.list" },
  { method: "POST", path: "/b/{bucket}/o", operationId: "storage.objects.insert" },
  { method: "POST", path: "/b/{bucket}/o/watch", operationId: "storage.objects.watchAll" },
  { method: "DELETE", path: "/b/{bucket}/o/{object}", operationId: "storage.objects.delete" },
  { method: "GET", path: "/b/{bucket}/o/{object}", operationId: "storage.objects.get" },
  { method: "PATCH", path: "/b/{bucket}/o/{object}", operationId: "storage.objects.patch" },
  { method: "PUT", path: "/b/{bucket}/o/{object}", operationId: "storage.objects.update" },
  { method: "GET", path: "/b/{bucket}/o/{object}/acl", operationId: "storage.objectAccessControls.list" },
  { method: "POST", path: "/b/{bucket}/o/{object}/acl", operationId: "storage.objectAccessControls.insert" },
  {
    method: "DELETE",
    path: "/b/{bucket}/o/{object}/acl/{entity}",
    operationId: "storage.objectAccessControls.delete",
  },
  { method: "GET", path: "/b/{bucket}/o/{object}/acl/{entity}", operationId: "storage.objectAccessControls.get" },
  { method: "PATCH", path: "/b/{bucket}/o/{object}/acl/{entity}", operationId: "storage.objectAccessControls.patch" },
  { method: "PUT", path: "/b/{bucket}/o/{object}/acl/{entity}", operationId: "storage.objectAccessControls.update" },
  {
    method: "POST",
    path: "/b/{destinationBucket}/o/{destinationObject}/compose",
    operationId: "storage.objects.compose",
  },
  {
    method: "POST",
    path: "/b/{sourceBucket}/o/{sourceObject}/copyTo/b/{destinationBucket}/o/{destinationObject}",
    operationId: "storage.objects.copy",
  },
  { method: "POST", path: "/channels/stop", operationId: "storage.channels.stop" },
];
