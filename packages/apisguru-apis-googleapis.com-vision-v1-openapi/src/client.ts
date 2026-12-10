/**
 * Zero-dependency TypeScript SDK for Google Cloud Vision API v1
 * (`apisguru-apis-googleapis.com-vision-v1-openapi`).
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
  { method: "POST", path: "/v1/files:annotate", operationId: "vision.files.annotate" },
  { method: "POST", path: "/v1/files:asyncBatchAnnotate", operationId: "vision.files.asyncBatchAnnotate" },
  { method: "POST", path: "/v1/images:annotate", operationId: "vision.images.annotate" },
  { method: "POST", path: "/v1/images:asyncBatchAnnotate", operationId: "vision.images.asyncBatchAnnotate" },
  { method: "DELETE", path: "/v1/{name}", operationId: "vision.projects.locations.productSets.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "vision.projects.operations.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "vision.projects.locations.productSets.patch" },
  { method: "GET", path: "/v1/{name}/products", operationId: "vision.projects.locations.productSets.products.list" },
  { method: "POST", path: "/v1/{name}:addProduct", operationId: "vision.projects.locations.productSets.addProduct" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "vision.operations.cancel" },
  { method: "POST", path: "/v1/{name}:removeProduct", operationId: "vision.projects.locations.productSets.removeProduct" },
  { method: "POST", path: "/v1/{parent}/files:annotate", operationId: "vision.projects.locations.files.annotate" },
  { method: "POST", path: "/v1/{parent}/files:asyncBatchAnnotate", operationId: "vision.projects.locations.files.asyncBatchAnnotate" },
  { method: "POST", path: "/v1/{parent}/images:annotate", operationId: "vision.projects.locations.images.annotate" },
  { method: "POST", path: "/v1/{parent}/images:asyncBatchAnnotate", operationId: "vision.projects.locations.images.asyncBatchAnnotate" },
  { method: "GET", path: "/v1/{parent}/productSets", operationId: "vision.projects.locations.productSets.list" },
  { method: "POST", path: "/v1/{parent}/productSets", operationId: "vision.projects.locations.productSets.create" },
  { method: "POST", path: "/v1/{parent}/productSets:import", operationId: "vision.projects.locations.productSets.import" },
  { method: "GET", path: "/v1/{parent}/products", operationId: "vision.projects.locations.products.list" },
  { method: "POST", path: "/v1/{parent}/products", operationId: "vision.projects.locations.products.create" },
  { method: "POST", path: "/v1/{parent}/products:purge", operationId: "vision.projects.locations.products.purge" },
  { method: "GET", path: "/v1/{parent}/referenceImages", operationId: "vision.projects.locations.products.referenceImages.list" },
  { method: "POST", path: "/v1/{parent}/referenceImages", operationId: "vision.projects.locations.products.referenceImages.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Bag of query-string parameters keyed by their camelCase name. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Arbitrary JSON payload exchanged with the API. */
export type Json = Record<string, unknown>;

