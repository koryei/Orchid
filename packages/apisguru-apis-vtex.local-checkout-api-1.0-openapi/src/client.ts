/**
 * Zero-dependency TypeScript SDK for the VTEX Checkout API.
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`), so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };
export type PathParams = { readonly [key: string]: string };

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly appKey?: string;
  readonly appToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export interface OrderFormItem {
  readonly id?: string;
  readonly productId?: string;
  readonly refId?: string;
  readonly name?: string;
  readonly skuName?: string;
  readonly seller?: string;
  readonly quantity?: number;
  readonly price?: number;
  readonly listPrice?: number;
  readonly sellingPrice?: number;
  readonly imageUrl?: string;
  readonly detailUrl?: string;
  readonly uniqueId?: string;
  readonly [key: string]: unknown;
}

/** The orderForm is VTEX's shopping cart data structure. */
export interface OrderForm {
  readonly orderFormId?: string;
  readonly items?: readonly OrderFormItem[];
  readonly value?: number;
  readonly salesChannel?: string;
  readonly loggedIn?: boolean;
  readonly allowManualPrice?: boolean;
  readonly canEditData?: boolean;
  readonly ignoreProfileData?: boolean;
  readonly isCheckedIn?: boolean;
  readonly messages?: readonly Json[];
  readonly totalizers?: readonly Json[];
  readonly clientPreferencesData?: Json;
  readonly clientProfileData?: Json;
  readonly shippingData?: Json;
  readonly paymentData?: Json;
  readonly marketingData?: Json;
  readonly customData?: Json;
  readonly ratesAndBenefitsData?: Json;
  readonly sellers?: readonly Json[];
  readonly storePreferencesData?: Json;
  readonly userProfileId?: string | null;
  readonly userType?: string | null;
  readonly [key: string]: unknown;
}

export interface ClientPreferences {
  readonly locale?: string;
  readonly optinNewsLetter?: boolean;
}

export interface ClientProfile {
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly documentType: string;
  readonly document: string;
  readonly phone?: string;
  readonly corporateDocument?: string;
  readonly corporateName?: string;
  readonly corporatePhone?: string;
  readonly isCorporate?: boolean;
  readonly stateInscription?: string;
  readonly tradeName?: string;
}

export interface MarketingData {
  readonly coupon?: string;
  readonly marketingTags?: readonly string[];
  readonly utmCampaign?: string;
  readonly utmMedium?: string;
  readonly utmSource?: string;
  readonly utmiCampaign?: string;
  readonly utmiPage?: string;
  readonly utmiPart?: string;
}

export interface MerchantContextData {
  readonly salesAssociateData: { readonly salesAssociateId?: string };
}

export interface Payment {
  readonly paymentSystem?: number;
  readonly paymentSystemName?: string;
  readonly group?: string;
  readonly installments?: number;
  readonly installmentsInterestRate?: number;
  readonly installmentsValue?: number;
  readonly referenceValue?: number;
  readonly value?: number;
  readonly hasDefaultBillingAddress?: boolean;
}

export interface PaymentData {
  readonly payments?: readonly Payment[];
}

export interface Address {
  readonly addressType?: string;
  readonly city?: string;
  readonly complement?: string;
  readonly country?: string;
  readonly geoCoordinates?: readonly number[];
  readonly neighborhood?: string;
  readonly number?: string;
  readonly postalCode?: string;
  readonly receiverName?: string;
  readonly reference?: string;
  readonly state?: string;
  readonly street?: string;
}

export interface LogisticsInfo {
  readonly itemIndex?: number;
  readonly selectedDeliveryChannel?: string;
  readonly selectedSla?: string;
}

export interface ShippingData {
  readonly clearAddressIfPostalCodeNotFound?: boolean;
  readonly logisticsInfo?: readonly LogisticsInfo[];
  readonly selectedAddresses?: readonly Address[];
}

export interface OrderItemInput {
  readonly id: string;
  readonly quantity: number;
  readonly seller: string;
  readonly index: number;
  readonly price?: number;
}

export interface OrderItemsInput {
  readonly orderItems?: readonly OrderItemInput[];
}

export interface OrderItemsUpdateInput {
  readonly orderItems?: readonly { readonly index: number; readonly quantity: number }[];
}

