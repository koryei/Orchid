/**
 * Zero-dependency TypeScript SDK for the Handwrytten API
 * (`apisguru-apis-handwrytten.com-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/auth/authorization", operationId: "login" },
  { method: "POST", path: "/auth/changePassword", operationId: "changePassword" },
  { method: "POST", path: "/auth/logout", operationId: "logout" },
  { method: "POST", path: "/auth/register", operationId: "register" },
  { method: "POST", path: "/auth/resetPasswordRequest", operationId: "resetPasswordRequest" },
  { method: "POST", path: "/cards/createCustomCard", operationId: "CreateCustomCard" },
  { method: "GET", path: "/cards/list", operationId: "simpleListCards" },
  { method: "POST", path: "/cards/list", operationId: "listCards" },
  { method: "POST", path: "/cards/uploadCustomLogo", operationId: "uploadCustomLogo" },
  { method: "POST", path: "/cards/view", operationId: "filterableCardDetails" },
  { method: "GET", path: "/countries/list", operationId: "getCountries" },
  { method: "GET", path: "/fonts/list", operationId: "fontsList" },
  { method: "GET", path: "/fonts/listForCustomizer", operationId: "fontsListForCustomizer" },
  { method: "GET", path: "/giftCards/view", operationId: "getGiftCardDetails" },
  { method: "POST", path: "/giftCards/view", operationId: "giftCardDetails" },
  { method: "POST", path: "/orders/singleStepOrder", operationId: "singleStepOrder" },
  { method: "POST", path: "/profile/address", operationId: "userAddress" },
  { method: "POST", path: "/profile/deleteRecipient", operationId: "deleteRecipient" },
  { method: "POST", path: "/profile/profileAddRecipient", operationId: "addRecipientAddress" },
  { method: "POST", path: "/profile/recipientsList", operationId: "recipientsList" },
  { method: "POST", path: "/profile/updateAddress", operationId: "updateUserAddress" },
  { method: "POST", path: "/profile/updateRecipient", operationId: "updateRecipient" },
  { method: "GET", path: "/templateCategories/list", operationId: "getTemplateCategories" },
  { method: "POST", path: "/templateCategories/list", operationId: "getTemplateCategoriesAuthorized" },
  { method: "POST", path: "/templates/create", operationId: "createTemplate" },
  { method: "POST", path: "/templates/delete", operationId: "deleteTemplate" },
  { method: "GET", path: "/templates/list", operationId: "getTemplates" },
  { method: "POST", path: "/templates/list", operationId: "getTemplatessAuthorized" },
  { method: "POST", path: "/templates/update", operationId: "updateTemplate" },
  { method: "POST", path: "/templates/view", operationId: "getTemplateDetail" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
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

/** Postal address returned by the profile endpoints. */
export interface Address {
  address1?: string;
  address2?: string;
  business_name?: string;
  city?: string;
  country?: string;
  id?: number;
  name?: string;
  state?: string;
  zip?: string;
}

/** Saved recipient address (`recipientAddress` schema). */
export type RecipientAddress = Address;

/** State or province of a mailable country. */
export interface State {
  name?: string;
  short_name?: string;
}

/** Country Handwrytten can mail to. */
export interface Country {
  aliases?: string;
  delivery_cost?: number;
  id?: number;
  states?: State[];
}

/** Card summary. */
export interface Card {
  available_free?: number;
  category_id?: number;
  cover?: string;
  cover_height?: string;
  cover_width?: string;
  id?: number;
  name?: string;
  price?: number;
}

/** Named group of card images. */
export interface ImageArray {
  array?: string[];
  name?: string;
}

/** Full card details including artwork images. */
export interface CardDetails extends Card {
  images?: ImageArray[];
  orientation?: string;
}

/** Handwriting style. */
export interface Font {
  id?: string;
  image?: string;
  label?: string;
}

/** Font exposed by the card customizer. */
export interface FontForCustomizer {
  id?: number;
  label?: string;
}

/** Gift-card denomination. */
export interface Denomination {
  id?: number;
  nominal?: number;
  price?: number;
}

/** Gift card with its denominations. */
export interface GiftCard {
  denominations?: Denomination[];
  id?: number;
  image?: string;
  name?: string;
}

/** Placed order. */
export interface Order {
  address_from?: Address;
  card?: Card;
  date_created?: string;
  for_free?: boolean;
  id?: number;
  message?: string;
}

