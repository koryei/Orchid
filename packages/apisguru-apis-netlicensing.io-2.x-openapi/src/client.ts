/**
 * Zero-dependency TypeScript SDK for the Labs64 NetLicensing RESTful API
 * (`apisguru-apis-netlicensing.io-2.x-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Authentication is HTTP Basic (username/password or
 * apiKey/token). Hostile input is rejected by the guards in `./security`.
 */
import {
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafePathParam,
  assertSafePayload,
  redactSecrets,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/license", operationId: "listLicenses" },
  { method: "POST", path: "/license", operationId: "createLicense" },
  { method: "DELETE", path: "/license/{licenseNumber}", operationId: "deleteLicense" },
  { method: "GET", path: "/license/{licenseNumber}", operationId: "getLicense" },
  { method: "POST", path: "/license/{licenseNumber}", operationId: "updateLicense" },
  { method: "GET", path: "/licensee", operationId: "listLicensees" },
  { method: "POST", path: "/licensee", operationId: "createLicensee" },
  { method: "DELETE", path: "/licensee/{licenseeNumber}", operationId: "deleteLicensee" },
  { method: "GET", path: "/licensee/{licenseeNumber}", operationId: "getLicensee" },
  { method: "POST", path: "/licensee/{licenseeNumber}", operationId: "updateLicensee" },
  { method: "POST", path: "/licensee/{licenseeNumber}/transfer", operationId: "transferLicenses" },
  { method: "POST", path: "/licensee/{licenseeNumber}/validate", operationId: "validateLicensee" },
  { method: "GET", path: "/licensetemplate", operationId: "listLicenseTemplates" },
  { method: "POST", path: "/licensetemplate", operationId: "createLicenseTemplate" },
  { method: "DELETE", path: "/licensetemplate/{licenseTemplateNumber}", operationId: "deleteLicenseTemplate" },
  { method: "GET", path: "/licensetemplate/{licenseTemplateNumber}", operationId: "getLicenseTemplate" },
  { method: "POST", path: "/licensetemplate/{licenseTemplateNumber}", operationId: "updateLicenseTemplate" },
  { method: "GET", path: "/paymentmethod", operationId: "listPaymentMethods" },
  { method: "GET", path: "/paymentmethod/{paymentMethodNumber}", operationId: "getPaymentMethod" },
  { method: "POST", path: "/paymentmethod/{paymentMethodNumber}", operationId: "updatePaymentMethod" },
  { method: "GET", path: "/product", operationId: "listProducts" },
  { method: "POST", path: "/product", operationId: "createProduct" },
  { method: "DELETE", path: "/product/{productNumber}", operationId: "deleteProduct" },
  { method: "GET", path: "/product/{productNumber}", operationId: "productNumber" },
  { method: "POST", path: "/product/{productNumber}", operationId: "updateProduct" },
  { method: "GET", path: "/productmodule", operationId: "listProductModules" },
  { method: "POST", path: "/productmodule", operationId: "createProductModule" },
  { method: "DELETE", path: "/productmodule/{productModuleNumber}", operationId: "deleteProductModule" },
  { method: "GET", path: "/productmodule/{productModuleNumber}", operationId: "getProductModule" },
  { method: "POST", path: "/productmodule/{productModuleNumber}", operationId: "updateProductModule" },
  { method: "GET", path: "/token", operationId: "listTokens" },
  { method: "POST", path: "/token", operationId: "createToken" },
  { method: "DELETE", path: "/token/{tokenNumber}", operationId: "deleteToken" },
  { method: "GET", path: "/token/{tokenNumber}", operationId: "getToken" },
  { method: "GET", path: "/transaction", operationId: "listTransactions" },
  { method: "POST", path: "/transaction", operationId: "createTransaction" },
  { method: "GET", path: "/transaction/{transactionNumber}", operationId: "getTransaction" },
  { method: "POST", path: "/transaction/{transactionNumber}", operationId: "updateTransaction" },
  { method: "GET", path: "/utility/licenseTypes", operationId: "licenseTypes" },
  { method: "GET", path: "/utility/licensingModels", operationId: "licensingModels" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted inside a form-urlencoded request body. */
export type FormValue = string | number | boolean | readonly string[] | null | undefined;

/** Form-urlencoded request body. */
export type FormBody = Readonly<Record<string, FormValue>>;

/** Path parameter map used to expand `/license/{licenseNumber}` templates. */
export type PathParams = Readonly<Record<string, string>>;

/** A single NetLicensing entity as returned by the API. */
export interface NetLicensingItem {
  readonly type?: string;
  readonly [key: string]: unknown;
}

/** Status/notification entry of a NetLicensing response. */
export interface NetLicensingInfo {
  readonly type?: string;
  readonly value?: string;
  readonly id?: string;
  readonly [key: string]: unknown;
}

/** Envelope returned by every NetLicensing operation. */
export interface NetLicensingEnvelope {
  readonly infos?: { readonly info?: NetLicensingInfo | readonly NetLicensingInfo[] };
  readonly items?: { readonly item?: NetLicensingItem | readonly NetLicensingItem[] };
}

/** A username/password pair produced by a credential refresh callback. */
export interface AuthCredentials {
  readonly username: string;
  readonly password: string;
}

/** Constructor options for {@link NetLicensingClient}. */
export interface ClientOptions {
  baseUrl?: string;
  username?: string;
  password?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
  refresh?: () => Promise<AuthCredentials>;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Parameters of `POST /license`. */
export type LicenseCreateParams = {
  licenseeNumber: string;
  licenseTemplateNumber: string;
  active: boolean;
  number?: string;
  name?: string;
  parentfeature?: string;
  quantity?: string;
  usedQuantity?: string;
  startDate?: string;
  timeVolume?: string;
  timeVolumePeriod?: string;
  price?: number;
  currency?: string;
  hidden?: boolean;
};

/** Parameters of `POST /license/{licenseNumber}`. */
export type LicenseUpdateParams = {
  active?: boolean;
  number?: string;
  name?: string;
  parentfeature?: string;
  quantity?: string;
  usedQuantity?: string;
  startDate?: string;
  timeVolume?: string;
  timeVolumePeriod?: string;
  price?: number;
  currency?: string;
  hidden?: boolean;
};

/** Parameters of `POST /licensee`. */
export type LicenseeCreateParams = {
  productNumber: string;
  active: boolean;
  number?: string;
  name?: string;
  markedForTransfer?: boolean;
};

/** Parameters of `POST /licensee/{licenseeNumber}`. */
export type LicenseeUpdateParams = {
  active?: boolean;
  number?: string;
  name?: string;
  markedForTransfer?: boolean;
};

/** Parameters of `POST /licensee/{licenseeNumber}/transfer`. */
export type LicenseeTransferParams = { sourceLicenseeNumber: string };

/** Parameters of `POST /licensee/{licenseeNumber}/validate`. */
export type LicenseeValidateParams = {
  action?: "checkOut" | "checkIn";
  licenseeName?: string;
  nodeSecret?: string;
  productModuleNumber?: string;
  productNumber?: string;
  sessionId?: string;
};

/** Parameters of `POST /licensetemplate`. */
export type LicenseTemplateCreateParams = {
  productModuleNumber: string;
  name: string;
  active: boolean;
  licenseType: string;
  automatic?: boolean;
  currency?: string;
  hidden?: boolean;
  hideLicenses?: boolean;
  maxSessions?: string;
  number?: string;
  price?: number;
  quantity?: string;
  quota?: string;
  timeVolume?: string;
  timeVolumePeriod?: string;
};

/** Parameters of `POST /licensetemplate/{licenseTemplateNumber}`. */
export type LicenseTemplateUpdateParams = {
  name?: string;
  active?: boolean;
  licenseType?: string;
  automatic?: boolean;
  currency?: string;
  hidden?: boolean;
  hideLicenses?: boolean;
  maxSessions?: string;
  number?: string;
  price?: number;
  quantity?: string;
  quota?: string;
  timeVolume?: string;
  timeVolumePeriod?: string;
};

/** Parameters of `POST /paymentmethod/{paymentMethodNumber}`. */
export type PaymentMethodUpdateParams = { active?: boolean; "paypal.subject"?: string };

/** Parameters of `POST /product`. */
export type ProductCreateParams = {
  active: boolean;
  name: string;
  version: string;
  number?: string;
  description?: string;
  licenseeAutoCreate?: boolean;
  licensingInfo?: string;
  vatMode?: "GROSS" | "NET";
};

/** Parameters of `POST /product/{productNumber}`. */
export type ProductUpdateParams = {
  active?: boolean;
  name?: string;
  version?: string;
  number?: string;
  description?: string;
  licenseeAutoCreate?: boolean;
  licensingInfo?: string;
  vatMode?: "GROSS" | "NET";
};

/** Parameters of `POST /productmodule`. */
export type ProductModuleCreateParams = {
  productNumber: string;
  active: boolean;
  name: string;
  licensingModel: string;
  number?: string;
  licenseTemplate?: readonly string[];
  nodeSecretMode?: readonly string[];
  maxCheckoutValidity?: number;
  redThreshold?: number;
  yellowThreshold?: number;
};

/** Parameters of `POST /productmodule/{productModuleNumber}`. */
export type ProductModuleUpdateParams = {
  active?: boolean;
  name?: string;
  licensingModel?: string;
  number?: string;
  licenseTemplate?: readonly string[];
  nodeSecretMode?: readonly string[];
  maxCheckoutValidity?: number;
  redThreshold?: number;
  yellowThreshold?: number;
};

/** Parameters of `POST /token`. */
export type TokenCreateParams = {
  tokenType: "DEFAULT" | "SHOP" | "APIKEY";
  action?: "licenseeLogin";
  apiKeyRole?:
    | "ROLE_APIKEY_LICENSEE"
    | "ROLE_APIKEY_ANALYTICS"
    | "ROLE_APIKEY_OPERATION"
    | "ROLE_APIKEY_MAINTENANCE"
    | "ROLE_APIKEY_ADMIN";
  cancelURL?: string;
  cancelURLTitle?: string;
  licenseTemplateNumber?: string;
  licenseeNumber?: string;
  predefinedShoppingItem?: string;
  privateKey?: string;
  productNumber?: string;
  successURL?: string;
  successURLTitle?: string;
  type?: "ACTION";
};

/** Parameters of `POST /transaction`. */
export type TransactionCreateParams = {
  active: boolean;
  status: "CANCELLED" | "CLOSED" | "PENDING";
  source: "SHOP";
  dateClosed?: string;
  dateCreated?: string;
  licenseeNumber?: string;
  number?: string;
  paymentMethod?: string;
};

/** Parameters of `POST /transaction/{transactionNumber}`. */
export type TransactionUpdateParams = {
  active?: boolean;
  status?: "CANCELLED" | "CLOSED" | "PENDING";
  source?: "SHOP";
  dateClosed?: string;
  dateCreated?: string;
  number?: string;
  paymentMethod?: string;
};

/** Error thrown for non-2xx responses, malformed payloads or aborted calls. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryable: boolean;

  constructor(message: string, status: number, body: unknown, retryable = false) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.retryable = retryable;
  }
}

/** Error thrown when a request is aborted by a deadline or a caller signal. */
export class AbortError extends ApiError {
  constructor(message = "Request aborted") {
    super(message, 0, undefined, false);
    this.name = "AbortError";
  }
}

const DEFAULT_BASE_URL = "https://go.netlicensing.io/core/v2/rest";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

interface RequestInit2 {
  path?: PathParams;
  query?: Readonly<Record<string, QueryValue>>;
  form?: FormBody;
}

interface AuthSnapshot {
  readonly header: string | undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function abortReason(signal: AbortSignal): unknown {
  const reason: unknown = signal.reason;
  if (reason !== undefined) {
    return reason;
  }
  return new AbortError();
}

/**
 * Resolve a `Retry-After` header. Accepts delay-seconds and HTTP-date forms;
 * anything unparseable or negative resolves to `undefined`.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | undefined {
  if (value === null) {
    return undefined;
  }
  const raw = value.trim();
  if (raw.length === 0) {
    return undefined;
  }
  if (/^\d+$/.test(raw)) {
    return Number(raw) * 1000;
  }
  const date = Date.parse(raw);
  if (Number.isNaN(date)) {
    return undefined;
  }
  return Math.max(0, date - now);
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  assertSafePayload(text);
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(path: string, params: PathParams): string {
  return path.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafePathParam(key, value));
  });
}

function encodeForm(body: FormBody | undefined): URLSearchParams {
  const form = new URLSearchParams();
  if (!body) {
    return form;
  }
  for (const [key, value] of Object.entries(body)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        form.append(key, String(entry));
      }
    } else {
      form.append(key, String(value));
    }
  }
  return form;
}

/**
 * Typed client for the Labs64 NetLicensing RESTful API.
 *
 * Every request is bounded by `timeoutMs`, retried for `429/502/503/504`
 * (honouring `Retry-After`), and authorized through a single-flight credential
 * refresh so concurrent calls share exactly one refresh round-trip.
 *
 * @example
 * const client = new NetLicensingClient({ username: "demo", password: "demo" });
 * const products = await client.listProducts();
 */
export class NetLicensingClient {
  readonly baseUrl: string;
  private authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshFn: (() => Promise<AuthCredentials>) | undefined;
  private secrets: readonly string[];
  private pendingRefresh: Promise<AuthSnapshot> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshFn = options.refresh;
    for (const [name, value] of Object.entries(this.headers)) {
      assertSafeHeader(name, value);
    }

    const user = options.apiKey !== undefined ? "apiKey" : options.username;
    const secret = options.apiKey !== undefined ? options.apiKey : options.password;
    this.secrets = [options.apiKey, options.password, secret].filter(
      (entry): entry is string => entry !== undefined && entry.length > 0
    );
    for (const part of [user, secret]) {
      if (part !== undefined) {
        assertSafeHeader("Authorization", part);
      }
    }
    this.authorization =
      user !== undefined ? `Basic ${btoa(`${user}:${secret ?? ""}`)}` : undefined;
  }

  /** Current `Authorization` header value (undefined when anonymous). */
  get authorizationHeader(): string | undefined {
    return this.authorization;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = assertSafeBaseUrl(this.baseUrl).replace(/\/$/, "");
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

  // --- License ---------------------------------------------------------

  /** `GET /license` — list all Licenses of the current Vendor. */
  listLicenses(options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/license", {}, options);
  }

  /** `POST /license` — create a License. */
  createLicense(body: LicenseCreateParams, options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("POST", "/license", { form: body }, options);
  }

  /** `GET /license/{licenseNumber}` — get a License. */
  getLicense(licenseNumber: string, options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/license/{licenseNumber}", { path: { licenseNumber } }, options);
  }

  /** `POST /license/{licenseNumber}` — update a License. */
  updateLicense(
    licenseNumber: string,
    body: LicenseUpdateParams,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request("POST", "/license/{licenseNumber}", { path: { licenseNumber }, form: body }, options);
  }

  /** `DELETE /license/{licenseNumber}` — delete a License. */
  deleteLicense(licenseNumber: string, options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("DELETE", "/license/{licenseNumber}", { path: { licenseNumber } }, options);
  }

  // --- Licensee --------------------------------------------------------

  /** `GET /licensee` — list all Licensees of the current Vendor. */
  listLicensees(options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/licensee", {}, options);
  }

  /** `POST /licensee` — create a Licensee. */
  createLicensee(body: LicenseeCreateParams, options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("POST", "/licensee", { form: body }, options);
  }

  /** `GET /licensee/{licenseeNumber}` — get a Licensee. */
  getLicensee(licenseeNumber: string, options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/licensee/{licenseeNumber}", { path: { licenseeNumber } }, options);
  }

  /** `POST /licensee/{licenseeNumber}` — update a Licensee. */
  updateLicensee(
    licenseeNumber: string,
    body: LicenseeUpdateParams,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request("POST", "/licensee/{licenseeNumber}", { path: { licenseeNumber }, form: body }, options);
  }

  /** `DELETE /licensee/{licenseeNumber}` — delete a Licensee. */
  deleteLicensee(
    licenseeNumber: string,
    forceCascade?: boolean,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request(
      "DELETE",
      "/licensee/{licenseeNumber}",
      { path: { licenseeNumber }, query: { forceCascade } },
      options
    );
  }

  /** `POST /licensee/{licenseeNumber}/transfer` — transfer Licenses between Licensees. */
  transferLicenses(
    licenseeNumber: string,
    body: LicenseeTransferParams,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request(
      "POST",
      "/licensee/{licenseeNumber}/transfer",
      { path: { licenseeNumber }, form: body },
      options
    );
  }

  /** `POST /licensee/{licenseeNumber}/validate` — validate active Licenses of a Licensee. */
  validateLicensee(
    licenseeNumber: string,
    body: LicenseeValidateParams = {},
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request(
      "POST",
      "/licensee/{licenseeNumber}/validate",
      { path: { licenseeNumber }, form: body },
      options
    );
  }

  // --- License Template ------------------------------------------------

  /** `GET /licensetemplate` — list all License Templates of the current Vendor. */
  listLicenseTemplates(options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/licensetemplate", {}, options);
  }

  /** `POST /licensetemplate` — create a License Template. */
  createLicenseTemplate(
    body: LicenseTemplateCreateParams,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request("POST", "/licensetemplate", { form: body }, options);
  }

  /** `GET /licensetemplate/{licenseTemplateNumber}` — get a License Template. */
  getLicenseTemplate(
    licenseTemplateNumber: string,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/licensetemplate/{licenseTemplateNumber}", { path: { licenseTemplateNumber } }, options);
  }

  /** `POST /licensetemplate/{licenseTemplateNumber}` — update a License Template. */
  updateLicenseTemplate(
    licenseTemplateNumber: string,
    body: LicenseTemplateUpdateParams,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request(
      "POST",
      "/licensetemplate/{licenseTemplateNumber}",
      { path: { licenseTemplateNumber }, form: body },
      options
    );
  }

  /** `DELETE /licensetemplate/{licenseTemplateNumber}` — delete a License Template. */
  deleteLicenseTemplate(
    licenseTemplateNumber: string,
    forceCascade?: boolean,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request(
      "DELETE",
      "/licensetemplate/{licenseTemplateNumber}",
      { path: { licenseTemplateNumber }, query: { forceCascade } },
      options
    );
  }

  // --- Payment Method --------------------------------------------------

  /** `GET /paymentmethod` — list all Payment Methods of the current Vendor. */
  listPaymentMethods(options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/paymentmethod", {}, options);
  }

  /** `GET /paymentmethod/{paymentMethodNumber}` — get a Payment Method. */
  getPaymentMethod(paymentMethodNumber: string, options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/paymentmethod/{paymentMethodNumber}", { path: { paymentMethodNumber } }, options);
  }

  /** `POST /paymentmethod/{paymentMethodNumber}` — update a Payment Method. */
  updatePaymentMethod(
    paymentMethodNumber: string,
    body: PaymentMethodUpdateParams,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request(
      "POST",
      "/paymentmethod/{paymentMethodNumber}",
      { path: { paymentMethodNumber }, form: body },
      options
    );
  }

  // --- Product ---------------------------------------------------------

  /** `GET /product` — list all Products of the current Vendor. */
  listProducts(options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/product", {}, options);
  }

  /** `POST /product` — create a Product. */
  createProduct(body: ProductCreateParams, options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("POST", "/product", { form: body }, options);
  }

  /** `GET /product/{productNumber}` — get a Product. */
  getProduct(productNumber: string, options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/product/{productNumber}", { path: { productNumber } }, options);
  }

  /** `POST /product/{productNumber}` — update a Product. */
  updateProduct(
    productNumber: string,
    body: ProductUpdateParams,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request("POST", "/product/{productNumber}", { path: { productNumber }, form: body }, options);
  }

  /** `DELETE /product/{productNumber}` — delete a Product. */
  deleteProduct(
    productNumber: string,
    forceCascade?: boolean,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request(
      "DELETE",
      "/product/{productNumber}",
      { path: { productNumber }, query: { forceCascade } },
      options
    );
  }

  // --- Product Module --------------------------------------------------

  /** `GET /productmodule` — list all Product Modules of the current Vendor. */
  listProductModules(options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/productmodule", {}, options);
  }

  /** `POST /productmodule` — create a Product Module. */
  createProductModule(
    body: ProductModuleCreateParams,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request("POST", "/productmodule", { form: body }, options);
  }

  /** `GET /productmodule/{productModuleNumber}` — get a Product Module. */
  getProductModule(productModuleNumber: string, options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/productmodule/{productModuleNumber}", { path: { productModuleNumber } }, options);
  }

  /** `POST /productmodule/{productModuleNumber}` — update a Product Module. */
  updateProductModule(
    productModuleNumber: string,
    body: ProductModuleUpdateParams,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request(
      "POST",
      "/productmodule/{productModuleNumber}",
      { path: { productModuleNumber }, form: body },
      options
    );
  }

  /** `DELETE /productmodule/{productModuleNumber}` — delete a Product Module. */
  deleteProductModule(
    productModuleNumber: string,
    forceCascade?: boolean,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request(
      "DELETE",
      "/productmodule/{productModuleNumber}",
      { path: { productModuleNumber }, query: { forceCascade } },
      options
    );
  }

  // --- Token -----------------------------------------------------------

  /** `GET /token` — list all tokens of the current Vendor. */
  listTokens(options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/token", {}, options);
  }

  /** `POST /token` — create a token. */
  createToken(body: TokenCreateParams, options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("POST", "/token", { form: body }, options);
  }

  /** `GET /token/{tokenNumber}` — get a token. */
  getToken(tokenNumber: string, options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/token/{tokenNumber}", { path: { tokenNumber } }, options);
  }

  /** `DELETE /token/{tokenNumber}` — delete a token. */
  deleteToken(tokenNumber: string, options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("DELETE", "/token/{tokenNumber}", { path: { tokenNumber } }, options);
  }

  // --- Transaction -----------------------------------------------------

  /** `GET /transaction` — list all Transactions of the current Vendor. */
  listTransactions(options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/transaction", {}, options);
  }

  /** `POST /transaction` — create a Transaction. */
  createTransaction(body: TransactionCreateParams, options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("POST", "/transaction", { form: body }, options);
  }

  /** `GET /transaction/{transactionNumber}` — get a Transaction. */
  getTransaction(transactionNumber: string, options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/transaction/{transactionNumber}", { path: { transactionNumber } }, options);
  }

  /** `POST /transaction/{transactionNumber}` — update a Transaction. */
  updateTransaction(
    transactionNumber: string,
    body: TransactionUpdateParams,
    options: RequestOptions = {}
  ): Promise<NetLicensingEnvelope> {
    return this.request(
      "POST",
      "/transaction/{transactionNumber}",
      { path: { transactionNumber }, form: body },
      options
    );
  }

  // --- Utility ---------------------------------------------------------

  /** `GET /utility/licenseTypes` — list License Types supported by the service. */
  licenseTypes(options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/utility/licenseTypes", {}, options);
  }

  /** `GET /utility/licensingModels` — list licensing models supported by the service. */
  licensingModels(options: RequestOptions = {}): Promise<NetLicensingEnvelope> {
    return this.request("GET", "/utility/licensingModels", {}, options);
  }

  // --- Internals -------------------------------------------------------

  /**
   * Single-flight credential refresh: concurrent callers share one in-flight
   * refresh promise, so N racing requests trigger exactly one refresh.
   */
  refreshAuth(): Promise<AuthSnapshot> {
    if (this.refreshFn === undefined) {
      return Promise.resolve({ header: this.authorization });
    }
    if (this.pendingRefresh !== null) {
      return this.pendingRefresh;
    }
    const pending = this.refreshFn().then(
      (credentials) => {
        assertSafeHeader("Authorization", credentials.username);
        assertSafeHeader("Authorization", credentials.password);
        this.authorization = `Basic ${btoa(`${credentials.username}:${credentials.password}`)}`;
        this.secrets = [...this.secrets, credentials.password];
        this.pendingRefresh = null;
        return { header: this.authorization };
      },
      (error: unknown) => {
        this.pendingRefresh = null;
        throw error;
      }
    );
    this.pendingRefresh = pending;
    return pending;
  }

  private sanitize(error: unknown, method: string, resolvedPath: string): Error {
    const fallback = `Request failed: ${method} ${resolvedPath}`;
    const raw = error instanceof Error ? error.message : fallback;
    return new ApiError(redactSecrets(raw, this.secrets), error instanceof ApiError ? error.status : 0, undefined);
  }

  private async request<T>(
    method: string,
    path: string,
    init: RequestInit2,
    options: RequestOptions
  ): Promise<T> {
    const resolvedPath = fillPath(path, init.path ?? {});
    const url = this.buildUrl(resolvedPath, init.query);
    const body = init.form === undefined ? undefined : encodeForm(init.form).toString();
    let refreshed = false;

    for (let attempt = 0; ; attempt += 1) {
      if (options.signal?.aborted) {
        throw abortReason(options.signal);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new AbortError("Request timed out")), this.timeoutMs);
      const forwardAbort = (): void => controller.abort(abortReason(options.signal as AbortSignal));
      options.signal?.addEventListener("abort", forwardAbort, { once: true });

      let retryAfterMs: number | undefined;
      let authExpired = false;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeHeader(key, key), assertSafeHeader(key, value));
        }
        headers.set("Accept", "application/json");
        if (this.authorization !== undefined) {
          headers.set("Authorization", this.authorization);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.refreshFn !== undefined && !refreshed) {
          refreshed = true;
          authExpired = true;
        } else if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          retryAfterMs = this.retryDelay(response, attempt, retryAfterMs);
        } else {
          throw new ApiError(
            `HTTP ${response.status} for ${method} ${resolvedPath}`,
            response.status,
            parsed,
            RETRYABLE_STATUS.has(response.status)
          );
        }
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (controller.signal.aborted || options.signal?.aborted) {
          const reason = controller.signal.aborted ? abortReason(controller.signal) : abortReason(options.signal as AbortSignal);
          if (reason instanceof Error) {
            throw reason;
          }
          throw new AbortError();
        }
        if (attempt >= this.maxRetries) {
          throw this.sanitize(error, method, resolvedPath);
        }
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }

      if (authExpired) {
        await this.refreshAuth();
        continue;
      }
      await sleep(retryAfterMs ?? this.baseDelayMs * (attempt + 1));
    }
  }

  private retryDelay(response: Response, attempt: number, seen?: number): number {
    const header = parseRetryAfter(response.headers.get("Retry-After"));
    const delay = header ?? seen ?? this.baseDelayMs * (attempt + 1);
    return Math.min(delay, MAX_RETRY_DELAY_MS);
  }
}

/** Convenience factory mirroring `new NetLicensingClient(options)`. */
export function createClient(options: ClientOptions = {}): NetLicensingClient {
  return new NetLicensingClient(options);
}
