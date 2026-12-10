/**
 * Zero-dependency TypeScript SDK for the Getty Images API v3.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController` and `FormData`. No runtime npm dependencies.
 *
 * Every operation of `specs/valid/apisguru-apis-gettyimages.com-3-openapi.json`
 * is implemented here and declared in {@link SDK_ENDPOINTS}, giving 100%
 * `(METHOD, path)` parity with the OpenAPI document.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Primitive value accepted by path parameters. */
export type Primitive = string | number | boolean;

/** A query-string value; arrays are serialised comma separated (OpenAPI `explode: false`). */
export type QueryValue = Primitive | null | undefined | readonly Primitive[];

/** Query string parameters keyed by their OpenAPI name. */
export type QueryParams = Record<string, QueryValue>;

/** Per-request options accepted by {@link GettyImagesClient.request}. */
export interface RequestOptions {
  /** Values interpolated into `{placeholders}` of the path template. */
  path?: Record<string, Primitive>;
  /** Query string parameters. */
  query?: QueryParams;
  /** JSON payload, raw string, `FormData`, `Blob`, `ArrayBuffer` or typed array. */
  body?: unknown;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
  /** Cancels the request (and any pending retry). */
  signal?: AbortSignal;
}

/** Configuration for {@link GettyImagesClient}. */
export interface GettyImagesClientOptions {
  /** API root, defaults to `https://api.gettyimages.com`. */
  baseUrl?: string;
  /** Value sent in the `Api-Key` header. */
  apiKey?: string;
  /** Static OAuth bearer token. */
  token?: string;
  /** Async bearer token supplier, invoked before every request (supports refresh). */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class GettyImagesApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GettyImagesApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://api.gettyimages.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const SAFE_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD"]);

type OpTuple = readonly [method: string, path: string, operationId: string];

/* Every (METHOD, path, operationId) triple of the Getty Images v3 API. */
const OPERATIONS = [
  ["GET", "/v3/affiliates/search/images", "searchAffiliateImages"],
  ["GET", "/v3/affiliates/search/videos", "searchAffiliateVideos"],
  ["GET", "/v3/artists/images", "searchImagesByArtist"],
  ["GET", "/v3/artists/videos", "searchVideosByArtist"],
  ["PUT", "/v3/asset-changes/change-sets", "getAssetChanges"],
  ["DELETE", "/v3/asset-changes/change-sets/{change-set-id}", "confirmAssetChanges"],
  ["GET", "/v3/asset-changes/channels", "getAssetChangeChannels"],
  ["POST", "/v3/asset-licensing/{assetId}", "acquireAssetLicenses"],
  ["GET", "/v3/asset-management/assets/send-events", "getSendEvents"],
  ["GET", "/v3/boards", "getBoards"],
  ["POST", "/v3/boards", "createBoard"],
  ["DELETE", "/v3/boards/{board_id}", "deleteBoard"],
  ["GET", "/v3/boards/{board_id}", "getBoard"],
  ["PUT", "/v3/boards/{board_id}", "updateBoard"],
  ["DELETE", "/v3/boards/{board_id}/assets", "removeBoardAssets"],
  ["PUT", "/v3/boards/{board_id}/assets", "addBoardAssets"],
  ["DELETE", "/v3/boards/{board_id}/assets/{asset_id}", "removeBoardAsset"],
  ["PUT", "/v3/boards/{board_id}/assets/{asset_id}", "addBoardAsset"],
  ["GET", "/v3/boards/{board_id}/comments", "getBoardComments"],
  ["POST", "/v3/boards/{board_id}/comments", "createBoardComment"],
  ["DELETE", "/v3/boards/{board_id}/comments/{comment_id}", "deleteBoardComment"],
  ["GET", "/v3/collections", "getCollections"],
  ["GET", "/v3/countries", "getCountries"],
  ["GET", "/v3/customers/current", "getCurrentCustomer"],
  ["GET", "/v3/downloads", "getDownloads"],
  ["POST", "/v3/downloads/images/{id}", "downloadImage"],
  ["POST", "/v3/downloads/videos/{id}", "downloadVideo"],
  ["GET", "/v3/events", "getEvents"],
  ["GET", "/v3/events/{id}", "getEvent"],
  ["GET", "/v3/images", "getImages"],
  ["GET", "/v3/images/{id}", "getImage"],
  ["GET", "/v3/images/{id}/downloadhistory", "getImageDownloadHistory"],
  ["GET", "/v3/images/{id}/same-series", "getImagesFromSameSeries"],
  ["GET", "/v3/images/{id}/similar", "getSimilarImages"],
  ["GET", "/v3/orders/{id}", "getOrder"],
  ["GET", "/v3/products", "getProducts"],
  ["GET", "/v3/purchased-assets", "getPurchasedAssets"],
  ["PUT", "/v3/search/by-image/uploads/{file-name}", "uploadSearchImage"],
  ["GET", "/v3/search/events", "searchEvents"],
  ["GET", "/v3/search/images", "searchBlendedImages"],
  ["GET", "/v3/search/images/creative", "searchCreativeImages"],
  ["GET", "/v3/search/images/creative/by-image", "searchCreativeImagesByImage"],
  ["GET", "/v3/search/images/editorial", "searchEditorialImages"],
  ["GET", "/v3/search/videos/creative", "searchCreativeVideos"],
  ["GET", "/v3/search/videos/creative/by-image", "searchCreativeVideosByImage"],
  ["GET", "/v3/search/videos/editorial", "searchEditorialVideos"],
  ["PUT", "/v3/usage-batches/{id}", "reportUsageBatch"],
  ["GET", "/v3/videos", "getVideos"],
  ["GET", "/v3/videos/{id}", "getVideo"],
  ["GET", "/v3/videos/{id}/downloadhistory", "getVideoDownloadHistory"],
  ["GET", "/v3/videos/{id}/same-series", "getVideosFromSameSeries"],
  ["GET", "/v3/videos/{id}/similar", "getSimilarVideos"],
] as const satisfies readonly OpTuple[];

/** Union of every operation id implemented by this SDK. */
export type OperationId = (typeof OPERATIONS)[number][2];

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = OPERATIONS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const OPERATIONS_BY_ID: ReadonlyMap<string, OpTuple> = new Map(OPERATIONS.map((op) => [op[2], op]));

/** Rejects header values that would allow CRLF/header injection. */
function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/** Validates and percent-encodes a path parameter. */
function encodePathValue(name: string, raw: Primitive): string {
  const value = String(raw);
  if (value.length === 0) {
    throw new Error(`Path parameter "${name}" must not be empty`);
  }
  if (/[\r\n]/.test(value) || value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Unsafe path parameter "${name}": ${value}`);
  }
  return encodeURIComponent(value);
}

/** Serialises a query value, comma-joining arrays as OpenAPI `form`/`explode: false` does. */
function queryValue(value: QueryValue): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (Array.isArray(value)) return value.map((item) => String(item)).join(",");
  return String(value);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, Primitive>,
  query?: QueryParams
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(name, value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      const serialised = queryValue(value);
      if (serialised !== undefined) {
        url.searchParams.set(key, serialised);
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

/** True for bodies that must be forwarded verbatim instead of JSON encoded. */
function isRawBody(body: unknown): body is BodyInit {
  return (
    typeof body === "string" ||
    body instanceof FormData ||
    body instanceof URLSearchParams ||
    body instanceof Blob ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  );
}

function isRetryable(err: unknown): boolean {
  if (err instanceof GettyImagesApiError) return RETRYABLE_STATUS.has(err.status);
  return err instanceof Error && err.name !== "AbortError";
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Request aborted"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Typed client for the Getty Images API v3. */
export class GettyImagesClient {
  readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: GettyImagesClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Invokes an operation by its typed id, e.g. `client.call("getCountries")`. */
  call<K extends OperationId>(operationId: K, params: RequestOptions = {}): Promise<unknown> {
    const op = OPERATIONS_BY_ID.get(operationId);
    if (!op) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request(op[0], op[1], params);
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.path, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) throw err;
        const hinted =
          err instanceof GettyImagesApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attempt;
        await sleep(hinted, opts.signal);
      }
    }
  }

  private async attempt(method: string, url: string, opts: RequestOptions): Promise<unknown> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) headers.set(key, safeHeader(value));
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) headers.set(key, safeHeader(value));
    }
    if (this.apiKey) headers.set("Api-Key", safeHeader(this.apiKey));
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) headers.set("Authorization", safeHeader(`Bearer ${bearer}`));

    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (isRawBody(opts.body)) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    if (payload !== undefined && SAFE_METHODS.has(method.toUpperCase())) {
      throw new Error(`${method} requests must not carry a body`);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onOuterAbort = (): void => controller.abort();
    opts.signal?.addEventListener("abort", onOuterAbort, { once: true });
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.status < 400) {
        return parsed;
      }
      const error = new GettyImagesApiError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parsed
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onOuterAbort);
    }
  }
}

/** Per-operation accessor signature exposed on the client. */
export type GettyImagesOperation = (params?: RequestOptions) => Promise<unknown>;

/** Named accessor for every operation id, e.g. `client.getCountries()`. */
export type GettyImagesOperations = { readonly [K in OperationId]: GettyImagesOperation };

/**
 * The client also exposes one named method per operation. The methods are
 * installed on the prototype at module load so the runtime surface always
 * matches {@link SDK_ENDPOINTS} exactly.
 */
export interface GettyImagesClient extends GettyImagesOperations {}

for (const [, , operationId] of OPERATIONS) {
  Object.defineProperty(GettyImagesClient.prototype, operationId, {
    value: function (this: GettyImagesClient, params?: RequestOptions): Promise<unknown> {
      return this.call(operationId, params);
    },
    writable: true,
    configurable: true,
    enumerable: false,
  });
}
