/**
 * Zero-dependency TypeScript SDK for the Google Books API
 * (`apisguru-apis-googleapis.com-books-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation of the OpenAPI document is declared once in {@link OPERATIONS},
 * exposed through the {@link SDK_ENDPOINTS} manifest and reachable through the
 * typed {@link OrchidClient.call} method or one of its per-operation wrappers.
 */

/** Compact parameter code: `s` string, `n` number, `b` boolean, `a` string array; `!` marks required. */
export type ParamCode = "s" | "s!" | "n" | "n!" | "b" | "b!" | "a" | "a!";

/** Value kind of a declared parameter. */
export type ParamKind = "string" | "number" | "boolean" | "array";

/** HTTP methods understood by the OpenAPI document. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** Normalised description of a single parameter. */
export interface ParamInfo {
  readonly kind: ParamKind;
  readonly required: boolean;
}

/** Shape shared by every entry of {@link OPERATIONS}. */
export interface OperationDescriptor {
  readonly method: HttpMethod;
  readonly path: string;
  readonly summary: string;
  readonly pathParams?: Readonly<Record<string, ParamCode>>;
  readonly queryParams?: Readonly<Record<string, ParamCode>>;
  readonly body?: boolean;
}

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Decode a compact parameter code into its kind and requiredness. */
export function decodeParam(code: ParamCode): ParamInfo {
  const required = code.endsWith("!");
  const head = code.charAt(0);
  const kind: ParamKind =
    head === "n" ? "number" : head === "b" ? "boolean" : head === "a" ? "array" : "string";
  return { kind, required };
}

/** Split a descriptor into fully-populated parts (absent keys become empty defaults). */
export function operationParts(op: OperationDescriptor): {
  pathParams: Readonly<Record<string, ParamCode>>;
  queryParams: Readonly<Record<string, ParamCode>>;
  body: boolean;
} {
  return {
    pathParams: op.pathParams ?? {},
    queryParams: op.queryParams ?? {},
    body: op.body === true,
  };
}

/**
 * Every operation of the OpenAPI document keyed by its `operationId`.
 *
 * Path templates keep the OpenAPI placeholder syntax (`{volumeId}`); the client
 * URL-encodes supplied path arguments when building a request.
 */
