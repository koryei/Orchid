/**
 * Zero-dependency TypeScript SDK for the LinQR QR Code API
 * (`apisguru-apis-linqr.app-2.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`, `Blob` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/batch/qrcode", operationId: "qrCodeBatch_batch_qrcode_post" },
  { method: "GET", path: "/images", operationId: "imageListAll_images_get" },
  { method: "POST", path: "/images", operationId: "imageUpload_images_post" },
  { method: "DELETE", path: "/images/{id}", operationId: "imageDelete_images__id__delete" },
  { method: "GET", path: "/images/{id}", operationId: "imageList_images__id__get" },
  { method: "POST", path: "/qrcode", operationId: "dispatcher_qrcode_post" },
  { method: "POST", path: "/qrcode/contact", operationId: "dispatcher_qrcode_contact_post" },
  { method: "POST", path: "/qrcode/crypto", operationId: "dispatcher_qrcode_crypto_post" },
  { method: "POST", path: "/qrcode/email", operationId: "dispatcher_qrcode_email_post" },
  { method: "POST", path: "/qrcode/geo", operationId: "dispatcher_qrcode_geo_post" },
  { method: "POST", path: "/qrcode/phone", operationId: "dispatcher_qrcode_phone_post" },
  { method: "POST", path: "/qrcode/sms", operationId: "dispatcher_qrcode_sms_post" },
  { method: "POST", path: "/qrcode/text", operationId: "dispatcher_qrcode_text_post" },
  { method: "POST", path: "/qrcode/wifi", operationId: "dispatcher_qrcode_wifi_post" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Supported single QR Code output formats. */
export type QrFormat = "svg" | "png" | "pdf" | "ps" | "jpeg" | "webp";

/** Supported batch archive formats. */
export type BatchFormat = "zip" | "tgz";

/** QR Code error correction levels. */
export type ErrorCorrectionLevel = "L" | "M" | "Q" | "H";

/** Supported cryptocurrency payment schemes. */
export type Cryptocurrency = "bitcoin" | "bitcoincash" | "ethereum" | "litecoin" | "dash";

/** Supported WiFi security modes. */
export type WiFiSecurity = "WEP" | "WPA" | "nopass";

/** Supported geolocation URI encodings. */
export type GeolocationUriFormat = "google" | "rfc5870";

/** Background styling of the generated code. */
export interface BackgroundStyle {
  /** Background color; omitted means a transparent (or white) background. */
  readonly color?: string;
}

/** Styling of the QR Code modules. */
export interface ModuleStyle {
  readonly color?: string;
  readonly shape?: string;
}

/** Styling of the inner eyes. */
export interface InnerEyeStyle {
  readonly color?: string;
  readonly shape?: string;
}

/** Styling of the outer eyes. */
export interface OuterEyeStyle {
  readonly color?: string;
  readonly shape?: string;
}

/** Appearance of modules, eyes and background. */
export interface Style {
  readonly module?: ModuleStyle;
  readonly inner_eye?: InnerEyeStyle;
  readonly outer_eye?: OuterEyeStyle;
  readonly background?: BackgroundStyle;
}

/** Dimensions and error correction of the generated code. */
export interface Size {
  readonly width?: number;
  readonly quiet_zone?: number;
  readonly error_correction?: ErrorCorrectionLevel;
}

/** Output filename and format of a single QR Code. */
export interface OutputFile {
  readonly filename?: string;
  readonly format?: QrFormat;
}

/** Output filename and format of a batch archive. */
export interface BatchOutputFile {
  readonly filename?: string;
  readonly format?: BatchFormat;
}

/** Custom image embedded in the center of the QR Code. */
export interface EmbeddedImage {
  /** Icon name, stored image id or external URL. */
  readonly uri: string;
  /** Whether modules below the image stay visible. */
  readonly modules?: boolean;
}

/** Metadata of an image stored in LinQR storage. */
export interface ImageMetadata {
  readonly id: string;
  readonly source: string;
  readonly size: number;
  readonly created: string;
}

/** Raw binary response payload. */
export interface BinaryPayload {
  /** MIME type negotiated by the server. */
  readonly contentType: string;
  /** Raw response bytes. */
  readonly bytes: Uint8Array;
}

/** Text payload: free-form text or a URL. */
export type TextData = string;

/** WiFi access point credentials. */
export interface WiFiData {
  readonly ssid: string;
  readonly password?: string;
  readonly security?: WiFiSecurity;
  readonly hidden?: boolean;
}

/** One e-mail recipient. */
export type Recipient = string | Readonly<Record<string, string>>;

/** E-mail template. */
export interface EmailData {
  readonly to: Recipient | readonly Recipient[];
  readonly cc?: Recipient | readonly Recipient[];
  readonly bcc?: Recipient | readonly Recipient[];
  readonly subject?: string;
  readonly body?: string;
}

