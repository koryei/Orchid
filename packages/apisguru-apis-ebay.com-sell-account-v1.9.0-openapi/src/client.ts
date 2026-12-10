/**
 * Zero-dependency TypeScript SDK for the eBay Account API (v1.9.0).
 * Built only on Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type JsonObject = Record<string, unknown>;

export interface Amount {
  currency?: string;
  value?: string;
}

export interface ErrorParameter {
  name?: string;
  value?: string;
}

export interface ApiErrorDetail {
  category?: string;
  domain?: string;
  errorId?: number;
  inputRefIds?: string[];
  longMessage?: string;
  message?: string;
  outputRefIds?: string[];
  parameters?: ErrorParameter[];
  subdomain?: string;
}

export interface CategoryType {
  default?: boolean;
  name?: string;
}

export interface TimeDuration {
  unit?: string;
  value?: number;
}

export interface Region {
  regionName?: string;
  regionType?: string;
}

export interface RegionSet {
  regionExcluded?: Region[];
  regionIncluded?: Region[];
}

export interface CustomPolicy {
  customPolicyId?: string;
  description?: string;
  label?: string;
  name?: string;
  policyType?: string;
}

export interface CustomPolicyResponse {
  customPolicies?: CustomPolicy[];
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  prev?: string;
  total?: number;
}

export interface SellerEligibilityResponse {
  programType?: string;
  reason?: string;
  status?: string;
}

export interface SellerEligibilityMultiProgramResponse {
  advertisingEligibility?: SellerEligibilityResponse[];
}

export interface FulfillmentPolicy {
  categoryTypes?: CategoryType[];
  description?: string;
  freightShipping?: boolean;
  fulfillmentPolicyId?: string;
  globalShipping?: boolean;
  handlingTime?: TimeDuration;
  localPickup?: boolean;
  marketplaceId?: string;
  name?: string;
  pickupDropOff?: boolean;
  shipToLocations?: RegionSet;
  shippingOptions?: JsonObject[];
}

export interface FulfillmentPolicyResponse {
  fulfillmentPolicies?: FulfillmentPolicy[];
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  prev?: string;
  total?: number;
}

export interface SetFulfillmentPolicyResponse extends FulfillmentPolicy {
  warnings?: ApiErrorDetail[];
}

export interface PaymentMethod {
  brands?: string[];
  paymentMethodType?: string;
  recipientAccountReference?: JsonObject;
}

export interface Deposit {
  amount?: Amount;
  dueIn?: TimeDuration;
  paymentMethods?: PaymentMethod[];
}

export interface PaymentPolicy {
  categoryTypes?: CategoryType[];
  deposit?: Deposit;
  description?: string;
  fullPaymentDueIn?: TimeDuration;
  immediatePay?: boolean;
  marketplaceId?: string;
  name?: string;
  paymentInstructions?: string;
  paymentMethods?: PaymentMethod[];
  paymentPolicyId?: string;
}

export interface PaymentPolicyResponse {
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  paymentPolicies?: PaymentPolicy[];
  prev?: string;
  total?: number;
}

export interface SetPaymentPolicyResponse extends PaymentPolicy {
  warnings?: ApiErrorDetail[];
}

export interface InternationalReturnOverrideType {
  returnMethod?: string;
  returnPeriod?: TimeDuration;
  returnShippingCostPayer?: string;
  returnsAccepted?: boolean;
}

export interface ReturnPolicy {
  categoryTypes?: CategoryType[];
  description?: string;
  extendedHolidayReturnsOffered?: boolean;
  internationalOverride?: InternationalReturnOverrideType;
  marketplaceId?: string;
  name?: string;
  refundMethod?: string;
  restockingFeePercentage?: string;
  returnInstructions?: string;
  returnMethod?: string;
  returnPeriod?: TimeDuration;
  returnPolicyId?: string;
  returnShippingCostPayer?: string;
  returnsAccepted?: boolean;
}

export interface ReturnPolicyResponse {
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  prev?: string;
  returnPolicies?: ReturnPolicy[];
  total?: number;
}

export interface SetReturnPolicyResponse extends ReturnPolicy {
  warnings?: ApiErrorDetail[];
}

export interface KycCheck {
  alert?: string;
  dataRequired?: string;
  detailMessage?: string;
  dueDate?: string;
  remedyUrl?: string;
}

export interface KycResponse {
  kycChecks?: KycCheck[];
}

export interface PaymentsProgramResponse {
  marketplaceId?: string;
  paymentsProgramType?: string;
  status?: string;
  wasPreviouslyOptedIn?: boolean;
}

export interface PaymentsProgramOnboardingSteps {
  name?: string;
  status?: string;
  webUrl?: string;
}

export interface PaymentsProgramOnboardingResponse {
  onboardingStatus?: string;
  steps?: PaymentsProgramOnboardingSteps[];
}

export interface SellingLimit {
  amount?: Amount;
  quantity?: number;
}

export interface SellingPrivileges {
  sellerRegistrationCompleted?: boolean;
  sellingLimit?: SellingLimit;
}

export interface Program {
  programType?: string;
}

export interface Programs {
  programs?: Program[];
}

export interface RateTable {
  countryCode?: string;
  locality?: string;
  name?: string;
  rateTableId?: string;
}

export interface RateTableResponse {
  rateTables?: RateTable[];
}

export interface SalesTax {
  countryCode?: string;
  salesTaxJurisdictionId?: string;
  salesTaxPercentage?: string;
  shippingAndHandlingTaxed?: boolean;
}

export interface SalesTaxBase {
  salesTaxPercentage?: string;
  shippingAndHandlingTaxed?: boolean;
}

export interface SalesTaxes {
  salesTaxes?: SalesTax[];
}

export interface Subscription {
  marketplaceId?: string;
  subscriptionId?: string;
  subscriptionLevel?: string;
  subscriptionType?: string;
  term?: TimeDuration;
}

export interface SubscriptionResponse {
  href?: string;
  limit?: number;
  next?: string;
  subscriptions?: Subscription[];
  total?: number;
}

export interface MarketplaceParams {
  marketplaceId?: string;
}

export interface AdvertisingEligibilityParams extends MarketplaceParams {
  programTypes?: string;
}

export interface CustomPoliciesParams extends MarketplaceParams {
  policyTypes?: string;
}

export interface CustomPolicyCreateRequest {
  description?: string;
  label?: string;
  name?: string;
  policyType?: string;
}

export interface CustomPolicyRequest {
  description?: string;
  label?: string;
  name?: string;
}

export interface PolicyNameParams {
  marketplaceId: string;
  name: string;
}

export interface RateTableParams {
  countryCode?: string;
}

export interface SalesTaxParams {
  countryCode: string;
}

export interface SalesTaxEntryParams extends SalesTaxParams {
  jurisdictionId: string;
}

export interface SubscriptionParams {
  limit?: string;
  continuationToken?: string;
}

export interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, string | undefined>;
  marketplaceId?: string;
  body?: unknown;
  contentType?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/advertising_eligibility", operationId: "getAdvertisingEligibility" },
  { method: "GET", path: "/custom_policy/", operationId: "getCustomPolicies" },
  { method: "POST", path: "/custom_policy/", operationId: "createCustomPolicy" },
  { method: "GET", path: "/custom_policy/{custom_policy_id}", operationId: "getCustomPolicy" },
  { method: "PUT", path: "/custom_policy/{custom_policy_id}", operationId: "updateCustomPolicy" },
  { method: "GET", path: "/fulfillment_policy", operationId: "getFulfillmentPolicies" },
  { method: "POST", path: "/fulfillment_policy/", operationId: "createFulfillmentPolicy" },
  { method: "GET", path: "/fulfillment_policy/get_by_policy_name", operationId: "getFulfillmentPolicyByName" },
  { method: "DELETE", path: "/fulfillment_policy/{fulfillmentPolicyId}", operationId: "deleteFulfillmentPolicy" },
  { method: "GET", path: "/fulfillment_policy/{fulfillmentPolicyId}", operationId: "getFulfillmentPolicy" },
  { method: "PUT", path: "/fulfillment_policy/{fulfillmentPolicyId}", operationId: "updateFulfillmentPolicy" },
  { method: "GET", path: "/kyc", operationId: "getKYC" },
  { method: "GET", path: "/payment_policy", operationId: "getPaymentPolicies" },
  { method: "POST", path: "/payment_policy", operationId: "createPaymentPolicy" },
  { method: "GET", path: "/payment_policy/get_by_policy_name", operationId: "getPaymentPolicyByName" },
  { method: "DELETE", path: "/payment_policy/{payment_policy_id}", operationId: "deletePaymentPolicy" },
  { method: "GET", path: "/payment_policy/{payment_policy_id}", operationId: "getPaymentPolicy" },
  { method: "PUT", path: "/payment_policy/{payment_policy_id}", operationId: "updatePaymentPolicy" },
  { method: "GET", path: "/payments_program/{marketplace_id}/{payments_program_type}", operationId: "getPaymentsProgram" },
  { method: "GET", path: "/payments_program/{marketplace_id}/{payments_program_type}/onboarding", operationId: "getPaymentsProgramOnboarding" },
  { method: "GET", path: "/privilege", operationId: "getPrivileges" },
  { method: "GET", path: "/program/get_opted_in_programs", operationId: "getOptedInPrograms" },
  { method: "POST", path: "/program/opt_in", operationId: "optInToProgram" },
  { method: "POST", path: "/program/opt_out", operationId: "optOutOfProgram" },
  { method: "GET", path: "/rate_table", operationId: "getRateTables" },
  { method: "GET", path: "/return_policy", operationId: "getReturnPolicies" },
  { method: "POST", path: "/return_policy", operationId: "createReturnPolicy" },
  { method: "GET", path: "/return_policy/get_by_policy_name", operationId: "getReturnPolicyByName" },
  { method: "DELETE", path: "/return_policy/{return_policy_id}", operationId: "deleteReturnPolicy" },
  { method: "GET", path: "/return_policy/{return_policy_id}", operationId: "getReturnPolicy" },
  { method: "PUT", path: "/return_policy/{return_policy_id}", operationId: "updateReturnPolicy" },
  { method: "GET", path: "/sales_tax", operationId: "getSalesTaxes" },
  { method: "DELETE", path: "/sales_tax/{countryCode}/{jurisdictionId}", operationId: "deleteSalesTax" },
  { method: "GET", path: "/sales_tax/{countryCode}/{jurisdictionId}", operationId: "getSalesTax" },
  { method: "PUT", path: "/sales_tax/{countryCode}/{jurisdictionId}", operationId: "createOrReplaceSalesTax" },
  { method: "GET", path: "/subscription", operationId: "getSubscription" },
];

const DEFAULT_BASE_URL = "https://api.ebay.com/sell/account/v1";

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    /%2e/i.test(raw) ||
    /[\r\n]/.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function buildUrl(baseUrl: string, path: string, options: RequestOptions): string {
  const base = parseBaseUrl(baseUrl);
  const pathParams = options.pathParams ?? {};
  const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class EbayAccountClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly getAccessToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.getAccessToken = options.getAccessToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  async call<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options);
    const upperMethod = method.toUpperCase();
    const hasBody = options.body !== undefined && upperMethod !== "GET" && upperMethod !== "HEAD";
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (options.marketplaceId) {
        headers.set("X-EBAY-C-MARKETPLACE-ID", sanitizeHeaderValue(options.marketplaceId));
      }
      if (hasBody) {
        headers.set("Content-Type", options.contentType ?? "application/json");
      }
      if (this.getAccessToken) {
        const token = await this.getAccessToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(options.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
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
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  getAdvertisingEligibility(params: AdvertisingEligibilityParams): Promise<SellerEligibilityMultiProgramResponse> {
    return this.call<SellerEligibilityMultiProgramResponse>("GET", "/advertising_eligibility", {
      query: { program_types: params.programTypes },
      marketplaceId: params.marketplaceId,
    });
  }

  getCustomPolicies(params: CustomPoliciesParams): Promise<CustomPolicyResponse> {
    return this.call<CustomPolicyResponse>("GET", "/custom_policy/", {
      query: { policy_types: params.policyTypes },
      marketplaceId: params.marketplaceId,
    });
  }

  createCustomPolicy(params: { marketplaceId: string; body: CustomPolicyCreateRequest }): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/custom_policy/", {
      marketplaceId: params.marketplaceId,
      body: params.body,
    });
  }

  getCustomPolicy(params: { customPolicyId: string; marketplaceId: string }): Promise<CustomPolicy> {
    return this.call<CustomPolicy>("GET", "/custom_policy/{custom_policy_id}", {
      pathParams: { custom_policy_id: params.customPolicyId },
      marketplaceId: params.marketplaceId,
    });
  }

  updateCustomPolicy(params: {
    customPolicyId: string;
    marketplaceId: string;
    body: CustomPolicyRequest;
  }): Promise<void> {
    return this.call<void>("PUT", "/custom_policy/{custom_policy_id}", {
      pathParams: { custom_policy_id: params.customPolicyId },
      marketplaceId: params.marketplaceId,
      body: params.body,
    });
  }

  getFulfillmentPolicies(params: { marketplaceId: string }): Promise<FulfillmentPolicyResponse> {
    return this.call<FulfillmentPolicyResponse>("GET", "/fulfillment_policy", {
      query: { marketplace_id: params.marketplaceId },
    });
  }

  createFulfillmentPolicy(params: { body: JsonObject }): Promise<SetFulfillmentPolicyResponse> {
    return this.call<SetFulfillmentPolicyResponse>("POST", "/fulfillment_policy/", { body: params.body });
  }

  getFulfillmentPolicyByName(params: PolicyNameParams): Promise<FulfillmentPolicy> {
    return this.call<FulfillmentPolicy>("GET", "/fulfillment_policy/get_by_policy_name", {
      query: { marketplace_id: params.marketplaceId, name: params.name },
    });
  }

  deleteFulfillmentPolicy(params: { fulfillmentPolicyId: string }): Promise<void> {
    return this.call<void>("DELETE", "/fulfillment_policy/{fulfillmentPolicyId}", {
      pathParams: { fulfillmentPolicyId: params.fulfillmentPolicyId },
    });
  }

  getFulfillmentPolicy(params: { fulfillmentPolicyId: string }): Promise<FulfillmentPolicy> {
    return this.call<FulfillmentPolicy>("GET", "/fulfillment_policy/{fulfillmentPolicyId}", {
      pathParams: { fulfillmentPolicyId: params.fulfillmentPolicyId },
    });
  }

  updateFulfillmentPolicy(params: {
    fulfillmentPolicyId: string;
    body: JsonObject;
  }): Promise<SetFulfillmentPolicyResponse> {
    return this.call<SetFulfillmentPolicyResponse>("PUT", "/fulfillment_policy/{fulfillmentPolicyId}", {
      pathParams: { fulfillmentPolicyId: params.fulfillmentPolicyId },
      body: params.body,
    });
  }

  getKYC(): Promise<KycResponse> {
    return this.call<KycResponse>("GET", "/kyc");
  }

  getPaymentPolicies(params: { marketplaceId: string }): Promise<PaymentPolicyResponse> {
    return this.call<PaymentPolicyResponse>("GET", "/payment_policy", {
      query: { marketplace_id: params.marketplaceId },
    });
  }

  createPaymentPolicy(params: { body: JsonObject }): Promise<SetPaymentPolicyResponse> {
    return this.call<SetPaymentPolicyResponse>("POST", "/payment_policy", { body: params.body });
  }

  getPaymentPolicyByName(params: PolicyNameParams): Promise<PaymentPolicy> {
    return this.call<PaymentPolicy>("GET", "/payment_policy/get_by_policy_name", {
      query: { marketplace_id: params.marketplaceId, name: params.name },
    });
  }

  deletePaymentPolicy(params: { paymentPolicyId: string }): Promise<void> {
    return this.call<void>("DELETE", "/payment_policy/{payment_policy_id}", {
      pathParams: { payment_policy_id: params.paymentPolicyId },
    });
  }

  getPaymentPolicy(params: { paymentPolicyId: string }): Promise<PaymentPolicy> {
    return this.call<PaymentPolicy>("GET", "/payment_policy/{payment_policy_id}", {
      pathParams: { payment_policy_id: params.paymentPolicyId },
    });
  }

  updatePaymentPolicy(params: { paymentPolicyId: string; body: JsonObject }): Promise<SetPaymentPolicyResponse> {
    return this.call<SetPaymentPolicyResponse>("PUT", "/payment_policy/{payment_policy_id}", {
      pathParams: { payment_policy_id: params.paymentPolicyId },
      body: params.body,
    });
  }

  getPaymentsProgram(params: {
    marketplaceId: string;
    paymentsProgramType: string;
  }): Promise<PaymentsProgramResponse> {
    return this.call<PaymentsProgramResponse>(
      "GET",
      "/payments_program/{marketplace_id}/{payments_program_type}",
      {
        pathParams: {
          marketplace_id: params.marketplaceId,
          payments_program_type: params.paymentsProgramType,
        },
      }
    );
  }

  getPaymentsProgramOnboarding(params: {
    marketplaceId: string;
    paymentsProgramType: string;
  }): Promise<PaymentsProgramOnboardingResponse> {
    return this.call<PaymentsProgramOnboardingResponse>(
      "GET",
      "/payments_program/{marketplace_id}/{payments_program_type}/onboarding",
      {
        pathParams: {
          marketplace_id: params.marketplaceId,
          payments_program_type: params.paymentsProgramType,
        },
      }
    );
  }

  getPrivileges(): Promise<SellingPrivileges> {
    return this.call<SellingPrivileges>("GET", "/privilege");
  }

  getOptedInPrograms(): Promise<Programs> {
    return this.call<Programs>("GET", "/program/get_opted_in_programs");
  }

  optInToProgram(params: { body: Program }): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/program/opt_in", { body: params.body });
  }

  optOutOfProgram(params: { body: Program }): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/program/opt_out", { body: params.body });
  }

  getRateTables(params: RateTableParams = {}): Promise<RateTableResponse> {
    return this.call<RateTableResponse>("GET", "/rate_table", {
      query: { country_code: params.countryCode },
    });
  }

  getReturnPolicies(params: { marketplaceId: string }): Promise<ReturnPolicyResponse> {
    return this.call<ReturnPolicyResponse>("GET", "/return_policy", {
      query: { marketplace_id: params.marketplaceId },
    });
  }

  createReturnPolicy(params: { body: JsonObject }): Promise<SetReturnPolicyResponse> {
    return this.call<SetReturnPolicyResponse>("POST", "/return_policy", { body: params.body });
  }

  getReturnPolicyByName(params: PolicyNameParams): Promise<ReturnPolicy> {
    return this.call<ReturnPolicy>("GET", "/return_policy/get_by_policy_name", {
      query: { marketplace_id: params.marketplaceId, name: params.name },
    });
  }

  deleteReturnPolicy(params: { returnPolicyId: string }): Promise<void> {
    return this.call<void>("DELETE", "/return_policy/{return_policy_id}", {
      pathParams: { return_policy_id: params.returnPolicyId },
    });
  }

  getReturnPolicy(params: { returnPolicyId: string }): Promise<ReturnPolicy> {
    return this.call<ReturnPolicy>("GET", "/return_policy/{return_policy_id}", {
      pathParams: { return_policy_id: params.returnPolicyId },
    });
  }

  updateReturnPolicy(params: { returnPolicyId: string; body: JsonObject }): Promise<SetReturnPolicyResponse> {
    return this.call<SetReturnPolicyResponse>("PUT", "/return_policy/{return_policy_id}", {
      pathParams: { return_policy_id: params.returnPolicyId },
      body: params.body,
    });
  }

  getSalesTaxes(params: SalesTaxParams): Promise<SalesTaxes> {
    return this.call<SalesTaxes>("GET", "/sales_tax", {
      query: { country_code: params.countryCode },
    });
  }

  deleteSalesTax(params: SalesTaxEntryParams): Promise<void> {
    return this.call<void>("DELETE", "/sales_tax/{countryCode}/{jurisdictionId}", {
      pathParams: { countryCode: params.countryCode, jurisdictionId: params.jurisdictionId },
    });
  }

  getSalesTax(params: SalesTaxEntryParams): Promise<SalesTax> {
    return this.call<SalesTax>("GET", "/sales_tax/{countryCode}/{jurisdictionId}", {
      pathParams: { countryCode: params.countryCode, jurisdictionId: params.jurisdictionId },
    });
  }

  createOrReplaceSalesTax(params: SalesTaxEntryParams & { body: SalesTaxBase }): Promise<void> {
    return this.call<void>("PUT", "/sales_tax/{countryCode}/{jurisdictionId}", {
      pathParams: { countryCode: params.countryCode, jurisdictionId: params.jurisdictionId },
      body: params.body,
    });
  }

  getSubscription(params: SubscriptionParams = {}): Promise<SubscriptionResponse> {
    return this.call<SubscriptionResponse>("GET", "/subscription", {
      query: { limit: params.limit, continuation_token: params.continuationToken },
    });
  }
}

export function createClient(options: ClientOptions = {}): EbayAccountClient {
  return new EbayAccountClient(options);
}