export const OPERATIONS = {
  "books.cloudloading.addBook": {
    method: "POST",
    path: "/books/v1/cloudloading/addBook",
    summary: "Add a user-upload volume and trigger processing.",
    queryParams: { drive_document_id: "s", mime_type: "s", name: "s", upload_client_token: "s" },
  },
  "books.cloudloading.deleteBook": {
    method: "POST",
    path: "/books/v1/cloudloading/deleteBook",
    summary: "Remove an uploaded book and its contents.",
    queryParams: { volumeId: "s!" },
  },
  "books.cloudloading.updateBook": {
    method: "POST",
    path: "/books/v1/cloudloading/updateBook",
    summary: "Update a user-upload volume.",
    body: true,
  },
  "books.dictionary.listOfflineMetadata": {
    method: "GET",
    path: "/books/v1/dictionary/listOfflineMetadata",
    summary: "List available offline dictionary metadata.",
    queryParams: { cpksver: "s!" },
  },
  "books.familysharing.getFamilyInfo": {
    method: "GET",
    path: "/books/v1/familysharing/getFamilyInfo",
    summary: "Get family membership information for the user.",
    queryParams: { source: "s" },
  },
  "books.familysharing.share": {
    method: "POST",
    path: "/books/v1/familysharing/share",
    summary: "Share content with the user's family.",
    queryParams: { docId: "s", source: "s", volumeId: "s" },
  },
  "books.familysharing.unshare": {
    method: "POST",
    path: "/books/v1/familysharing/unshare",
    summary: "Revoke content already shared with the user's family.",
    queryParams: { docId: "s", source: "s", volumeId: "s" },
  },
  "books.myconfig.getUserSettings": {
    method: "GET",
    path: "/books/v1/myconfig/getUserSettings",
    summary: "Get the current settings for the user.",
    queryParams: { country: "s" },
  },
  "books.myconfig.releaseDownloadAccess": {
    method: "POST",
    path: "/books/v1/myconfig/releaseDownloadAccess",
    summary: "Release downloaded content access restrictions.",
    queryParams: { cpksver: "s!", volumeIds: "a!", locale: "s", source: "s" },
  },
  "books.myconfig.requestAccess": {
    method: "POST",
    path: "/books/v1/myconfig/requestAccess",
    summary: "Request concurrent and download access restrictions.",
    queryParams: {
      cpksver: "s!",
      nonce: "s!",
      source: "s!",
      volumeId: "s!",
      licenseTypes: "s",
      locale: "s",
    },
  },
  "books.myconfig.syncVolumeLicenses": {
    method: "POST",
    path: "/books/v1/myconfig/syncVolumeLicenses",
    summary: "Request downloaded content access for volumes on the My eBooks shelf.",
    queryParams: {
      cpksver: "s!",
      nonce: "s!",
      source: "s!",
      features: "a",
      includeNonComicsSeries: "b",
      locale: "s",
      showPreorders: "b",
      volumeIds: "a",
    },
  },
  "books.myconfig.updateUserSettings": {
    method: "POST",
    path: "/books/v1/myconfig/updateUserSettings",
    summary: "Set the settings for the user.",
    body: true,
  },
  "books.mylibrary.annotations.list": {
    method: "GET",
    path: "/books/v1/mylibrary/annotations",
    summary: "List annotations, optionally filtered.",
    queryParams: {
      contentVersion: "s",
      layerId: "s",
      layerIds: "a",
      maxResults: "n",
      pageToken: "s",
      showDeleted: "b",
      source: "s",
      updatedMax: "s",
      updatedMin: "s",
      volumeId: "s",
    },
  },
  "books.mylibrary.annotations.insert": {
    method: "POST",
    path: "/books/v1/mylibrary/annotations",
    summary: "Insert a new annotation.",
    queryParams: {
      annotationId: "s",
      country: "s",
      showOnlySummaryInResponse: "b",
      source: "s",
    },
    body: true,
  },
  "books.mylibrary.annotations.summary": {
    method: "POST",
    path: "/books/v1/mylibrary/annotations/summary",
    summary: "Get the summary of the specified layers.",
    queryParams: { layerIds: "a!", volumeId: "s!", source: "s" },
  },
  "books.mylibrary.annotations.delete": {
    method: "DELETE",
    path: "/books/v1/mylibrary/annotations/{annotationId}",
    summary: "Delete an annotation.",
    pathParams: { annotationId: "s!" },
    queryParams: { source: "s" },
  },
  "books.mylibrary.annotations.update": {
    method: "PUT",
    path: "/books/v1/mylibrary/annotations/{annotationId}",
    summary: "Update an existing annotation.",
    pathParams: { annotationId: "s!" },
    queryParams: { source: "s" },
    body: true,
  },
  "books.mylibrary.bookshelves.list": {
    method: "GET",
    path: "/books/v1/mylibrary/bookshelves",
    summary: "List the authenticated user's bookshelves.",
    queryParams: { source: "s" },
  },
  "books.mylibrary.bookshelves.get": {
    method: "GET",
    path: "/books/v1/mylibrary/bookshelves/{shelf}",
    summary: "Get metadata for one of the user's bookshelves.",
    pathParams: { shelf: "s!" },
    queryParams: { source: "s" },
  },
  "books.mylibrary.bookshelves.addVolume": {
    method: "POST",
    path: "/books/v1/mylibrary/bookshelves/{shelf}/addVolume",
    summary: "Add a volume to a bookshelf.",
    pathParams: { shelf: "s!" },
    queryParams: { volumeId: "s!", reason: "s", source: "s" },
  },
  "books.mylibrary.bookshelves.clearVolumes": {
    method: "POST",
    path: "/books/v1/mylibrary/bookshelves/{shelf}/clearVolumes",
    summary: "Clear all volumes from a bookshelf.",
    pathParams: { shelf: "s!" },
    queryParams: { source: "s" },
  },
  "books.mylibrary.bookshelves.moveVolume": {
    method: "POST",
    path: "/books/v1/mylibrary/bookshelves/{shelf}/moveVolume",
    summary: "Move a volume within a bookshelf.",
    pathParams: { shelf: "s!" },
    queryParams: { volumeId: "s!", volumePosition: "n!", source: "s" },
  },
  "books.mylibrary.bookshelves.removeVolume": {
    method: "POST",
    path: "/books/v1/mylibrary/bookshelves/{shelf}/removeVolume",
    summary: "Remove a volume from a bookshelf.",
    pathParams: { shelf: "s!" },
    queryParams: { volumeId: "s!", reason: "s", source: "s" },
  },
  "books.mylibrary.bookshelves.volumes.list": {
    method: "GET",
    path: "/books/v1/mylibrary/bookshelves/{shelf}/volumes",
    summary: "Get volume information for volumes on a bookshelf.",
    pathParams: { shelf: "s!" },
    queryParams: {
      country: "s",
      maxResults: "n",
      projection: "s",
      q: "s",
      showPreorders: "b",
      source: "s",
      startIndex: "n",
    },
  },
  "books.mylibrary.readingpositions.get": {
    method: "GET",
    path: "/books/v1/mylibrary/readingpositions/{volumeId}",
    summary: "Get the user's reading position for a volume.",
    pathParams: { volumeId: "s!" },
    queryParams: { contentVersion: "s", source: "s" },
  },
  "books.mylibrary.readingpositions.setPosition": {
    method: "POST",
    path: "/books/v1/mylibrary/readingpositions/{volumeId}/setPosition",
    summary: "Set the user's reading position for a volume.",
    pathParams: { volumeId: "s!" },
    queryParams: {
      position: "s!",
      timestamp: "s!",
      action: "s",
      contentVersion: "s",
      deviceCookie: "s",
      source: "s",
    },
  },
  "books.notification.get": {
    method: "GET",
    path: "/books/v1/notification/get",
    summary: "Get notification details for a notification id.",
    queryParams: { notification_id: "s!", locale: "s", source: "s" },
  },
  "books.onboarding.listCategories": {
    method: "GET",
    path: "/books/v1/onboarding/listCategories",
    summary: "List categories for the onboarding experience.",
    queryParams: { locale: "s" },
  },
  "books.onboarding.listCategoryVolumes": {
    method: "GET",
    path: "/books/v1/onboarding/listCategoryVolumes",
    summary: "List available volumes under categories for onboarding.",
    queryParams: {
      categoryId: "a",
      locale: "s",
      maxAllowedMaturityRating: "s",
      pageSize: "n",
      pageToken: "s",
    },
  },
  "books.personalizedstream.get": {
    method: "GET",
    path: "/books/v1/personalizedstream/get",
    summary: "Return a stream of personalized book clusters.",
    queryParams: { locale: "s", maxAllowedMaturityRating: "s", source: "s" },
  },
  "books.promooffer.accept": {
    method: "POST",
    path: "/books/v1/promooffer/accept",
    summary: "Accept the promo offer.",
    queryParams: {
      androidId: "s",
      device: "s",
      manufacturer: "s",
      model: "s",
      offerId: "s",
      product: "s",
      serial: "s",
      volumeId: "s",
    },
  },
  "books.promooffer.dismiss": {
    method: "POST",
    path: "/books/v1/promooffer/dismiss",
    summary: "Mark the promo offer as dismissed.",
    queryParams: {
      androidId: "s",
      device: "s",
      manufacturer: "s",
      model: "s",
      offerId: "s",
      product: "s",
      serial: "s",
    },
  },
  "books.promooffer.get": {
    method: "GET",
    path: "/books/v1/promooffer/get",
    summary: "List promo offers available to the user.",
    queryParams: {
      androidId: "s",
      device: "s",
      manufacturer: "s",
      model: "s",
      product: "s",
      serial: "s",
    },
  },
  "books.series.get": {
    method: "GET",
    path: "/books/v1/series/get",
    summary: "Return series metadata for the given series ids.",
    queryParams: { series_id: "a!" },
  },
  "books.series.membership.get": {
    method: "GET",
    path: "/books/v1/series/membership/get",
    summary: "Return series membership data for a series id.",
    queryParams: { series_id: "s!", page_size: "n", page_token: "s" },
  },
  "books.bookshelves.list": {
    method: "GET",
    path: "/books/v1/users/{userId}/bookshelves",
    summary: "List public bookshelves for the specified user.",
    pathParams: { userId: "s!" },
    queryParams: { source: "s" },
  },
  "books.bookshelves.get": {
    method: "GET",
    path: "/books/v1/users/{userId}/bookshelves/{shelf}",
    summary: "Get metadata for a specific bookshelf of the specified user.",
    pathParams: { userId: "s!", shelf: "s!" },
    queryParams: { source: "s" },
  },
  "books.bookshelves.volumes.list": {
    method: "GET",
    path: "/books/v1/users/{userId}/bookshelves/{shelf}/volumes",
    summary: "Retrieve volumes in a specific bookshelf of the specified user.",
    pathParams: { userId: "s!", shelf: "s!" },
    queryParams: {
      maxResults: "n",
      showPreorders: "b",
      source: "s",
      startIndex: "n",
    },
  },
  "books.volumes.list": {
    method: "GET",
    path: "/books/v1/volumes",
    summary: "Perform a book search.",
    queryParams: {
      q: "s!",
      download: "s",
      filter: "s",
      langRestrict: "s",
      libraryRestrict: "s",
      maxAllowedMaturityRating: "s",
      maxResults: "n",
      orderBy: "s",
      partner: "s",
      printType: "s",
      projection: "s",
      showPreorders: "b",
      source: "s",
      startIndex: "n",
    },
  },
  "books.volumes.mybooks.list": {
    method: "GET",
    path: "/books/v1/volumes/mybooks",
    summary: "Return a list of books in My Library.",
    queryParams: {
      acquireMethod: "a",
      country: "s",
      locale: "s",
      maxResults: "n",
      processingState: "a",
      source: "s",
      startIndex: "n",
    },
  },
  "books.volumes.recommended.list": {
    method: "GET",
    path: "/books/v1/volumes/recommended",
    summary: "Return a list of recommended books for the current user.",
    queryParams: { locale: "s", maxAllowedMaturityRating: "s", source: "s" },
  },
  "books.volumes.recommended.rate": {
    method: "POST",
    path: "/books/v1/volumes/recommended/rate",
    summary: "Rate a recommended book for the current user.",
    queryParams: { rating: "s!", volumeId: "s!", locale: "s", source: "s" },
  },
  "books.volumes.useruploaded.list": {
    method: "GET",
    path: "/books/v1/volumes/useruploaded",
    summary: "Return a list of books uploaded by the current user.",
    queryParams: {
      locale: "s",
      maxResults: "n",
      processingState: "a",
      source: "s",
      startIndex: "n",
      volumeId: "a",
    },
  },
  "books.volumes.get": {
    method: "GET",
    path: "/books/v1/volumes/{volumeId}",
    summary: "Get volume information for a single volume.",
    pathParams: { volumeId: "s!" },
    queryParams: {
      country: "s",
      includeNonComicsSeries: "b",
      partner: "s",
      projection: "s",
      source: "s",
      user_library_consistent_read: "b",
    },
  },
  "books.volumes.associated.list": {
    method: "GET",
    path: "/books/v1/volumes/{volumeId}/associated",
    summary: "Return a list of associated books.",
    pathParams: { volumeId: "s!" },
    queryParams: {
      association: "s",
      locale: "s",
      maxAllowedMaturityRating: "s",
      source: "s",
    },
  },
  "books.layers.volumeAnnotations.list": {
    method: "GET",
    path: "/books/v1/volumes/{volumeId}/layers/{layerId}",
    summary: "Get the volume annotations for a volume and layer.",
    pathParams: { volumeId: "s!", layerId: "s!" },
    queryParams: {
      contentVersion: "s!",
      endOffset: "s",
      endPosition: "s",
      locale: "s",
      maxResults: "n",
      pageToken: "s",
      showDeleted: "b",
      source: "s",
      startOffset: "s",
      startPosition: "s",
      updatedMax: "s",
      updatedMin: "s",
      volumeAnnotationsVersion: "s",
    },
  },
  "books.layers.volumeAnnotations.get": {
    method: "GET",
    path: "/books/v1/volumes/{volumeId}/layers/{layerId}/annotations/{annotationId}",
    summary: "Get one volume annotation.",
    pathParams: { volumeId: "s!", layerId: "s!", annotationId: "s!" },
    queryParams: { locale: "s", source: "s" },
  },
  "books.layers.annotationData.list": {
    method: "GET",
    path: "/books/v1/volumes/{volumeId}/layers/{layerId}/data",
    summary: "Get the annotation data for a volume and layer.",
    pathParams: { volumeId: "s!", layerId: "s!" },
    queryParams: {
      contentVersion: "s!",
      annotationDataId: "a",
      h: "n",
      locale: "s",
      maxResults: "n",
      pageToken: "s",
      scale: "n",
      source: "s",
      updatedMax: "s",
      updatedMin: "s",
      w: "n",
    },
  },
  "books.layers.annotationData.get": {
    method: "GET",
    path: "/books/v1/volumes/{volumeId}/layers/{layerId}/data/{annotationDataId}",
    summary: "Get one annotation data entry.",
    pathParams: { volumeId: "s!", layerId: "s!", annotationDataId: "s!" },
    queryParams: {
      contentVersion: "s!",
      allowWebDefinitions: "b",
      h: "n",
      locale: "s",
      scale: "n",
      source: "s",
      w: "n",
    },
  },
  "books.layers.list": {
    method: "GET",
    path: "/books/v1/volumes/{volumeId}/layersummary",
    summary: "List the layer summaries for a volume.",
    pathParams: { volumeId: "s!" },
    queryParams: { contentVersion: "s", maxResults: "n", pageToken: "s", source: "s" },
  },
  "books.layers.get": {
    method: "GET",
    path: "/books/v1/volumes/{volumeId}/layersummary/{summaryId}",
    summary: "Get the layer summary for a volume.",
    pathParams: { volumeId: "s!", summaryId: "s!" },
    queryParams: { contentVersion: "s", source: "s" },
  },
} as const satisfies Readonly<Record<string, OperationDescriptor>>;