export interface PlaceOrderFromExistingCart {
  readonly referenceId: string;
  readonly value: number;
  readonly referenceValue: number;
  readonly interestValue: number;
  readonly savePersonalData?: boolean;
  readonly optinNewsLetter?: boolean;
}

export interface SimulationItem {
  readonly id: string;
  readonly quantity: number;
  readonly seller: string;
}

export interface CartSimulationInput {
  readonly items?: readonly SimulationItem[];
  readonly country?: string;
  readonly postalCode?: string;
  readonly geoCoordinates?: readonly number[];
}

export interface PlaceOrderInput {
  readonly clientProfileData: Json;
  readonly items: readonly Json[];
  readonly paymentData: Json;
  readonly shippingData: Json;
  readonly marketingData?: Json;
  readonly openTextField?: string;
  readonly salesAssociateData?: Json;
}

export interface OrderFormConfiguration {
  readonly allowManualPrice: boolean;
  readonly allowMultipleDeliveries: boolean;
  readonly apps: readonly Json[];
  readonly decimalDigitsPrecision: number;
  readonly minimumQuantityAccumulatedForItems: number;
  readonly minimumValueAccumulated: number;
  readonly paymentConfiguration: Json;
  readonly taxConfiguration: Json;
  readonly maskFirstPurchaseData?: boolean;
  readonly maxNumberOfWhiteLabelSellers?: number;
  readonly paymentSystemToCheckFirstInstallment?: number;
  readonly recaptchaValidation?: string;
}

export interface UserProfileResult {
  readonly availableAccounts?: readonly Json[];
  readonly availableAddresses?: readonly Json[];
  readonly isComplete?: boolean;
  readonly profileProvider?: string;
  readonly userProfile?: Json;
  readonly userProfileId?: string;
  readonly [key: string]: unknown;
}

export interface RegionSellersResult {
  readonly id?: string;
  readonly sellers?: readonly Json[];
  readonly [key: string]: unknown;
}

export interface PlaceOrderResult {
  readonly orderForm?: Json;
  readonly orders?: readonly Json[];
  readonly transactionData?: Json;
  readonly [key: string]: unknown;
}

