/**
 * Zero-dependency TypeScript SDK for the agentOS V2 customer API
 * (`apisguru-apis-letmc.com-customer-v2-customer-openapi`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. No npm package is required.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PATHS = {
  branches: "/v2/customer/{shortName}/branch/branches",
  branch: "/v2/customer/{shortName}/branch/branches/{branchID}",
  landlordAccounting: "/v2/customer/{shortName}/landlord/accounting",
  landlordDocument: "/v2/customer/{shortName}/landlord/document",
  landlordInventory: "/v2/customer/{shortName}/landlord/inventory",
  landlordInvoice: "/v2/customer/{shortName}/landlord/invoice",
  landlordCrmEntries: "/v2/customer/{shortName}/landlord/landlordcrmentries",
  landlordMaintenance: "/v2/customer/{shortName}/landlord/maintenance",
  landlordProfitLoss: "/v2/customer/{shortName}/landlord/profitloss",
  landlordRentArrears: "/v2/customer/{shortName}/landlord/rentarrears",
  landlordSas: "/v2/customer/{shortName}/landlord/sas",
  landlordSettings: "/v2/customer/{shortName}/landlord/settings",
  landlordSummary: "/v2/customer/{shortName}/landlord/summary",
  landlordTenancy: "/v2/customer/{shortName}/landlord/tenancy",
  maintenancePreference: "/v2/customer/{shortName}/landlord/tenancy/maintenance/preference",
  tenancyAgreement: "/v2/customer/{shortName}/landlord/tenancyagreement",
  photoDownload: "/v2/customer/{shortName}/photo/download",
  propertyPhotos: "/v2/customer/{shortName}/property/{propertyID}/photos",
  session: "/v2/customer/{shortName}/session",
  createLandlordLogin: "/v2/customer/{shortName}/session/createlandlordlogin",
  password: "/v2/customer/{shortName}/session/password",
  resetPassword: "/v2/customer/{shortName}/session/resetpassword",
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PATHS.branches, operationId: "BranchController_GetBranches" },
  { method: "GET", path: PATHS.branch, operationId: "BranchController_GetBranch" },
  { method: "GET", path: PATHS.landlordAccounting, operationId: "LandlordController_GetAccounts" },
  { method: "GET", path: PATHS.landlordDocument, operationId: "LandlordController_GetDocument" },
  { method: "GET", path: PATHS.landlordInventory, operationId: "LandlordController_GetInvetoryReport" },
  { method: "GET", path: PATHS.landlordInvoice, operationId: "LandlordController_GetInvoice" },
  { method: "GET", path: PATHS.landlordCrmEntries, operationId: "LandlordController_GetLandlordCrmEntries" },
  { method: "GET", path: PATHS.landlordMaintenance, operationId: "LandlordController_GetMaintenanceJobs" },
  { method: "GET", path: PATHS.landlordProfitLoss, operationId: "LandlordController_GetProfitLossReport" },
  { method: "GET", path: PATHS.landlordRentArrears, operationId: "LandlordController_GetRentArrears" },
  { method: "GET", path: PATHS.landlordSas, operationId: "LandlordController_GetSASReport" },
  { method: "GET", path: PATHS.landlordSettings, operationId: "LandlordController_GetSettings" },
  { method: "GET", path: PATHS.landlordSummary, operationId: "LandlordController_GetSummaryDetails" },
  { method: "GET", path: PATHS.landlordTenancy, operationId: "LandlordController_GetTenancy" },
  { method: "POST", path: PATHS.maintenancePreference, operationId: "LandlordController_CreateMaintenancePreference" },
  { method: "GET", path: PATHS.tenancyAgreement, operationId: "LandlordController_GetTenancyAgreementReport" },
  { method: "GET", path: PATHS.photoDownload, operationId: "PhotoController_GetPhotoDownload" },
  { method: "GET", path: PATHS.propertyPhotos, operationId: "PropertyController_GetPropertiesPhotos" },
  { method: "DELETE", path: PATHS.session, operationId: "SessionController_Logout" },
  { method: "GET", path: PATHS.session, operationId: "SessionController_GetSessionInfo" },
  { method: "POST", path: PATHS.session, operationId: "SessionController_Login" },
  { method: "POST", path: PATHS.createLandlordLogin, operationId: "SessionController_CreateLandlordLogin" },
  { method: "PUT", path: PATHS.password, operationId: "SessionController_ChangePassword" },
  { method: "POST", path: PATHS.resetPassword, operationId: "SessionController_ResetPassword" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** JSON object shape used for API payloads. */