/** Electronic business card payload (`vcard` or `mecard`). */
export interface ContactData {
  /** Discriminator selecting the business card encoding. */
  readonly encoding: "vcard" | "mecard";
  /** Remaining optional business card fields. */
  readonly [field: string]: unknown;
}

/** Cryptocurrency payment parameters. */
export interface CryptoPaymentData {
  readonly currency: Cryptocurrency;
  readonly address: string;
  readonly amount?: number;
  readonly label?: string;
  readonly message?: string;
}

/** Telephone number payload. */
export interface PhoneData {
  readonly phone: string;
}

/** SMS payload. */
export interface SMSData {
  readonly to: string;
  readonly message?: string;
}

/** Geographic location payload. */
export interface GeolocationData {
  readonly latitude: number;
  readonly longitude: number;
  readonly format?: GeolocationUriFormat;
}

/** Every data type accepted by the automatic dispatcher. */
export type AutoData =
  | TextData
  | WiFiData
  | EmailData
  | ContactData
  | CryptoPaymentData
  | PhoneData
  | SMSData
  | GeolocationData;

/** Common request envelope shared by every generation endpoint. */
export interface QrRequest<D> {
  readonly data: D;
  readonly image?: EmbeddedImage;
  readonly size?: Size;
  readonly style?: Style;
  readonly output?: OutputFile;
}

/** Body of `POST /qrcode`. */
export type AutoQRCode = QrRequest<AutoData>;
/** Body of `POST /qrcode/text`. */
export type TextQRCode = QrRequest<TextData>;
/** Body of `POST /qrcode/wifi`. */
export type WiFiQRCode = QrRequest<WiFiData>;
/** Body of `POST /qrcode/email`. */
export type EmailQRCode = QrRequest<EmailData>;
/** Body of `POST /qrcode/contact`. */
export type ContactQRCode = QrRequest<ContactData>;
/** Body of `POST /qrcode/crypto`. */
export type CryptoPaymentQRCode = QrRequest<CryptoPaymentData>;
/** Body of `POST /qrcode/phone`. */
export type PhoneQRCode = QrRequest<PhoneData>;
/** Body of `POST /qrcode/sms`. */
export type SMSQRCode = QrRequest<SMSData>;
/** Body of `POST /qrcode/geo`. */
export type GeolocationQRCode = QrRequest<GeolocationData>;

/** Body of `POST /batch/qrcode`. */
export interface BatchQRCode {
  readonly items: readonly AutoQRCode[];
  readonly output?: BatchOutputFile;
}

/** Binary image accepted by {@link OrchidClient.imageUpload}. */
export type ImageUpload = Blob | ArrayBuffer | Uint8Array;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the primary server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request (e.g. `X-RapidAPI-Key`). */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

type BodyMode = "json" | "multipart";
type ResponseMode = "json" | "binary" | "void";

interface RequestSpec {
  readonly method: string;
  readonly path: string;
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly body?: unknown;
  readonly bodyMode?: BodyMode;
  readonly responseMode?: ResponseMode;
  readonly accept?: string;
}

