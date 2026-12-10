/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Gallery Management
 * API (`apisguru-apis-azure.com-azsadmin-galleryitem-2015-04-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const GALLERY_ITEMS = "/subscriptions/{subscriptionId}/providers/microsoft.gallery.admin/galleryItems";

const GALLERY_ITEM = `${GALLERY_ITEMS}/{galleryItemName}`;

/** 100% of the operations defined in the GalleryItem OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: GALLERY_ITEMS, operationId: "GalleryItems_List" },
  { method: "POST", path: GALLERY_ITEMS, operationId: "GalleryItems_Create" },
  { method: "DELETE", path: GALLERY_ITEM, operationId: "GalleryItems_Delete" },
  { method: "GET", path: GALLERY_ITEM, operationId: "GalleryItems_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Dictionary of string key-value pairs. */
export type StringDictionary = Record<string, string>;

/** Represents gallery item artifacts. */
export interface Artifact {
  readonly name?: string;
  readonly type?: "template" | "fragment" | "custom" | "metadata";
  readonly uri?: string;
}

/** Holds UI definition file Uri and deployment template file URIs. */
export interface DefinitionTemplates {
  readonly defaultDeploymentTemplateId?: string;
  readonly deploymentFragmentFileUris?: StringDictionary;
  readonly deploymentTemplateFileUris?: StringDictionary;
  readonly uiDefinitionFileUri?: string;
}

/** Represents a filter item. */
export interface Filter {
  readonly type?: string;
  readonly value?: string;
}

/** Represents an image item. */
export interface Image {
  readonly id?: string;
  readonly type?: string;
  readonly uri?: string;
}

/** Group of images. */
export interface ImageGroup {
  readonly context?: string;
  readonly items?: readonly Image[];
}

/** Represents a link item read from the gallery item package. */
export interface LinkProperties {
  readonly displayName?: string;
  readonly id?: string;
  readonly uri?: string;
}

/** Marketing material for a gallery item. */
export interface MarketingMaterial {
  readonly learnUri?: string;
  readonly path?: string;
}

/** Open type used to define dynamic properties. */
export interface OpenProperty {
  readonly properties?: Record<string, object>;
}

/** Represents a plan item read from the gallery item package. */
export interface Plan {
  readonly description?: string;
  readonly displayName?: string;
  readonly planId?: string;
  readonly summary?: string;
}

/** Represents a offer details item read from the gallery item package. */
export interface OfferDetails {
  readonly offerId?: string;
  readonly plans?: readonly Plan[];
  readonly publisherId?: string;
}

/** Represents a product item read from the gallery item package. */
export interface Product {
  readonly displayName?: string;
  readonly legalTerms?: string;
  readonly legalTermsUri?: string;
  readonly offerDetails?: OfferDetails;
  readonly pricingDetailsUri?: string;
  readonly privacyPolicy?: string;
  readonly privacyPolicyUri?: string;
  readonly publisherDisplayName?: string;
}

/** URIs to the icon files of a gallery item. */
export interface IconFileUris {
  readonly hero?: string;
  readonly large?: string;
  readonly medium?: string;
  readonly small?: string;
  readonly wide?: string;
}

/** Properties of a gallery item. */
export interface GalleryItemProperties {
  readonly additionalProperties?: StringDictionary;
  readonly artifacts?: readonly Artifact[];
  readonly categoryIds?: readonly string[];
  readonly changedTime?: string;
  readonly createdTime?: string;
  readonly definitionTemplates?: DefinitionTemplates;
  readonly description?: string;
  readonly filters?: readonly Filter[];
  readonly iconFileUris?: IconFileUris;
  readonly identity?: string;
  readonly images?: readonly ImageGroup[];
  readonly itemDisplayName?: string;
  readonly itemName?: string;
  readonly itemType?: "GalleryItem" | "ItemGroup";
  readonly links?: readonly LinkProperties[];
  readonly longSummary?: string;
  readonly marketingMaterial?: MarketingMaterial;
  readonly metadata?: OpenProperty;
  readonly products?: readonly Product[];
  readonly properties?: StringDictionary;
  readonly publisher?: string;
  readonly publisherDisplayName?: string;
  readonly resourceGroupName?: string;
  readonly screenshotUris?: readonly string[];
  readonly summary?: string;
  readonly uiDefinitionUri?: string;
  readonly version?: string;
}

/** Properties of a gallery item resource. */
export interface GalleryItem {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: GalleryItemProperties;
  readonly tags?: StringDictionary;
  readonly type?: string;
}

/** List of gallery items. */
export interface GalleryItemList {
  readonly value?: readonly GalleryItem[];
}

/** Location of gallery item payload. */
export interface GalleryItemUriPayload {
  readonly galleryItemUri?: string;
}

/** Constructor options for {@link GalleryItemClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-05-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
}

/** Parameters identifying one gallery item. */
export interface GalleryItemRef {
  readonly subscriptionId: string;
  readonly galleryItemName: string;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2016-05-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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
 * Typed client for the Azure Stack Admin Gallery Management API.
 *
 * @example
 * const client = new GalleryItemClient({ token: process.env.AZURE_TOKEN });
 * const items = await client.listGalleryItems({ subscriptionId });
 */
export class GalleryItemClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../galleryItems` - lists gallery items. */
  async listGalleryItems(
    params: { subscriptionId: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<GalleryItemList> {
    const path = fillPath(GALLERY_ITEMS, { subscriptionId: params.subscriptionId });
    return this.send<GalleryItemList>("GET", path, {
      query: { "api-version": params.apiVersion },
      signal: options.signal,
    });
  }

  /** `POST .../galleryItems` - uploads a provider gallery item to the storage. */
  async createGalleryItem(
    params: { subscriptionId: string; apiVersion?: string; body: GalleryItemUriPayload },
    options: RequestOptions = {}
  ): Promise<GalleryItem> {
    const path = fillPath(GALLERY_ITEMS, { subscriptionId: params.subscriptionId });
    return this.send<GalleryItem>("POST", path, {
      query: { "api-version": params.apiVersion },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET .../galleryItems/{galleryItemName}` - gets a specific gallery item. */
  async getGalleryItem(
    ref: GalleryItemRef & { apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<GalleryItem> {
    const path = this.galleryItemPath(ref);
    return this.send<GalleryItem>("GET", path, {
      query: { "api-version": ref.apiVersion },
      signal: options.signal,
    });
  }

  /** `DELETE .../galleryItems/{galleryItemName}` - deletes a specific gallery item. */
  async deleteGalleryItem(
    ref: GalleryItemRef & { apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.galleryItemPath(ref);
    await this.sendRaw("DELETE", path, {
      query: { "api-version": ref.apiVersion },
      signal: options.signal,
    });
  }

  private galleryItemPath(ref: GalleryItemRef): string {
    return fillPath(GALLERY_ITEM, {
      subscriptionId: ref.subscriptionId,
      galleryItemName: ref.galleryItemName,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const version = options.query?.["api-version"] ?? this.apiVersion;
    const url = this.buildUrl(path, { ...options.query, "api-version": version });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, data: parsed };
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

/** Convenience factory mirroring `new GalleryItemClient(options)`. */
export function createClient(options: ClientOptions = {}): GalleryItemClient {
  return new GalleryItemClient(options);
}