export type JsonObject = { [key: string]: JsonValue };

/** Paging parameters shared by the collection endpoints. */
export interface PagedQuery {
  readonly offset: number;
  readonly count: number;
}

/** A tenancy scoped query. */
export interface TenancyQuery {
  readonly token: string;
  readonly tenancyID: string;
}

/** Query for `GET /photo/download`. */
export interface PhotoDownloadQuery {
  readonly token: string;
  readonly photoID: string;
  readonly width?: number;
  readonly height?: number;
}

/** Body of `POST /landlord/tenancy/maintenance/preference`. */
export interface MaintenancePreferenceInput {
  readonly token: string;
  readonly tenancyID: string;
  readonly name: string;
  readonly notes: string;
}

/** Credentials for `POST /session`. */
export interface LoginInput {
  readonly username: string;
  readonly password: string;
}

/** Payload for `POST /session/createlandlordlogin`. */
export interface CreateLandlordLoginInput {
  readonly email: string;
  readonly title: string;
  readonly forename: string;
  readonly surname: string;
  readonly propertyAddress: string;
  readonly contactDetails: string;
  readonly branchID?: string;
}

/** Payload for `PUT /session/password`. */
export interface ChangePasswordInput {
  readonly token: string;
  readonly oldPassword: string;
  readonly newPassword: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent in the `ApiKey` header. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://live-api.letmc.com";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function asJson(value: unknown): JsonValue {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry: unknown) => asJson(entry));
  }
  if (typeof value === "object") {
    const out: JsonObject = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      out[key] = asJson(entry);
    }
    return out;
  }
  return String(value);
}

function asText(value: JsonValue): string {
  if (typeof value === "string") {
    return value;
  }
  if (value === null) {
    return "";
  }
  return JSON.stringify(value);
}