/** Identifier of an operation declared in {@link OPERATIONS}. */
export type OperationId = keyof typeof OPERATIONS;

/** Values accepted for path and query arguments. */
export type ParamValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Arguments accepted by {@link OrchidClient.call}. */
export interface CallArgs {
  readonly pathParams?: Readonly<Record<string, ParamValue>>;
  readonly query?: Readonly<Record<string, ParamValue>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(OPERATIONS).map(
  ([operationId, op]) => ({
    method: op.method,
    path: op.path,
    operationId,
  })
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth 2.0 bearer token sent as the `Authorization` header. */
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

/** Error thrown when required arguments are missing or unknown ones are supplied. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

const DEFAULT_BASE_URL = "https://books.googleapis.com";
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

function appendParam(url: URL, name: string, value: ParamValue): void {
  if (value === null || value === undefined || value === "") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      url.searchParams.append(name, String(item));
    }
    return;
  }
  url.searchParams.set(name, String(value));
}

function validateArgs(
  operationId: string,
  descriptor: OperationDescriptor,
  args: CallArgs
): { pathParams: Readonly<Record<string, ParamCode>>; queryParams: Readonly<Record<string, ParamCode>>; body: boolean } {
  const parts = operationParts(descriptor);
  const params = { ...parts.pathParams, ...parts.queryParams };
  const supplied = { ...(args.pathParams ?? {}), ...(args.query ?? {}) };
  for (const [name, code] of Object.entries(params)) {
    const value = supplied[name];
    const { required } = decodeParam(code);
    const missing =
      value === undefined ||
      value === null ||
      value === "" ||
      (Array.isArray(value) && value.length === 0);
    if (required && missing) {
      throw new ValidationError(`Missing required parameter "${name}" for ${operationId}`);
    }
  }
  for (const name of Object.keys(supplied)) {
    if (!(name in params)) {
      throw new ValidationError(`Unknown parameter "${name}" for ${operationId}`);
    }
  }
  if (parts.body && args.body === undefined) {
    throw new ValidationError(`Missing request body for ${operationId}`);
  }
  return parts;
}

/**
 * Typed client for the Google Books API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const volumes = await client.call("books.volumes.list", { query: { q: "dune" } });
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
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, ParamValue>> = {},
    query: Readonly<Record<string, ParamValue>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const filled = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined || value === null || value === "" || Array.isArray(value)) {
        throw new ValidationError(`Missing path parameter "${name}"`);
      }
      return encodeURIComponent(String(value));
    });
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [name, value] of Object.entries(query)) {
      appendParam(url, name, value);
    }
    if (this.apiKey !== undefined) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** Invoke any operation declared in {@link OPERATIONS}. */
  async call<T = unknown>(operationId: OperationId, args: CallArgs = {}): Promise<T> {
    const descriptor: OperationDescriptor | undefined = OPERATIONS[operationId];
    if (descriptor === undefined) {
      throw new ValidationError(`Unknown operation: ${String(operationId)}`);
    }
    const parts = validateArgs(operationId, descriptor, args);
    const url = this.buildUrl(descriptor.path, args.pathParams ?? {}, args.query ?? {});
    return this.request<T>(
      descriptor.method,
      descriptor.path,
      url,
      parts.body ? args.body : undefined,
      args.signal
    );
  }

  private async request<T>(
    method: string,
    path: string,
    url: URL,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
        signal?.removeEventListener("abort", forwardAbort);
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