export interface CartSimulationResult {
  readonly country?: string;
  readonly postalCode?: string;
  readonly items?: readonly Json[];
  readonly logisticsInfo?: readonly Json[];
  readonly marketingData?: Json;
  readonly paymentData?: Json;
  readonly ratesAndBenefitsData?: Json;
  readonly selectableGifts?: readonly Json[];
  readonly [key: string]: unknown;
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

const DEFAULT_BASE_URL = "https://vtex.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0 || value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function isMulti(value: QueryValue): value is readonly (string | number)[] {
  return Array.isArray(value);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (isMulti(value)) {
        for (const entry of value) url.searchParams.append(key, String(entry));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/api/checkout/pub/gatewayCallback/{orderGroup}", operationId: "ProcessOrder" },
  { method: "GET", path: "/api/checkout/pub/orderForm", operationId: "CreateANewCart" },
  { method: "GET", path: "/api/checkout/pub/orderForm/{orderFormId}", operationId: "GetCartInformationById" },
  {
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/attachments/clientPreferencesData",
    operationId: "AddClientPreferences",
  },
  {
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/attachments/clientProfileData",
    operationId: "AddClientProfile",
  },
  {
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/attachments/marketingData",
    operationId: "AddMarketingData",
  },
  {
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/attachments/merchantContextData",
    operationId: "AddMerchantContextData",
  },
  {
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/attachments/paymentData",
    operationId: "AddPaymentData",
  },
  {
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/attachments/shippingData",
    operationId: "AddShippingAddress",
  },
  { method: "POST", path: "/api/checkout/pub/orderForm/{orderFormId}/coupons", operationId: "AddCoupons" },
  {
    method: "PUT",
    path: "/api/checkout/pub/orderForm/{orderFormId}/customData/{appId}",
    operationId: "SetMultipleCustomFieldValues",
  },
  {
    method: "PUT",
    path: "/api/checkout/pub/orderForm/{orderFormId}/customData/{appId}/{appFieldName}",
    operationId: "SetSingleCustomFieldValue",
  },
  {
    method: "DELETE",
    path: "/api/checkout/pub/orderForm/{orderFormId}/customData/{appId}/{appFieldName}",
    operationId: "Removesinglecustomfieldvalue",
  },
  {
    method: "GET",
    path: "/api/checkout/pub/orderForm/{orderFormId}/installments",
    operationId: "GetCartInstallments",
  },
  { method: "POST", path: "/api/checkout/pub/orderForm/{orderFormId}/items", operationId: "Items" },
  {
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/items/removeAll",
    operationId: "RemoveAllItems",
  },
  {
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/items/update",
    operationId: "ItemsUpdate",
  },
  {
    method: "PUT",
    path: "/api/checkout/pub/orderForm/{orderFormId}/items/{itemIndex}/price",
    operationId: "PriceChange",
  },
  {
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/messages/clear",
    operationId: "ClearorderFormMessages",
  },
  { method: "PATCH", path: "/api/checkout/pub/orderForm/{orderFormId}/profile", operationId: "IgnoreProfileData" },
  {
    method: "POST",
    path: "/api/checkout/pub/orderForm/{orderFormId}/transaction",
    operationId: "PlaceOrderFromExistingOrderForm",
  },
  { method: "POST", path: "/api/checkout/pub/orderForms/simulation", operationId: "CartSimulation" },
  { method: "PUT", path: "/api/checkout/pub/orders", operationId: "PlaceOrder" },
  { method: "GET", path: "/api/checkout/pub/pickup-points", operationId: "ListPickupPpointsByLocation" },
  {
    method: "GET",
    path: "/api/checkout/pub/postal-code/{countryCode}/{postalCode}",
    operationId: "GetAddressByPostalCode",
  },
  { method: "GET", path: "/api/checkout/pub/profiles", operationId: "GetClientProfileByEmail" },
  { method: "GET", path: "/api/checkout/pub/regions/{regionId}", operationId: "GetSellersByRegion" },
  { method: "GET", path: "/api/checkout/pvt/configuration/orderForm", operationId: "GetorderFormconfiguration" },
  { method: "POST", path: "/api/checkout/pvt/configuration/orderForm", operationId: "UpdateorderFormconfiguration" },
  {
    method: "GET",
    path: "/api/checkout/pvt/configuration/window-to-change-seller",
    operationId: "GetWindowToChangeSeller",
  },
  {
    method: "POST",
    path: "/api/checkout/pvt/configuration/window-to-change-seller",
    operationId: "UpdateWindowToChangeSeller",
  },
  { method: "GET", path: "/checkout/changeToAnonymousUser/{orderFormId}", operationId: "Removeallpersonaldata" },
];

export class VtexCheckoutClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    if (config.appKey) headers["X-VTEX-API-AppKey"] = assertSafeHeader("X-VTEX-API-AppKey", config.appKey);
    if (config.appToken) headers["X-VTEX-API-AppToken"] = assertSafeHeader("X-VTEX-API-AppToken", config.appToken);
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`VTEX Checkout request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  processOrder(orderGroup: string, cookie?: string): Promise<Json> {
    return this.request<Json>("POST", "/api/checkout/pub/gatewayCallback/{orderGroup}", { orderGroup }, {
      headers: cookie ? { Cookie: cookie } : undefined,
    });
  }

  createANewCart(params?: { readonly forceNewCart?: boolean }): Promise<OrderForm> {
    return this.request<OrderForm>("GET", "/api/checkout/pub/orderForm", undefined, {
      query: { forceNewCart: params?.forceNewCart },
    });
  }

  getCartInformationById(
    orderFormId: string,
    params?: { readonly refreshOutdatedData?: boolean }
  ): Promise<OrderForm> {
    return this.request<OrderForm>("GET", "/api/checkout/pub/orderForm/{orderFormId}", { orderFormId }, {
      query: { refreshOutdatedData: params?.refreshOutdatedData },
    });
  }

  addClientPreferences(orderFormId: string, preferences: ClientPreferences): Promise<OrderForm> {
    return this.request<OrderForm>(
      "POST",
      "/api/checkout/pub/orderForm/{orderFormId}/attachments/clientPreferencesData",
      { orderFormId },
      { body: preferences }
    );
  }

  addClientProfile(orderFormId: string, profile: ClientProfile): Promise<OrderForm> {
    return this.request<OrderForm>(
      "POST",
      "/api/checkout/pub/orderForm/{orderFormId}/attachments/clientProfileData",
      { orderFormId },
      { body: profile }
    );
  }

  addMarketingData(orderFormId: string, marketing: MarketingData): Promise<OrderForm> {
    return this.request<OrderForm>(
      "POST",
      "/api/checkout/pub/orderForm/{orderFormId}/attachments/marketingData",
      { orderFormId },
      { body: marketing }
    );
  }

  addMerchantContextData(
    orderFormId: string,
    context: MerchantContextData
  ): Promise<{ readonly salesAssociateId?: string }> {
    return this.request<{ readonly salesAssociateId?: string }>(
      "POST",
      "/api/checkout/pub/orderForm/{orderFormId}/attachments/merchantContextData",
      { orderFormId },
      { body: context }
    );
  }

  addPaymentData(orderFormId: string, paymentData: PaymentData): Promise<OrderForm> {
    return this.request<OrderForm>(
      "POST",
      "/api/checkout/pub/orderForm/{orderFormId}/attachments/paymentData",
      { orderFormId },
      { body: paymentData }
    );
  }

  addShippingAddress(orderFormId: string, shippingData: ShippingData): Promise<OrderForm> {
    return this.request<OrderForm>(
      "POST",
      "/api/checkout/pub/orderForm/{orderFormId}/attachments/shippingData",
      { orderFormId },
      { body: shippingData }
    );
  }

  addCoupons(orderFormId: string, coupon: { readonly text?: string }): Promise<OrderForm> {
    return this.request<OrderForm>("POST", "/api/checkout/pub/orderForm/{orderFormId}/coupons", { orderFormId }, {
      body: coupon,
    });
  }

  setMultipleCustomFieldValues(
    orderFormId: string,
    appId: string,
    fields: { readonly [key: string]: Json }
  ): Promise<OrderForm> {
    return this.request<OrderForm>(
      "PUT",
      "/api/checkout/pub/orderForm/{orderFormId}/customData/{appId}",
      { orderFormId, appId },
      { body: fields }
    );
  }

  setSingleCustomFieldValue(
    orderFormId: string,
    appId: string,
    appFieldName: string,
    value: { readonly value: string }
  ): Promise<OrderForm> {
    return this.request<OrderForm>(
      "PUT",
      "/api/checkout/pub/orderForm/{orderFormId}/customData/{appId}/{appFieldName}",
      { orderFormId, appId, appFieldName },
      { body: value }
    );
  }

  removeSingleCustomFieldValue(orderFormId: string, appId: string, appFieldName: string): Promise<OrderForm> {
    return this.request<OrderForm>(
      "DELETE",
      "/api/checkout/pub/orderForm/{orderFormId}/customData/{appId}/{appFieldName}",
      { orderFormId, appId, appFieldName }
    );
  }

  getCartInstallments(orderFormId: string, paymentSystem: number): Promise<Json> {
    return this.request<Json>("GET", "/api/checkout/pub/orderForm/{orderFormId}/installments", { orderFormId }, {
      query: { paymentSystem },
    });
  }

  items(
    orderFormId: string,
    orderItems: OrderItemsInput,
    params?: { readonly allowedOutdatedData?: readonly string[] }
  ): Promise<OrderForm> {
    return this.request<OrderForm>("POST", "/api/checkout/pub/orderForm/{orderFormId}/items", { orderFormId }, {
      body: orderItems,
      query: { allowedOutdatedData: params?.allowedOutdatedData },
    });
  }

  removeAllItems(orderFormId: string, body: Json = {}): Promise<Json> {
    return this.request<Json>("POST", "/api/checkout/pub/orderForm/{orderFormId}/items/removeAll", { orderFormId }, {
      body,
    });
  }

  itemsUpdate(
    orderFormId: string,
    orderItems: OrderItemsUpdateInput,
    params?: { readonly allowedOutdatedData?: readonly string[] }
  ): Promise<OrderForm> {
    return this.request<OrderForm>(
      "POST",
      "/api/checkout/pub/orderForm/{orderFormId}/items/update",
      { orderFormId },
      { body: orderItems, query: { allowedOutdatedData: params?.allowedOutdatedData } }
    );
  }

  priceChange(orderFormId: string, itemIndex: string, price: { readonly price: number }): Promise<OrderForm> {
    return this.request<OrderForm>(
      "PUT",
      "/api/checkout/pub/orderForm/{orderFormId}/items/{itemIndex}/price",
      { orderFormId, itemIndex },
      { body: price }
    );
  }

  clearOrderFormMessages(orderFormId: string, body: Json = {}): Promise<OrderForm> {
    return this.request<OrderForm>(
      "POST",
      "/api/checkout/pub/orderForm/{orderFormId}/messages/clear",
      { orderFormId },
      { body }
    );
  }

  ignoreProfileData(
    orderFormId: string,
    body: { readonly ignoreProfileData?: boolean } = {}
  ): Promise<OrderForm> {
    return this.request<OrderForm>("PATCH", "/api/checkout/pub/orderForm/{orderFormId}/profile", { orderFormId }, {
      body,
    });
  }

  placeOrderFromExistingOrderForm(
    orderFormId: string,
    order: PlaceOrderFromExistingCart
  ): Promise<PlaceOrderResult> {
    return this.request<PlaceOrderResult>(
      "POST",
      "/api/checkout/pub/orderForm/{orderFormId}/transaction",
      { orderFormId },
      { body: order }
    );
  }

  cartSimulation(
    simulation: CartSimulationInput,
    params?: { readonly RnbBehavior?: number; readonly sc?: number }
  ): Promise<CartSimulationResult> {
    return this.request<CartSimulationResult>("POST", "/api/checkout/pub/orderForms/simulation", undefined, {
      body: simulation,
      query: { RnbBehavior: params?.RnbBehavior, sc: params?.sc },
    });
  }

  placeOrder(order: PlaceOrderInput, params?: { readonly sc?: number }): Promise<PlaceOrderResult> {
    return this.request<PlaceOrderResult>("PUT", "/api/checkout/pub/orders", undefined, {
      body: order,
      query: { sc: params?.sc },
    });
  }

  listPickupPointsByLocation(params?: {
    readonly geoCoordinates?: readonly string[];
    readonly postalCode?: string;
    readonly countryCode?: string;
  }): Promise<Json> {
    return this.request<Json>("GET", "/api/checkout/pub/pickup-points", undefined, {
      query: {
        geoCoordinates: params?.geoCoordinates,
        postalCode: params?.postalCode,
        countryCode: params?.countryCode,
      },
    });
  }

  getAddressByPostalCode(countryCode: string, postalCode: string): Promise<Json> {
    return this.request<Json>("GET", "/api/checkout/pub/postal-code/{countryCode}/{postalCode}", {
      countryCode,
      postalCode,
    });
  }

  getClientProfileByEmail(email: string): Promise<UserProfileResult> {
    return this.request<UserProfileResult>("GET", "/api/checkout/pub/profiles", undefined, {
      query: { email },
    });
  }

  getSellersByRegion(
    regionId: string,
    params?: {
      readonly country?: string;
      readonly postalCode?: string;
      readonly geoCoordinates?: readonly string[];
    }
  ): Promise<RegionSellersResult> {
    return this.request<RegionSellersResult>("GET", "/api/checkout/pub/regions/{regionId}", { regionId }, {
      query: {
        country: params?.country,
        postalCode: params?.postalCode,
        geoCoordinates: params?.geoCoordinates,
      },
    });
  }

  getOrderFormConfiguration(): Promise<Json> {
    return this.request<Json>("GET", "/api/checkout/pvt/configuration/orderForm");
  }

  updateOrderFormConfiguration(configuration: OrderFormConfiguration): Promise<void> {
    return this.request<void>("POST", "/api/checkout/pvt/configuration/orderForm", undefined, {
      body: configuration,
    });
  }

  getWindowToChangeSeller(): Promise<Json> {
    return this.request<Json>("GET", "/api/checkout/pvt/configuration/window-to-change-seller");
  }

  updateWindowToChangeSeller(waitingTime: number): Promise<void> {
    return this.request<void>("POST", "/api/checkout/pvt/configuration/window-to-change-seller", undefined, {
      body: { waitingTime },
    });
  }

  removeAllPersonalData(orderFormId: string): Promise<Json> {
    return this.request<Json>("GET", "/checkout/changeToAnonymousUser/{orderFormId}", { orderFormId });
  }
}

export function createClient(config: ClientConfig = {}): VtexCheckoutClient {
  return new VtexCheckoutClient(config);
}
