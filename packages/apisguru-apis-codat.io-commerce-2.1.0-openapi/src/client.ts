/**
 * Zero-dependency TypeScript SDK for Codat's Commerce API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface HRef {
  href?: string;
}

export interface Links {
  self?: HRef;
  current?: HRef;
  next?: HRef;
  previous?: HRef;
}

export interface PagingInfo {
  pageNumber?: number;
  pageSize?: number;
  totalResults?: number;
  _links?: Links;
}

export interface CommercePage<T> extends PagingInfo {
  results?: T[];
}

export interface Address {
  line1?: string;
  line2?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
  type?: "Billing" | "Delivery" | "Order" | "Inventory" | "Unknown" | string;
}

export interface RecordRef {
  id: string;
  name: string;
}

export interface Customer {
  id: string;
  customerName?: string;
  emailAddress?: string;
  phone?: string | null;
  note?: string;
  defaultCurrency?: string;
  addresses?: Address[];
  createdDate?: string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}

export interface DisputedTransaction {
  id: string;
  type?: string;
}

export interface Dispute {
  id: string;
  currency?: string;
  disputedTransactions?: DisputedTransaction;
  dueDate?: string;
  reason?: string;
  status?: string;
  totalAmount?: number;
  createdDate?: string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}

export interface AccountBalance {
  available?: number;
  currency?: string;
  pending?: number;
  reserved?: number;
}

export interface PhoneNumber {
  number: string | null;
  type: "Primary" | "Landline" | "Mobile" | "Fax" | "Unknown" | string;
}

export interface WebLink {
  type?: "Website" | "Social" | "Unknown" | string;
  url?: string;
}

export interface CompanyInfo {
  companyName?: string;
  companyLegalName?: string;
  commercePlatformRef?: string;
  registrationNumber?: string;
  baseCurrency?: string;
  addresses?: Address[];
  phoneNumbers?: PhoneNumber[];
  webLinks?: WebLink[];
  accountBalances?: AccountBalance[];
  sourceUrls?: Record<string, string>;
  createdDate?: string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}

export interface Location {
  id: string;
  name?: string;
  address?: Address;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}

export interface LocationRef {
  id: string;
  name: string;
}

export interface ProductRef {
  id: string;
  name: string;
}

export interface PaymentMethodRef {
  id: string;
  name: string;
}

export interface TaxComponentRef {
  id: string;
  name: string;
}

export interface TaxComponentAllocation {
  rate?: number | null;
  taxComponentRef?: TaxComponentRef;
}

export interface OrderDiscountAllocation {
  name?: string;
  totalAmount?: number;
}

export interface OrderLineItem {
  id: string;
  discountAllocations?: OrderDiscountAllocation[];
  productRef?: ProductRef;
  productVariantRef?: ProductRef;
  quantity?: number;
  taxPercentage?: number;
  taxes?: TaxComponentAllocation[];
  totalAmount?: number;
  totalTaxAmount?: number;
  unitPrice?: number;
}

export interface ServiceCharge {
  description?: string;
  quantity?: number;
  taxAmount?: number;
  taxPercentage?: number;
  taxes?: TaxComponentAllocation[];
  totalAmount?: number;
  type?: "Generic" | "Shipping" | "Overpayment" | "Unknown" | string;
}

export interface PaymentRef {
  id: string;
  amount?: number | null;
  currency?: string;
  dueDate?: string;
  paymentProvider?: string;
  status?: string;
  type?: string | null;
  createdDate?: string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}

export interface Order {
  id: string;
  country?: string;
  currency?: string;
  closedDate?: string;
  customerRef?: RecordRef;
  locationRef?: LocationRef;
  orderLineItems?: OrderLineItem[];
  orderNumber?: string;
  payments?: PaymentRef[];
  serviceCharges?: ServiceCharge[];
  totalAmount?: number;
  totalDiscount?: number;
  totalGratuity?: number;
  totalRefund?: number;
  totalTaxAmount?: number;
  createdDate?: string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}

export interface PaymentMethod {
  id: string;
  name?: string;
  status?: "Active" | "Archived" | "Unknown" | string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}

export interface Payment {
  id: string;
  amount?: number;
  currency?: string;
  dueDate?: string;
  paymentMethodRef?: PaymentMethodRef;
  paymentProvider?: string;
  status?: "Pending" | "Authorized" | "Paid" | "Failed" | "Cancelled" | "Unknown" | string;
  createdDate?: string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}

export interface ProductInventoryLocation {
  locationRef?: LocationRef;
  quantity?: number;
}

export interface ProductInventory {
  locations?: ProductInventoryLocation[];
  totalQuantity?: number | null;
}

export interface ProductPrice {
  currency?: string | null;
  unitPrice?: number;
}

export interface ProductVariant {
  id: string;
  barcode?: string;
  inventory?: ProductInventory[];
  isTaxEnabled?: boolean;
  name?: string;
  prices?: ProductPrice[];
  shippingRequired?: boolean;
  sku?: string;
  status?: "Unknown" | "Published" | "Unpublished" | string;
  unitOfMeasure?: string;
  vatPercentage?: number;
  createdDate?: string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}

export interface Product {
  id: string;
  categorization?: string;
  description?: string;
  isGiftCard?: boolean;
  name?: string;
  variants?: ProductVariant[];
}

export interface ProductCategory {
  id?: string;
  name?: string;
  hasChildren?: boolean;
  ancestorRefs?: RecordRef[];
  modifiedDate?: string;
  sourceModifiedDate?: string;
}

export interface TaxComponent {
  id: string;
  isCompound?: boolean;
  name: string;
  rate?: number;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}

export interface TaxComponentsResponse {
  taxComponents?: TaxComponent[];
}

export interface TransactionSourceRef {
  id: string;
  type?: "Fee" | "Order" | "Payment" | "ServiceCharge" | "Unknown" | string;
}

export interface Transaction {
  id: string;
  currency?: string;
  subType?: string;
  totalAmount?: number;
  transactionSourceRef?: TransactionSourceRef;
  type?: string;
  createdDate?: string;
  modifiedDate?: string;
  sourceModifiedDate?: string;
}

export interface PathParams {
  companyId: string;
  connectionId: string;
}

export interface PagingParams {
  page?: number;
  pageSize?: number;
  query?: string;
  orderBy?: string;
}

export interface CompanyParams extends PathParams, PagingParams {}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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

const PREFIX = "/companies/{companyId}/connections/{connectionId}/data";

export const ENDPOINT_PATHS = {
  customers: `${PREFIX}/commerce-customers`,
  disputes: `${PREFIX}/commerce-disputes`,
  companyInfo: `${PREFIX}/commerce-info`,
  locations: `${PREFIX}/commerce-locations`,
  orders: `${PREFIX}/commerce-orders`,
  paymentMethods: `${PREFIX}/commerce-paymentMethods`,
  payments: `${PREFIX}/commerce-payments`,
  productCategories: `${PREFIX}/commerce-productCategories`,
  products: `${PREFIX}/commerce-products`,
  taxComponents: `${PREFIX}/commerce-taxComponents`,
  transactions: `${PREFIX}/commerce-transactions`,
} as const;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: ENDPOINT_PATHS.customers, operationId: "list-customers" },
  { method: "GET", path: ENDPOINT_PATHS.disputes, operationId: "list-disputes" },
  { method: "GET", path: ENDPOINT_PATHS.companyInfo, operationId: "get-company-info" },
  { method: "GET", path: ENDPOINT_PATHS.locations, operationId: "list-locations" },
  { method: "GET", path: ENDPOINT_PATHS.orders, operationId: "list-orders" },
  { method: "GET", path: ENDPOINT_PATHS.paymentMethods, operationId: "list-payment-methods" },
  { method: "GET", path: ENDPOINT_PATHS.payments, operationId: "list-payments" },
  { method: "GET", path: ENDPOINT_PATHS.productCategories, operationId: "list-product-categories" },
  { method: "GET", path: ENDPOINT_PATHS.products, operationId: "list-products" },
  { method: "GET", path: ENDPOINT_PATHS.taxComponents, operationId: "get-tax-components" },
  { method: "GET", path: ENDPOINT_PATHS.transactions, operationId: "list-transactions" },
];

const DEFAULT_BASE_URL = "https://api.codat.io";

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodeSegment(value: string): string {
  if (!value) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: PathParams): string {
  return template
    .replace("{companyId}", () => encodeSegment(params.companyId))
    .replace("{connectionId}", () => encodeSegment(params.connectionId));
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | number | undefined>,
): string {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (url.pathname.includes("{") || url.pathname.includes("}")) {
    throw new Error("Unresolved path template parameter");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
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

function isRetryable(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

function pagingQuery(params: PagingParams): Record<string, string | number | undefined> {
  return {
    page: params.page,
    pageSize: params.pageSize,
    query: params.query,
    orderBy: params.orderBy,
  };
}

export class CommerceClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    path: string,
    query: Record<string, string | number | undefined>,
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new ApiError("Request failed", 0, undefined);
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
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
        const error = new ApiError(`HTTP ${response.status}`, response.status, parsed);
        if (!isRetryable(response.status) || attempt >= this.maxRetries) {
          throw error;
        }
        lastError = error;
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        const wait =
          retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
        await delay(wait);
      } catch (error) {
        if (error instanceof ApiError && !isRetryable(error.status)) {
          throw error;
        }
        lastError = error;
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await delay(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** List all commerce customers for the given company and data connection. */
  listCustomers(params: CompanyParams): Promise<CommercePage<Customer>> {
    return this.request<CommercePage<Customer>>(fillPath(ENDPOINT_PATHS.customers, params), pagingQuery(params));
  }

  /** List commerce disputes. */
  listDisputes(params: CompanyParams): Promise<CommercePage<Dispute>> {
    return this.request<CommercePage<Dispute>>(fillPath(ENDPOINT_PATHS.disputes, params), pagingQuery(params));
  }

  /** Retrieve information about the company as seen in the commerce platform. */
  getCompanyInfo(params: PathParams): Promise<CompanyInfo> {
    return this.request<CompanyInfo>(fillPath(ENDPOINT_PATHS.companyInfo, params), {});
  }

  /** Retrieve a list of locations as seen in the commerce platform. */
  listLocations(params: PathParams): Promise<CommercePage<Location>> {
    return this.request<CommercePage<Location>>(fillPath(ENDPOINT_PATHS.locations, params), {});
  }

  /** Get a list of orders placed or held on the linked commerce platform. */
  listOrders(params: CompanyParams): Promise<CommercePage<Order>> {
    return this.request<CommercePage<Order>>(fillPath(ENDPOINT_PATHS.orders, params), pagingQuery(params));
  }

  /** Retrieve a list of payment methods held in the linked commerce platform. */
  listPaymentMethods(params: CompanyParams): Promise<CommercePage<PaymentMethod>> {
    return this.request<CommercePage<PaymentMethod>>(
      fillPath(ENDPOINT_PATHS.paymentMethods, params),
      pagingQuery(params),
    );
  }

  /** List commerce payments for the given company and data connection. */
  listPayments(params: CompanyParams): Promise<CommercePage<Payment>> {
    return this.request<CommercePage<Payment>>(fillPath(ENDPOINT_PATHS.payments, params), pagingQuery(params));
  }

  /** List product categories used to classify groups of products. */
  listProductCategories(params: CompanyParams): Promise<CommercePage<ProductCategory>> {
    return this.request<CommercePage<ProductCategory>>(
      fillPath(ENDPOINT_PATHS.productCategories, params),
      pagingQuery(params),
    );
  }

  /** List the company's product inventory with prices, variants and quantities. */
  listProducts(params: CompanyParams): Promise<CommercePage<Product>> {
    return this.request<CommercePage<Product>>(fillPath(ENDPOINT_PATHS.products, params), pagingQuery(params));
  }

  /** List tax rates from the commerce platform, including names and values. */
  getTaxComponents(params: PathParams): Promise<TaxComponentsResponse> {
    return this.request<TaxComponentsResponse>(fillPath(ENDPOINT_PATHS.taxComponents, params), {});
  }

  /** List all financial transactions recorded in the commerce or point of sale system. */
  listTransactions(params: CompanyParams): Promise<CommercePage<Transaction>> {
    return this.request<CommercePage<Transaction>>(
      fillPath(ENDPOINT_PATHS.transactions, params),
      pagingQuery(params),
    );
  }
}

export function createClient(options: ClientOptions = {}): CommerceClient {
  return new CommerceClient(options);
}