/**
 * Typed client for the agentOS V2 customer API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const session = await client.login("acme", { username: "me", password: "secret" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /branch/branches` — all branches defined for a company. */
  async getBranches(shortName: string, page: PagedQuery, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      fillPath(PATHS.branches, { shortName }),
      { offset: page.offset, count: page.count },
      options
    );
  }

  /** `GET /branch/branches/{branchID}` — one branch by its unique Object ID. */
  async getBranch(shortName: string, branchID: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", fillPath(PATHS.branch, { shortName, branchID }), {}, options);
  }

  /** `GET /landlord/accounting` — accounting details for the landlord. */
  async getLandlordAccounting(shortName: string, token: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", fillPath(PATHS.landlordAccounting, { shortName }), { token }, options);
  }

  /** `GET /landlord/document` — download a document by ID. */
  async getLandlordDocument(
    shortName: string,
    params: { readonly token: string; readonly ID: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      fillPath(PATHS.landlordDocument, { shortName }),
      { token: params.token, ID: params.ID },
      options
    );
  }

  /** `GET /landlord/inventory` — inventory PDF for a tenancy. */
  async getLandlordInventory(shortName: string, tenancy: TenancyQuery, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      fillPath(PATHS.landlordInventory, { shortName }),
      { token: tenancy.token, tenancyID: tenancy.tenancyID },
      options
    );
  }

  /** `GET /landlord/invoice` — invoice PDF belonging to the landlord. */
  async getLandlordInvoice(
    shortName: string,
    params: { readonly token: string; readonly invoiceID: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      fillPath(PATHS.landlordInvoice, { shortName }),
      { token: params.token, invoiceID: params.invoiceID },
      options
    );
  }

  /** `GET /landlord/landlordcrmentries` — landlord CRM entries. */
  async getLandlordCrmEntries(shortName: string, token: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", fillPath(PATHS.landlordCrmEntries, { shortName }), { token }, options);
  }

  /** `GET /landlord/maintenance` — active maintenance jobs. */
  async getLandlordMaintenance(shortName: string, token: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", fillPath(PATHS.landlordMaintenance, { shortName }), { token }, options);
  }

  /** `GET /landlord/profitloss` — profit and loss report. */
  async getLandlordProfitLoss(shortName: string, token: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", fillPath(PATHS.landlordProfitLoss, { shortName }), { token }, options);
  }

  /** `GET /landlord/rentarrears` — rent arrears report. */
  async getLandlordRentArrears(shortName: string, token: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", fillPath(PATHS.landlordRentArrears, { shortName }), { token }, options);
  }

  /** `GET /landlord/sas` — self assessment tax report for a tax year end. */
  async getLandlordSas(
    shortName: string,
    params: { readonly token: string; readonly yearEnd: number },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      fillPath(PATHS.landlordSas, { shortName }),
      { token: params.token, yearEnd: params.yearEnd },
      options
    );
  }

  /** `GET /landlord/settings` — contact details of all linked landlords. */
  async getLandlordSettings(shortName: string, token: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", fillPath(PATHS.landlordSettings, { shortName }), { token }, options);
  }

  /** `GET /landlord/summary` — landing page summary details. */
  async getLandlordSummary(shortName: string, token: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", fillPath(PATHS.landlordSummary, { shortName }), { token }, options);
  }

  /** `GET /landlord/tenancy` — tenancy details. */
  async getLandlordTenancy(shortName: string, tenancy: TenancyQuery, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      fillPath(PATHS.landlordTenancy, { shortName }),
      { token: tenancy.token, tenancyID: tenancy.tenancyID },
      options
    );
  }

  /** `POST /landlord/tenancy/maintenance/preference` — add a maintenance preference. */
  async createMaintenancePreference(
    shortName: string,
    input: MaintenancePreferenceInput,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "POST",
      fillPath(PATHS.maintenancePreference, { shortName }),
      { token: input.token, tenancyID: input.tenancyID, name: input.name, notes: input.notes },
      options
    );
  }

  /** `GET /landlord/tenancyagreement` — tenancy agreement copy (PDF). */
  async getTenancyAgreementReport(
    shortName: string,
    tenancy: TenancyQuery,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      fillPath(PATHS.tenancyAgreement, { shortName }),
      { token: tenancy.token, tenancyID: tenancy.tenancyID },
      options
    );
  }

  /** `GET /photo/download` — download a property photo by ID. */
  async getPhotoDownload(
    shortName: string,
    params: PhotoDownloadQuery,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      fillPath(PATHS.photoDownload, { shortName }),
      { token: params.token, photoID: params.photoID, width: params.width, height: params.height },
      options
    );
  }

  /** `GET /property/{propertyID}/photos` — photos linked to a property. */
  async getPropertyPhotos(
    shortName: string,
    propertyID: string,
    params: PagedQuery & { readonly token: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      fillPath(PATHS.propertyPhotos, { shortName, propertyID }),
      { token: params.token, offset: params.offset, count: params.count },
      options
    );
  }

  /** `DELETE /session` — logout a previously logged in customer. */
  async logout(shortName: string, token: string, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", fillPath(PATHS.session, { shortName }), { token }, options);
  }

  /** `GET /session` — information about the currently logged on customer. */
  async getSessionInfo(shortName: string, token: string, options: RequestOptions = {}): Promise<string> {
    const result = await this.request("GET", fillPath(PATHS.session, { shortName }), { token }, options);
    return asText(result);
  }

  /** `POST /session` — login as a customer given username and password. */
  async login(shortName: string, credentials: LoginInput, options: RequestOptions = {}): Promise<string> {
    const result = await this.request(
      "POST",
      fillPath(PATHS.session, { shortName }),
      { username: credentials.username, password: credentials.password },
      options
    );
    return asText(result);
  }

  /** `POST /session/createlandlordlogin` — request a landlord login via the in-tray. */
  async createLandlordLogin(
    shortName: string,
    input: CreateLandlordLoginInput,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request(
      "POST",
      fillPath(PATHS.createLandlordLogin, { shortName }),
      {
        email: input.email,
        title: input.title,
        forename: input.forename,
        surname: input.surname,
        propertyAddress: input.propertyAddress,
        contactDetails: input.contactDetails,
        branchID: input.branchID,
      },
      options
    );
  }

  /** `PUT /session/password` — change the customer password. */
  async changePassword(shortName: string, input: ChangePasswordInput, options: RequestOptions = {}): Promise<void> {
    await this.request(
      "PUT",
      fillPath(PATHS.password, { shortName }),
      { token: input.token, oldPassword: input.oldPassword, newPassword: input.newPassword },
      options
    );
  }

  /** `POST /session/resetpassword` — trigger a password reset email. */
  async resetPassword(shortName: string, email: string, options: RequestOptions = {}): Promise<void> {
    await this.request("POST", fillPath(PATHS.resetPassword, { shortName }), { email }, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<JsonValue> {
    const url = this.buildUrl(path, query);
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
        if (this.apiKey !== undefined) {
          headers.set("ApiKey", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return asJson(parsed);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
