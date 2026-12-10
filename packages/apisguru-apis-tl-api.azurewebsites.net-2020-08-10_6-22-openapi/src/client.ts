/**
 * Zero-dependency TypeScript SDK for the TL API (tl-api.azurewebsites.net).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue>;

export interface ApiResponse<T = unknown> {
  isError?: boolean;
  message?: string | null;
  responseException?: unknown;
  result?: T;
  statusCode?: number;
  version?: string | null;
}

export interface StatusDTO {
  messageId?: string | null;
  statusText?: string | null;
  url?: string | null;
}

export interface MessageStatus {
  messageId?: string | null;
  referenceId?: number;
  source?: unknown;
  statusId?: number;
  statusText?: string | null;
}

export interface GymDTO {
  externalGymNumber?: number;
  gymId?: number;
  gymName?: string | null;
  location?: string | null;
}

export interface GymArticleDetailsDTO {
  articleId?: number;
  availableQty?: number;
  createdUser?: string | null;
  employeeDiscount?: number;
  employeePrice?: number;
  gymId?: number;
  gymIdList?: string | null;
  gymName?: string | null;
  id?: number;
  isDefault?: boolean;
  isInventoryItem?: boolean;
  isObsolete?: boolean;
  modifiedUser?: string | null;
  reorderLevel?: number;
  revenueAccountId?: number;
  sellingPrice?: number;
}

export interface MeasureUnitDTO {
  id?: number;
  name?: string | null;
  type?: string | null;
}

export interface ArticleDTO {
  activeStatus?: boolean;
  applyForAllGyms?: boolean;
  articleId?: number;
  availableGyms?: GymDTO[];
  availableQty?: number;
  barcode?: string | null;
  createdDate?: string;
  createdUser?: string | null;
  cronExpression?: string | null;
  description?: string | null;
  discount?: number;
  employeeDiscount?: number;
  employeePrice?: number;
  gymArticles?: GymArticleDetailsDTO[] | null;
  isAddOn?: boolean;
  isInventoryItem?: boolean;
  isObsolete?: boolean;
  measureUnit?: string;
  modifiedDate?: string;
  modifiedUser?: string | null;
  name?: string;
  number?: number;
  price?: number;
  reorderLevel?: number;
  revenueAccountId?: number;
  sellingPrice?: number;
  tags?: string | null;
  type?: string;
  vat?: number;
  vatApplicable?: boolean;
}

export interface PackageItemDTO {
  articleId?: number;
  articleName?: string | null;
  articleNumber?: number;
  articlePrice?: number;
  endOrder?: number;
  isIncludeServiceInCharge?: boolean;
  measureUnit?: string | null;
  numberOfItems?: number;
  startOrder?: number;
}

export interface PackageDTO {
  addOns?: PackageItemDTO[] | null;
  addonFee?: number;
  applyForAllGyms?: boolean;
  availableGyms?: GymDTO[] | null;
  bindingPeriod?: number;
  createdDate?: string;
  createdUser?: string | null;
  description?: string | null;
  endDate?: string;
  expireInMonths?: number;
  features?: string | null;
  freeMonths?: number;
  instructionsToGymUsers?: string | null;
  instructionsToWebUsers?: string | null;
  isActive?: boolean;
  isAtg?: boolean;
  isAutoRenew?: boolean;
  isFirstMonthFree?: boolean;
  isRegistrationFee?: boolean;
  isRestAmount?: boolean;
  isShownInMobile?: boolean;
  isSponsorPackage?: boolean;
  maximumGiveAwayRestAmount?: number;
  memberCanAddAddOns?: boolean;
  memberCanLeaveWithinFreePeriod?: boolean;
  memberCanRemoveAddOns?: boolean;
  modifiedDate?: string;
  modifiedUser?: string | null;
  monthlyFee?: number;
  nextPackageNumber?: number;
  numberOfInstallments?: number;
  numberOfVisits?: number;
  packageId?: number;
  packageName?: string;
  packageNumber?: string | null;
  packageType?: string;
  perVisitPrice?: number;
  registrationFee?: number;
  serviceFee?: number;
  shownInWeb?: boolean;
  startDate?: string;
  tags?: string | null;
  totalPrice?: number;
}

export interface MemberDTO {
  name?: string | null;
}

export interface LoginDTO {
  password?: string | null;
  remember?: boolean;
  username?: string | null;
}

export interface ArticleDeleteParams {
  ArticleId?: number;
}

export interface ArticleGetAddonsParams {
  searchText?: string;
  gymIds?: string;
  type?: string;
  limit?: number;
  offset?: number;
}

export interface ArticleSearchParams {
  searchText?: string;
  gymId?: number;
  type?: string;
  orderBy?: string;
  limit?: number;
  offset?: number;
  activeStatus?: number;
}

export interface ArticleUpdateStatusParams {
  ArticleId?: number;
  status?: number;
  userName?: string;
}

export interface PackageIdParams {
  packageId?: number;
}

export interface PackageDeleteParams {
  PackageId?: number;
}

export interface PackageSearchParams {
  searchText?: string;
  gymId?: number;
  type?: string;
  orderBy?: string;
  limit?: number;
  offset?: number;
  activeStatus?: number;
  categoryId?: number;
  startpPrice?: number;
  endPrice?: number;
  requestSource?: number;
}

export interface PackageUpdateStatusParams {
  packageId?: number;
  status?: number;
  userName?: string;
}

export interface StatusGetParams {
  messageId?: string;
}

export interface UserUpsertParams {
  UserId?: number;
  AccountNumber?: string;
  GymNumber?: string;
  ExternalEntityNumber?: string;
  Name?: string;
  Number?: string;
  IntroduceBy?: number;
  Guardian?: number;
  TypeId?: number;
}

export interface ClientOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  accessToken?: string;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/api/Article", operationId: "Article_Delete" },
  { method: "POST", path: "/api/Article", operationId: "Article_Post" },
  { method: "PUT", path: "/api/Article", operationId: "Article_Put" },
  { method: "PUT", path: "/api/Article/ArticleGymDetails", operationId: "Article_UpdateArticleGymDetails" },
  { method: "GET", path: "/api/Article/GetAddons", operationId: "Article_GetAddons" },
  { method: "GET", path: "/api/Article/GymArticle/{articleId}/{gymId}", operationId: "Article_GymArticleDetails" },
  { method: "POST", path: "/api/Article/MeasureUnit", operationId: "Article_AddMeasureUnit" },
  { method: "GET", path: "/api/Article/MeasureUnits", operationId: "Article_GetMeasureUnits" },
  { method: "GET", path: "/api/Article/RevenueAccounts", operationId: "Article_GetRevenueAccounts" },
  { method: "GET", path: "/api/Article/Search", operationId: "Article_Search" },
  { method: "PUT", path: "/api/Article/UpdateStatus", operationId: "Article_UpdateStatus" },
  { method: "GET", path: "/api/Article/{articleID}", operationId: "Article_get" },
  { method: "POST", path: "/api/Auth/login", operationId: "Auth_Login" },
  { method: "GET", path: "/api/Gym/{gymID}", operationId: "Gym_get" },
  { method: "GET", path: "/api/Membership", operationId: "Membership_Get" },
  { method: "POST", path: "/api/Membership", operationId: "Membership_Post" },
  { method: "DELETE", path: "/api/Package", operationId: "Package_Delete" },
  { method: "GET", path: "/api/Package", operationId: "Package_Get" },
  { method: "POST", path: "/api/Package", operationId: "Package_Post" },
  { method: "PUT", path: "/api/Package", operationId: "Package_Put" },
  { method: "GET", path: "/api/Package/Search", operationId: "Package_Search" },
  { method: "PUT", path: "/api/Package/UpdateStatus", operationId: "Package_UpdateStatus" },
  { method: "GET", path: "/api/Status", operationId: "Status_Get" },
  { method: "GET", path: "/api/Test", operationId: "Test_get" },
  { method: "GET", path: "/api/User", operationId: "User_Get" },
  { method: "POST", path: "/api/User/registerUser", operationId: "User_registerUser" },
  { method: "PUT", path: "/api/User/updateuser", operationId: "User_updateUser" },
];

const DEFAULT_BASE_URL = "https://tl-api.azurewebsites.net";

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

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function toQueryString(value: QueryValue): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  return String(value);
}

function buildUrl(baseUrl: string, path: string, query: QueryParams): string {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, raw] of Object.entries(query)) {
    const value = toQueryString(raw);
    if (value !== undefined) url.searchParams.set(key, value);
  }
  return url.toString();
}

function fillPath(template: string, values: Record<string, string | number | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    if (!Object.prototype.hasOwnProperty.call(values, key)) {
      throw new Error(`Unknown path parameter: ${key}`);
    }
    const value = values[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodeURIComponent(String(value));
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class TlApiClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly accessToken: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryParams = {},
    body?: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.accessToken) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
      }
      if (payload !== undefined) headers.set("Content-Type", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) return text as T;
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await delay(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
    throw new ApiError("Request failed", 0, undefined);
  }

  /** DELETE /api/Article */
  deleteArticle(params: ArticleDeleteParams = {}): Promise<ApiResponse<number>> {
    return this.request("DELETE", "/api/Article", { ...params });
  }

  /** POST /api/Article */
  createArticle(article: ArticleDTO): Promise<ApiResponse<StatusDTO>> {
    return this.request("POST", "/api/Article", {}, article);
  }

  /** PUT /api/Article */
  updateArticle(article: ArticleDTO): Promise<ApiResponse<StatusDTO>> {
    return this.request("PUT", "/api/Article", {}, article);
  }

  /** PUT /api/Article/ArticleGymDetails */
  updateArticleGymDetails(details: GymArticleDetailsDTO[]): Promise<ApiResponse<StatusDTO>> {
    return this.request("PUT", "/api/Article/ArticleGymDetails", {}, details);
  }

  /** GET /api/Article/GetAddons */
  getAddons(params: ArticleGetAddonsParams = {}): Promise<ApiResponse<unknown[]>> {
    return this.request("GET", "/api/Article/GetAddons", { ...params });
  }

  /** GET /api/Article/GymArticle/{articleId}/{gymId} */
  getGymArticleDetails(articleId: number, gymId: number): Promise<GymArticleDetailsDTO> {
    const path = fillPath("/api/Article/GymArticle/{articleId}/{gymId}", { articleId, gymId });
    return this.request("GET", path);
  }

  /** POST /api/Article/MeasureUnit */
  addMeasureUnits(measureUnits: MeasureUnitDTO[]): Promise<ApiResponse<StatusDTO>> {
    return this.request("POST", "/api/Article/MeasureUnit", {}, measureUnits);
  }

  /** GET /api/Article/MeasureUnits */
  getMeasureUnits(type?: string): Promise<ApiResponse<StatusDTO>> {
    return this.request("GET", "/api/Article/MeasureUnits", { type });
  }

  /** GET /api/Article/RevenueAccounts */
  getRevenueAccounts(): Promise<ApiResponse<StatusDTO>> {
    return this.request("GET", "/api/Article/RevenueAccounts");
  }

  /** GET /api/Article/Search */
  searchArticles(params: ArticleSearchParams = {}): Promise<ApiResponse<unknown[]>> {
    return this.request("GET", "/api/Article/Search", { ...params });
  }

  /** PUT /api/Article/UpdateStatus */
  updateArticleStatus(params: ArticleUpdateStatusParams = {}): Promise<ApiResponse<number>> {
    return this.request("PUT", "/api/Article/UpdateStatus", { ...params });
  }

  /** GET /api/Article/{articleID} */
  getArticle(articleID: number): Promise<ApiResponse<ArticleDTO>> {
    const path = fillPath("/api/Article/{articleID}", { articleID });
    return this.request("GET", path);
  }

  /** POST /api/Auth/login */
  login(credentials: LoginDTO): Promise<string> {
    return this.request("POST", "/api/Auth/login", {}, credentials);
  }

  /** GET /api/Gym/{gymID} */
  getGym(gymID: number): Promise<ApiResponse<GymDTO>> {
    const path = fillPath("/api/Gym/{gymID}", { gymID });
    return this.request("GET", path);
  }

  /** GET /api/Membership */
  getMembers(): Promise<MemberDTO[]> {
    return this.request("GET", "/api/Membership");
  }

  /** POST /api/Membership */
  createMember(member: MemberDTO): Promise<boolean> {
    return this.request("POST", "/api/Membership", {}, member);
  }

  /** DELETE /api/Package */
  deletePackage(params: PackageDeleteParams = {}): Promise<ApiResponse<boolean>> {
    return this.request("DELETE", "/api/Package", { ...params });
  }

  /** GET /api/Package */
  getPackage(params: PackageIdParams = {}): Promise<ApiResponse<PackageDTO>> {
    return this.request("GET", "/api/Package", { ...params });
  }

  /** POST /api/Package */
  createPackage(pkg: PackageDTO): Promise<ApiResponse<StatusDTO>> {
    return this.request("POST", "/api/Package", {}, pkg);
  }

  /** PUT /api/Package */
  updatePackage(pkg: PackageDTO): Promise<ApiResponse<StatusDTO>> {
    return this.request("PUT", "/api/Package", {}, pkg);
  }

  /** GET /api/Package/Search */
  searchPackages(params: PackageSearchParams = {}): Promise<ApiResponse<unknown[]>> {
    return this.request("GET", "/api/Package/Search", { ...params });
  }

  /** PUT /api/Package/UpdateStatus */
  updatePackageStatus(params: PackageUpdateStatusParams = {}): Promise<ApiResponse<boolean>> {
    return this.request("PUT", "/api/Package/UpdateStatus", { ...params });
  }

  /** GET /api/Status */
  getStatus(params: StatusGetParams = {}): Promise<MessageStatus> {
    return this.request("GET", "/api/Status", { ...params });
  }

  /** GET /api/Test */
  getTests(): Promise<{ id?: number }> {
    return this.request("GET", "/api/Test");
  }

  /** GET /api/User */
  getUsers(): Promise<unknown> {
    return this.request("GET", "/api/User");
  }

  /** POST /api/User/registerUser */
  registerUser(params: UserUpsertParams = {}): Promise<unknown> {
    return this.request("POST", "/api/User/registerUser", { ...params });
  }

  /** PUT /api/User/updateuser */
  updateUser(params: UserUpsertParams = {}): Promise<unknown> {
    return this.request("PUT", "/api/User/updateuser", { ...params });
  }
}

export function createClient(options: ClientOptions = {}): TlApiClient {
  return new TlApiClient(options);
}