const DEFAULT_BASE_URL = "https://linqr.app";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const BINARY_ACCEPT = "image/svg+xml, image/png, image/jpeg, image/webp, application/pdf";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(path: string, params?: Readonly<Record<string, string>>): string {
  if (!params) {
    return path;
  }
  return path.replace(/\{(\w+)\}/g, (_match, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function toBlobPart(image: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (image instanceof ArrayBuffer) {
    return image;
  }
  const copy = new ArrayBuffer(image.byteLength);
  new Uint8Array(copy).set(image);
  return copy;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseMaybeJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the LinQR QR Code API.
 *
 * @example
 * const client = new OrchidClient({ headers: { "X-RapidAPI-Key": key } });
 * const image = await client.qrCodeText({ data: "https://linqr.app" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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

  /** `POST /batch/qrcode` — archive of many generated QR Codes. */
  async qrCodeBatch(body: BatchQRCode, options: RequestOptions = {}): Promise<BinaryPayload> {
    return this.execute<BinaryPayload>(
      {
        method: "POST",
        path: "/batch/qrcode",
        body,
        bodyMode: "json",
        responseMode: "binary",
        accept: "application/zip, application/gzip",
      },
      options
    );
  }

  /** `GET /images` — every image stored in LinQR storage. */
  async imageListAll(options: RequestOptions = {}): Promise<ImageMetadata[]> {
    return this.execute<ImageMetadata[]>({ method: "GET", path: "/images" }, options);
  }

  /** `POST /images` — upload an image into LinQR storage. */
  async imageUpload(
    image: ImageUpload,
    filename = "image.png",
    options: RequestOptions = {}
  ): Promise<ImageMetadata> {
    const form = new FormData();
    const blob = image instanceof Blob ? image : new Blob([toBlobPart(image)]);
    form.append("image", blob, filename);
    return this.execute<ImageMetadata>(
      { method: "POST", path: "/images", body: form, bodyMode: "multipart" },
      options
    );
  }

  /** `DELETE /images/{id}` — delete a stored image. */
  async imageDelete(id: string, options: RequestOptions = {}): Promise<void> {
    await this.execute<void>(
      { method: "DELETE", path: "/images/{id}", pathParams: { id }, responseMode: "void" },
      options
    );
  }

  /** `GET /images/{id}` — metadata of one stored image. */
  async imageList(id: string, options: RequestOptions = {}): Promise<ImageMetadata> {
    return this.execute<ImageMetadata>(
      { method: "GET", path: "/images/{id}", pathParams: { id } },
      options
    );
  }

  /** `POST /qrcode` — QR Code for any automatically recognised data type. */
  async qrCode(body: AutoQRCode, options: RequestOptions = {}): Promise<BinaryPayload> {
    return this.generate("/qrcode", body, options);
  }

  /** `POST /qrcode/contact` — electronic business card QR Code. */
  async qrCodeContact(body: ContactQRCode, options: RequestOptions = {}): Promise<BinaryPayload> {
    return this.generate("/qrcode/contact", body, options);
  }

  /** `POST /qrcode/crypto` — cryptocurrency payment QR Code. */
  async qrCodeCrypto(body: CryptoPaymentQRCode, options: RequestOptions = {}): Promise<BinaryPayload> {
    return this.generate("/qrcode/crypto", body, options);
  }

  /** `POST /qrcode/email` — e-mail template QR Code. */
  async qrCodeEmail(body: EmailQRCode, options: RequestOptions = {}): Promise<BinaryPayload> {
    return this.generate("/qrcode/email", body, options);
  }

  /** `POST /qrcode/geo` — geographic location QR Code. */
  async qrCodeGeo(body: GeolocationQRCode, options: RequestOptions = {}): Promise<BinaryPayload> {
    return this.generate("/qrcode/geo", body, options);
  }

  /** `POST /qrcode/phone` — telephone number QR Code. */
  async qrCodePhone(body: PhoneQRCode, options: RequestOptions = {}): Promise<BinaryPayload> {
    return this.generate("/qrcode/phone", body, options);
  }

  /** `POST /qrcode/sms` — SMS template QR Code. */
  async qrCodeSms(body: SMSQRCode, options: RequestOptions = {}): Promise<BinaryPayload> {
    return this.generate("/qrcode/sms", body, options);
  }

  /** `POST /qrcode/text` — plain text or URL QR Code. */
  async qrCodeText(body: TextQRCode, options: RequestOptions = {}): Promise<BinaryPayload> {
    return this.generate("/qrcode/text", body, options);
  }

  /** `POST /qrcode/wifi` — WiFi credentials QR Code. */
  async qrCodeWifi(body: WiFiQRCode, options: RequestOptions = {}): Promise<BinaryPayload> {
    return this.generate("/qrcode/wifi", body, options);
  }

  private generate(path: string, body: unknown, options: RequestOptions): Promise<BinaryPayload> {
    return this.execute<BinaryPayload>(
      { method: "POST", path, body, bodyMode: "json", responseMode: "binary", accept: BINARY_ACCEPT },
      options
    );
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async execute<T>(spec: RequestSpec, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(fillPath(spec.path, spec.pathParams));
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
        headers.set("Accept", spec.accept ?? "application/json");

        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (spec.body !== undefined) {
          if (spec.bodyMode === "multipart") {
            init.body = spec.body as BodyInit;
          } else {
            headers.set("Content-Type", "application/json");
            init.body = JSON.stringify(spec.body);
          }
        }

        const response = await this.fetchFn(url, init);
        const status = response.status;

        if (!response.ok) {
          const parsed = parseMaybeJson(await response.text());
          if (RETRYABLE_STATUS.has(status) && attempt < this.maxRetries) {
            await sleep(this.retryDelay(response, attempt));
            continue;
          }
          throw new ApiError(`HTTP ${status} for ${spec.method} ${spec.path}`, status, parsed);
        }

        if (spec.responseMode === "void" || status === 204) {
          return undefined as T;
        }
        if (spec.responseMode === "binary") {
          const payload: BinaryPayload = {
            contentType: response.headers.get("content-type") ?? "application/octet-stream",
            bytes: new Uint8Array(await response.arrayBuffer()),
          };
          return payload as T;
        }
        const text = await response.text();
        if (text.length === 0) {
          return undefined as T;
        }
        try {
          return JSON.parse(text) as T;
        } catch {
          throw new ApiError("Malformed JSON response", status, text);
        }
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
    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