/** Saved message template. */
export interface Template {
  category_id?: number;
  id?: number;
  message?: string;
  name?: string;
}

/** Template category. */
export interface TemplateCategory {
  id?: number;
  name?: string;
  price?: number;
}

/** Login payload (`Login` schema). */
export interface LoginRequest {
  login: string;
  password: string;
}

/** Successful login response. */
export interface LoginResponse {
  anet_customer_id?: string;
  free_cards?: number;
  status?: string;
  uid?: string;
  user_id?: number;
}

/** Account registration payload (`Registration` schema). */
export interface RegistrationRequest {
  login: string;
  password: string;
  fname: string;
  lname: string;
  discount_code?: string;
}

/** Generic status envelope used by several endpoints. */
export interface StatusResponse {
  status?: string;
}

/** Password change payload. */
export interface ChangePasswordRequest {
  uid?: string;
  old_password?: string;
  new_password?: string;
}

/** Logout payload. */
export interface LogoutRequest {
  uid?: string;
}

/** Password reset request payload. */
export interface ResetPasswordRequest {
  login?: string;
}

/** Custom card creation payload. */
export interface CreateCustomCardRequest {
  card_id?: number;
  cover_id?: number;
  cover_size_percent?: number;
  footer_align?: string;
  footer_font_id?: number;
  footer_font_size?: number;
  footer_text?: string;
  header_align?: string;
  header_auto_size?: boolean;
  header_font_id?: number;
  header_font_size?: number;
  header_text?: string;
  logo_id?: number;
  logo_size_percent?: number;
  name?: string;
  type?: string;
  uid?: string;
}

/** Card listing filter payload. */
export interface ListCardsRequest {
  category_id?: number;
  uid?: string;
}

/** Custom logo/cover upload payload (multipart/form-data). */
export interface UploadCustomLogoRequest {
  file: Blob | string;
  type: string;
  uid: string;
}

/** Upload response. */
export interface UploadCustomLogoResponse {
  id?: number;
  status?: string;
}

/** Card detail payload. */
export interface FilterableCardDetailsRequest {
  card_id?: number;
  uid?: string;
}

/** Single-step order payload. */
export interface SingleStepOrderRequest {
  uid: string;
  card_id: number;
  message: string;
  credit_card_id?: number;
  denomination_id?: number;
  font_label?: string;
  recipient_address1?: string;
  recipient_address2?: string;
  recipient_business_name?: string;
  recipient_city?: string;
  recipient_country?: string;
  recipient_country_id?: number;
  recipient_name?: string;
  recipient_state?: string;
  recipient_zip?: string;
  sender_address1?: string;
  sender_address2?: string;
  sender_business_name?: string;
  sender_city?: string;
  sender_country?: string;
  sender_country_id?: number;
  sender_name?: string;
  sender_state?: string;
  sender_zip?: string;
}

/** Single-step order response envelope. */
export interface SingleStepOrderResponse {
  response?: Order;
  status?: string;
}

/** Session envelope carrying a UID. */
export interface UidRequest {
  uid?: string;
}

/** Address deletion payload. */
export interface DeleteRecipientRequest {
  uid: string;
  address_id: number;
}

/** Recipient creation payload. */
export interface AddRecipientAddressRequest {
  uid?: string;
  address1?: string;
  address2?: string;
  business_name?: string;
  city?: string;
  country?: string;
  country_id?: number;
  name?: string;
  state?: string;
  zip?: string;
}

/** Recipient update payload. */
export interface UpdateRecipientRequest extends AddRecipientAddressRequest {
  id?: number;
}

/** Return-address update payload. */
export interface UpdateUserAddressRequest extends AddRecipientAddressRequest {
  address_id: number;
}

/** Envelope carrying an address. */
export interface AddressResponse {
  response?: Address;
  status?: string;
}

/** Envelope carrying a recipient address. */
export interface RecipientAddressResponse {
  response?: RecipientAddress;
  status?: string;
}

/** Template creation/update payload. */
export interface TemplateRequest {
  uid?: string;
  name?: string;
  message?: string;
}

/** Template update payload. */
export interface UpdateTemplateRequest extends TemplateRequest {
  template_id?: number;
}

/** Template deletion payload. */
export interface DeleteTemplateRequest {
  uid?: string;
  template_id?: number;
}

/** Template detail payload. */
export interface TemplateDetailRequest {
  uid?: string;
  template_id?: number;
}