/** Google-standard query parameters accepted by every operation. */
export type CommonQuery = {
  /** V1 error format, `"1"` or `"2"` (wire name `$.xgafv`). */
  xgafv?: string;
  /** OAuth access token (wire name `access_token`). */
  accessToken?: string;
  /** Data format for the response: `json`, `media` or `proto`. */
  alt?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key for the project. */
  key?: string;
  /** OAuth 2.0 token for the current user (wire name `oauth_token`). */
  oauthToken?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota-tracking string, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol, e.g. `raw` or `multipart` (wire name `upload_protocol`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (wire name `uploadType`). */
  uploadType?: string;
};

/** Paged listing query parameters. */
export type PageQuery = CommonQuery & {
  /** Maximum number of items to return. */
  pageSize?: number;
  /** Token returned by a previous list request. */
  pageToken?: string;
};

/** Long-running operation query parameters. */
export type OperationQuery = PageQuery & {
  /** The standard list filter. */
  filter?: string;
};

/** Constructor options for {@link VisionClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://vision.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const QUERY_ALIASES: Readonly<Record<string, string>> = {
  xgafv: "$.xgafv",
  accessToken: "access_token",
  oauthToken: "oauth_token",
  uploadProtocol: "upload_protocol",
};

function checkHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Validate and encode a path parameter.
 *
 * Google resource names are slash-separated (`projects/p/locations/l`), so each
 * segment is validated and encoded individually while `/` is preserved.
 */
function pathSegment(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error("Control character in path parameter");
  }
  const parts = raw.split("/");
  for (const part of parts) {
    if (part === ".." || part === ".") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return parts.map((part) => encodeURIComponent(part)).join("/");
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
 * Typed client for Google Cloud Vision API v1.
 *
 * @example
 * const client = new VisionClient();
 * const result = await client.annotateImages({ requests: [] });
 */
export class VisionClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: QueryParams
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return pathSegment(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(QUERY_ALIASES[key] ?? key, String(value));
      }
    }
    return url;
  }

  // --- Batch annotation -------------------------------------------------

  /** `POST /v1/files:annotate` — annotate a batch of files (PDF, TIFF, GIF). */
  annotateFiles(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/v1/files:annotate", {}, undefined, body, options);
  }

  /** `POST /v1/files:asyncBatchAnnotate` — asynchronous batch file annotation. */
  asyncBatchAnnotateFiles(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/v1/files:asyncBatchAnnotate", {}, undefined, body, options);
  }

  /** `POST /v1/images:annotate` — annotate a batch of images. */
  annotateImages(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/v1/images:annotate", {}, undefined, body, options);
  }

  /** `POST /v1/images:asyncBatchAnnotate` — asynchronous batch image annotation. */
  asyncBatchAnnotateImages(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/v1/images:asyncBatchAnnotate", {}, undefined, body, options);
  }

  /** `POST /v1/{parent}/files:annotate` — annotate files inside a project location. */
  annotateFilesAtParent(parent: string, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/v1/{parent}/files:annotate", { parent }, undefined, body, options);
  }

  /** `POST /v1/{parent}/files:asyncBatchAnnotate` — asynchronous file annotation at a location. */
  asyncBatchAnnotateFilesAtParent(parent: string, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/v1/{parent}/files:asyncBatchAnnotate", { parent }, undefined, body, options);
  }

  /** `POST /v1/{parent}/images:annotate` — annotate images inside a project location. */
  annotateImagesAtParent(parent: string, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/v1/{parent}/images:annotate", { parent }, undefined, body, options);
  }

  /** `POST /v1/{parent}/images:asyncBatchAnnotate` — asynchronous image annotation at a location. */
  asyncBatchAnnotateImagesAtParent(parent: string, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/v1/{parent}/images:asyncBatchAnnotate", { parent }, undefined, body, options);
  }

  // --- Operations -------------------------------------------------------

  /** `GET /v1/{name}` — get the latest state of a long-running operation. */
  getOperation(name: string, query: OperationQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/v1/{name}", { name }, query, undefined, options);
  }

  /** `POST /v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  cancelOperation(name: string, body: Json = {}, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/v1/{name}:cancel", { name }, undefined, body, options);
  }

  // --- Product sets -----------------------------------------------------

  /** `DELETE /v1/{name}` — permanently delete a ProductSet. */
  deleteProductSet(name: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("DELETE", "/v1/{name}", { name }, undefined, undefined, options);
  }

  /** `PATCH /v1/{name}` — update a ProductSet (only `display_name` currently). */
  patchProductSet(
    name: string,
    body: Json,
    query: CommonQuery & { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request("PATCH", "/v1/{name}", { name }, query, body, options);
  }

  /** `GET /v1/{parent}/productSets` — list ProductSets. */
  listProductSets(parent: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/v1/{parent}/productSets", { parent }, query, undefined, options);
  }

  /** `POST /v1/{parent}/productSets` — create a ProductSet. */
  createProductSet(
    parent: string,
    body: Json,
    query: CommonQuery & { productSetId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request("POST", "/v1/{parent}/productSets", { parent }, query, body, options);
  }

  /** `POST /v1/{parent}/productSets:import` — import ProductSets from a CSV on GCS. */
  importProductSets(parent: string, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/v1/{parent}/productSets:import", { parent }, undefined, body, options);
  }

  /** `GET /v1/{name}/products` — list the Products in a ProductSet. */
  listProductsInProductSet(name: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/v1/{name}/products", { name }, query, undefined, options);
  }

  /** `POST /v1/{name}:addProduct` — add a Product to a ProductSet. */
  addProduct(name: string, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/v1/{name}:addProduct", { name }, undefined, body, options);
  }

  /** `POST /v1/{name}:removeProduct` — remove a Product from a ProductSet. */
  removeProduct(name: string, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/v1/{name}:removeProduct", { name }, undefined, body, options);
  }

  // --- Products ---------------------------------------------------------

  /** `GET /v1/{parent}/products` — list products. */
  listProducts(parent: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/v1/{parent}/products", { parent }, query, undefined, options);
  }

  /** `POST /v1/{parent}/products` — create a Product. */
  createProduct(
    parent: string,
    body: Json,
    query: CommonQuery & { productId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request("POST", "/v1/{parent}/products", { parent }, query, body, options);
  }

  /** `POST /v1/{parent}/products:purge` — asynchronously purge Products. */
  purgeProducts(parent: string, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/v1/{parent}/products:purge", { parent }, undefined, body, options);
  }

  // --- Reference images -------------------------------------------------

  /** `GET /v1/{parent}/referenceImages` — list reference images. */
  listReferenceImages(parent: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/v1/{parent}/referenceImages", { parent }, query, undefined, options);
  }

  /** `POST /v1/{parent}/referenceImages` — create a ReferenceImage. */
  createReferenceImage(
    parent: string,
    body: Json,
    query: CommonQuery & { referenceImageId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request("POST", "/v1/{parent}/referenceImages", { parent }, query, body, options);
  }

  // --- Transport --------------------------------------------------------

  private async request(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: QueryParams | undefined,
    body: Json | undefined,
    options: RequestOptions
  ): Promise<Json> {
    const url = this.buildUrl(path, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, checkHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return (parsed ?? {}) as Json;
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

/** Convenience factory mirroring `new VisionClient(options)`. */
export function createClient(options: ClientOptions = {}): VisionClient {
  return new VisionClient(options);
}