/** Template listing filter payload. */
export interface TemplateListRequest {
  uid?: string;
  category_id?: number;
}

/** Template category listing payload. */
export interface TemplateCategoriesRequest {
  uid?: string;
}

const DEFAULT_BASE_URL = "https://api.handwrytten.com/v1";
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

/**
 * Typed client for the Handwrytten API.
 *
 * @example
 * const client = new OrchidClient();
 * const session = await client.login({ login: "joe@bloggs.com", password: "secret" });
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
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** `POST /auth/authorization` — logs in to an existing account. */
  login(body: LoginRequest, options: RequestOptions = {}): Promise<LoginResponse> {
    return this.request<LoginResponse>("POST", "/auth/authorization", body, options);
  }

  /** `POST /auth/changePassword` — changes a user's password. */
  changePassword(body: ChangePasswordRequest, options: RequestOptions = {}): Promise<StatusResponse> {
    return this.request<StatusResponse>("POST", "/auth/changePassword", body, options);
  }

  /** `POST /auth/logout` — logs out a session uid. */
  logout(body: LogoutRequest, options: RequestOptions = {}): Promise<StatusResponse> {
    return this.request<StatusResponse>("POST", "/auth/logout", body, options);
  }

  /** `POST /auth/register` — registers a new account. */
  register(
    body: RegistrationRequest,
    options: RequestOptions = {}
  ): Promise<{ status?: string; user_id?: number }> {
    return this.request<{ status?: string; user_id?: number }>("POST", "/auth/register", body, options);
  }

  /** `POST /auth/resetPasswordRequest` — requests a password reset. */
  resetPasswordRequest(body: ResetPasswordRequest, options: RequestOptions = {}): Promise<StatusResponse> {
    return this.request<StatusResponse>("POST", "/auth/resetPasswordRequest", body, options);
  }

  /** `POST /cards/createCustomCard` — creates a new custom card. */
  createCustomCard(body: CreateCustomCardRequest, options: RequestOptions = {}): Promise<Card[]> {
    return this.request<Card[]>("POST", "/cards/createCustomCard", body, options);
  }

  /** `GET /cards/list` — filterable card list including user-specific cards. */
  simpleListCards(options: RequestOptions = {}): Promise<Card[]> {
    return this.request<Card[]>("GET", "/cards/list", undefined, options);
  }

  /** `POST /cards/list` — simple card listing. */
  listCards(body: ListCardsRequest = {}, options: RequestOptions = {}): Promise<Card[]> {
    return this.request<Card[]>("POST", "/cards/list", body, options);
  }

  /** `POST /cards/uploadCustomLogo` — uploads a logo or cover image (multipart). */
  uploadCustomLogo(
    body: UploadCustomLogoRequest,
    options: RequestOptions = {}
  ): Promise<UploadCustomLogoResponse> {
    const form = new FormData();
    form.set("file", body.file);
    form.set("type", body.type);
    form.set("uid", body.uid);
    return this.request<UploadCustomLogoResponse>("POST", "/cards/uploadCustomLogo", form, options);
  }

  /** `POST /cards/view` — full information on a specific card. */
  filterableCardDetails(
    body: FilterableCardDetailsRequest = {},
    options: RequestOptions = {}
  ): Promise<CardDetails> {
    return this.request<CardDetails>("POST", "/cards/view", body, options);
  }

  /** `GET /countries/list` — mailable countries, their ids and costs. */
  getCountries(options: RequestOptions = {}): Promise<Country[]> {
    return this.request<Country[]>("GET", "/countries/list", undefined, options);
  }

  /** `GET /fonts/list` — handwriting styles available for use. */
  fontsList(options: RequestOptions = {}): Promise<Font[]> {
    return this.request<Font[]>("GET", "/fonts/list", undefined, options);
  }

  /** `GET /fonts/listForCustomizer` — fonts available in the card customizer. */
  fontsListForCustomizer(options: RequestOptions = {}): Promise<FontForCustomizer[]> {
    return this.request<FontForCustomizer[]>("GET", "/fonts/listForCustomizer", undefined, options);
  }

  /** `GET /giftCards/view` — gift card images and denominations. */
  getGiftCardDetails(options: RequestOptions = {}): Promise<GiftCard[]> {
    return this.request<GiftCard[]>("GET", "/giftCards/view", undefined, options);
  }

  /** `POST /giftCards/view` — gift card images and denominations. */
  giftCardDetails(options: RequestOptions = {}): Promise<GiftCard[]> {
    return this.request<GiftCard[]>("POST", "/giftCards/view", undefined, options);
  }

  /** `POST /orders/singleStepOrder` — sends an order in a single step. */
  singleStepOrder(
    body: SingleStepOrderRequest,
    options: RequestOptions = {}
  ): Promise<SingleStepOrderResponse> {
    return this.request<SingleStepOrderResponse>("POST", "/orders/singleStepOrder", body, options);
  }

  /** `POST /profile/address` — the user's return address information. */
  userAddress(body: UidRequest = {}, options: RequestOptions = {}): Promise<AddressResponse> {
    return this.request<AddressResponse>("POST", "/profile/address", body, options);
  }

  /** `POST /profile/deleteRecipient` — deletes an existing recipient address. */
  deleteRecipient(body: DeleteRecipientRequest, options: RequestOptions = {}): Promise<StatusResponse> {
    return this.request<StatusResponse>("POST", "/profile/deleteRecipient", body, options);
  }

  /** `POST /profile/profileAddRecipient` — adds a new recipient address. */
  addRecipientAddress(
    body: AddRecipientAddressRequest = {},
    options: RequestOptions = {}
  ): Promise<RecipientAddressResponse> {
    return this.request<RecipientAddressResponse>("POST", "/profile/profileAddRecipient", body, options);
  }

  /** `POST /profile/recipientsList` — lists the addresses in the account. */
  recipientsList(body: UidRequest, options: RequestOptions = {}): Promise<RecipientAddress[]> {
    return this.request<RecipientAddress[]>("POST", "/profile/recipientsList", body, options);
  }

  /** `POST /profile/updateAddress` — updates the user's return address. */
  updateUserAddress(
    body: UpdateUserAddressRequest,
    options: RequestOptions = {}
  ): Promise<AddressResponse> {
    return this.request<AddressResponse>("POST", "/profile/updateAddress", body, options);
  }

  /** `POST /profile/updateRecipient` — updates an existing recipient address. */
  updateRecipient(
    body: UpdateRecipientRequest,
    options: RequestOptions = {}
  ): Promise<RecipientAddressResponse> {
    return this.request<RecipientAddressResponse>("POST", "/profile/updateRecipient", body, options);
  }

  /** `GET /templateCategories/list` — common template categories. */
  getTemplateCategories(options: RequestOptions = {}): Promise<TemplateCategory[]> {
    return this.request<TemplateCategory[]>("GET", "/templateCategories/list", undefined, options);
  }

  /** `POST /templateCategories/list` — template categories incl. user-specific ones. */
  getTemplateCategoriesAuthorized(
    body: TemplateCategoriesRequest = {},
    options: RequestOptions = {}
  ): Promise<TemplateCategory[]> {
    return this.request<TemplateCategory[]>("POST", "/templateCategories/list", body, options);
  }

  /** `POST /templates/create` — creates a template in the user's account. */
  createTemplate(body: TemplateRequest, options: RequestOptions = {}): Promise<Template[]> {
    return this.request<Template[]>("POST", "/templates/create", body, options);
  }

  /** `POST /templates/delete` — deletes a user's template. */
  deleteTemplate(body: DeleteTemplateRequest, options: RequestOptions = {}): Promise<StatusResponse> {
    return this.request<StatusResponse>("POST", "/templates/delete", body, options);
  }

  /** `GET /templates/list` — common templates. */
  getTemplates(options: RequestOptions = {}): Promise<Template[]> {
    return this.request<Template[]>("GET", "/templates/list", undefined, options);
  }

  /** `POST /templates/list` — templates incl. user-specific ones. */
  getTemplatessAuthorized(
    body: TemplateListRequest = {},
    options: RequestOptions = {}
  ): Promise<Template[]> {
    return this.request<Template[]>("POST", "/templates/list", body, options);
  }

  /** `POST /templates/update` — updates a template in the user's account. */
  updateTemplate(body: UpdateTemplateRequest, options: RequestOptions = {}): Promise<Template[]> {
    return this.request<Template[]>("POST", "/templates/update", body, options);
  }

  /** `POST /templates/view` — all information on a template. */
  getTemplateDetail(body: TemplateDetailRequest, options: RequestOptions = {}): Promise<Template> {
    return this.request<Template>("POST", "/templates/view", body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path);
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

        let payload: BodyInit | undefined;
        if (body instanceof FormData) {
          payload = body;
        } else if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
