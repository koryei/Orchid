/**
 * Zero-dependency TypeScript SDK for the Envoice invoicing API (v1).
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface AuthParams {
  /** Account API key, sent as the `x-auth-key` header. */
  key?: string;
  /** Account API secret, sent as the `x-auth-secret` header. */
  secret?: string;
}

export interface Pagination {
  page?: number;
  pageSize?: number;
}

export interface ClientOptions {
  baseUrl?: string;
  apiKey?: string;
  apiSecret?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export type QueryParams = Record<string, string | number | boolean | undefined>;

interface RequestOptions {
  key?: string;
  secret?: string;
  query?: QueryParams;
  body?: JsonValue;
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
  { method: "GET", path: "/api/client/all", operationId: "ClientApi_All" },
  { method: "GET", path: "/api/client/candelete", operationId: "ClientApi_CanDelete" },
  { method: "POST", path: "/api/client/delete", operationId: "ClientApi_Delete" },
  { method: "GET", path: "/api/client/details", operationId: "ClientApi_Details" },
  { method: "POST", path: "/api/client/new", operationId: "ClientApi_New" },
  { method: "POST", path: "/api/client/update", operationId: "ClientApi_Update" },
  { method: "GET", path: "/api/estimation/all", operationId: "EstimationApi_All" },
  { method: "POST", path: "/api/estimation/changestatus", operationId: "EstimationApi_ChangeStatus" },
  { method: "POST", path: "/api/estimation/convert", operationId: "EstimationApi_Convert" },
  { method: "POST", path: "/api/estimation/delete", operationId: "EstimationApi_Delete" },
  { method: "GET", path: "/api/estimation/details", operationId: "EstimationApi_Details" },
  { method: "POST", path: "/api/estimation/new", operationId: "EstimationApi_New" },
  { method: "POST", path: "/api/estimation/sendtoclient", operationId: "EstimationApi_SendToClient" },
  { method: "GET", path: "/api/estimation/status", operationId: "EstimationApi_Status" },
  { method: "POST", path: "/api/estimation/update", operationId: "EstimationApi_Update" },
  { method: "GET", path: "/api/estimation/uri", operationId: "EstimationApi_Uri" },
  { method: "GET", path: "/api/general/countries", operationId: "GeneralApi_Countries" },
  { method: "GET", path: "/api/general/currencies", operationId: "GeneralApi_Currencies" },
  { method: "GET", path: "/api/general/dateformats", operationId: "GeneralApi_DateFormats" },
  { method: "GET", path: "/api/general/uilanguages", operationId: "GeneralApi_UiLanguages" },
  { method: "GET", path: "/api/invoice/all", operationId: "InvoiceApi_All" },
  { method: "GET", path: "/api/invoice/allcategories", operationId: "InvoiceApi_AllCategories" },
  { method: "POST", path: "/api/invoice/changestatus", operationId: "InvoiceApi_ChangeStatus" },
  { method: "POST", path: "/api/invoice/delete", operationId: "InvoiceApi_Delete" },
  { method: "POST", path: "/api/invoice/deletecategory", operationId: "InvoiceApi_DeleteCategory" },
  { method: "GET", path: "/api/invoice/details", operationId: "InvoiceApi_Details" },
  { method: "POST", path: "/api/invoice/new", operationId: "InvoiceApi_New" },
  { method: "POST", path: "/api/invoice/newcategory", operationId: "InvoiceApi_NewCategory" },
  { method: "GET", path: "/api/invoice/pdf", operationId: "InvoiceApi_Pdf" },
  { method: "POST", path: "/api/invoice/sendtoaccountant", operationId: "InvoiceApi_SendToAccountant" },
  { method: "POST", path: "/api/invoice/sendtoclient", operationId: "InvoiceApi_SendToClient" },
  { method: "GET", path: "/api/invoice/status", operationId: "InvoiceApi_Status" },
  { method: "POST", path: "/api/invoice/update", operationId: "InvoiceApi_Update" },
  { method: "POST", path: "/api/invoice/updatecategory", operationId: "InvoiceApi_UpdateCategory" },
  { method: "GET", path: "/api/invoice/uri", operationId: "InvoiceApi_Uri" },
  { method: "GET", path: "/api/order/all", operationId: "OrderApi_All" },
  { method: "POST", path: "/api/order/changeshippingdetails", operationId: "OrderApi_ChangeShippingDetails" },
  { method: "POST", path: "/api/order/changestatus", operationId: "OrderApi_ChangeStatus" },
  { method: "POST", path: "/api/order/delete", operationId: "OrderApi_Delete" },
  { method: "GET", path: "/api/order/details", operationId: "OrderApi_Details" },
  { method: "POST", path: "/api/order/new", operationId: "OrderApi_New" },
  { method: "GET", path: "/api/payment/supported", operationId: "PaymentApi_Supported" },
  { method: "GET", path: "/api/paymentlink/all", operationId: "PaymentLinkApi_All" },
  { method: "POST", path: "/api/paymentlink/delete", operationId: "PaymentLinkApi_Delete" },
  { method: "POST", path: "/api/paymentlink/new", operationId: "PaymentLinkApi_New" },
  { method: "GET", path: "/api/paymentlink/uri", operationId: "PaymentLinkApi_Uri" },
  { method: "GET", path: "/api/product/all", operationId: "ProductApi_All" },
  { method: "POST", path: "/api/product/delete", operationId: "ProductApi_Delete" },
  { method: "GET", path: "/api/product/details", operationId: "ProductApi_Details" },
  { method: "POST", path: "/api/product/new", operationId: "ProductApi_New" },
  { method: "POST", path: "/api/product/update", operationId: "ProductApi_Update" },
  { method: "GET", path: "/api/tax/all", operationId: "TaxApi_All" },
  { method: "POST", path: "/api/tax/delete", operationId: "TaxApi_Delete" },
  { method: "POST", path: "/api/tax/new", operationId: "TaxApi_New" },
  { method: "POST", path: "/api/tax/update", operationId: "TaxApi_Update" },
  { method: "GET", path: "/api/worktype/all", operationId: "WorkTypeApi_All" },
  { method: "POST", path: "/api/worktype/delete", operationId: "WorkTypeApi_Delete" },
  { method: "GET", path: "/api/worktype/details", operationId: "WorkTypeApi_Details" },
  { method: "POST", path: "/api/worktype/new", operationId: "WorkTypeApi_New" },
  { method: "GET", path: "/api/worktype/search", operationId: "WorkTypeApi_Search" },
  { method: "POST", path: "/api/worktype/update", operationId: "WorkTypeApi_Update" },
];

const DEFAULT_BASE_URL = "https://www.envoice.in";

function buildUrl(baseUrl: string, path: string, query: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(name, String(value));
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

function req(params: AuthParams, query?: QueryParams, body?: JsonValue): RequestOptions {
  return { key: params.key, secret: params.secret, query, body };
}

export class EnvoiceClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly apiKey?: string;
  private readonly apiSecret?: string;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.apiKey = options.apiKey;
    this.apiSecret = options.apiSecret;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query ?? {});
    const key = options.key ?? this.apiKey;
    const secret = options.secret ?? this.apiSecret;
    if (!key) {
      throw new Error("x-auth-key is required (pass `key` or set `apiKey`)");
    }
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      headers.set("x-auth-key", sanitizeHeaderValue(key));
      if (secret) {
        headers.set("x-auth-secret", sanitizeHeaderValue(secret));
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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

  /** Return all clients for the account. */
  clientAll(params: AuthParams = {}): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/api/client/all", req(params));
  }

  /** Check if the provided client can be deleted. */
  clientCanDelete(params: AuthParams & { id: number }): Promise<boolean> {
    return this.request<boolean>("GET", "/api/client/candelete", req(params, { id: params.id }));
  }

  /** Delete an existing client. */
  clientDelete(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/client/delete", req(params, undefined, params.body));
  }

  /** Return client details. Activities and invoices included. */
  clientDetails(params: AuthParams & { id: number }): Promise<unknown> {
    return this.request<unknown>("GET", "/api/client/details", req(params, { id: params.id }));
  }

  /** Create a client. */
  clientNew(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/client/new", req(params, undefined, params.body));
  }

  /** Update an existing client. */
  clientUpdate(params: AuthParams & { body: JsonValue }): Promise<void> {
    return this.request<void>("POST", "/api/client/update", req(params, undefined, params.body));
  }

  /** Return all estimations for the account. */
  estimationAll(params: AuthParams & Pagination = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/api/estimation/all",
      req(params, { "queryOptions.page": params.page, "queryOptions.pageSize": params.pageSize })
    );
  }

  /** Change estimation status. */
  estimationChangeStatus(params: AuthParams & { body: JsonValue }): Promise<boolean> {
    return this.request<boolean>("POST", "/api/estimation/changestatus", req(params, undefined, params.body));
  }

  /** Convert the estimation to an invoice. */
  estimationConvert(params: AuthParams & { body: number }): Promise<unknown> {
    return this.request<unknown>("POST", "/api/estimation/convert", req(params, undefined, params.body));
  }

  /** Delete an existing estimation. */
  estimationDelete(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/estimation/delete", req(params, undefined, params.body));
  }

  /** Return estimation data. */
  estimationDetails(params: AuthParams & { id: number }): Promise<unknown> {
    return this.request<unknown>("GET", "/api/estimation/details", req(params, { id: params.id }));
  }

  /** Create an estimation. */
  estimationNew(params: AuthParams & { body: JsonValue }): Promise<unknown> {
    return this.request<unknown>("POST", "/api/estimation/new", req(params, undefined, params.body));
  }

  /** Send the provided estimation to the client. */
  estimationSendToClient(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/estimation/sendtoclient", req(params, undefined, params.body));
  }

  /** Retrieve the status of the estimation. */
  estimationStatus(params: AuthParams & { id: number }): Promise<string> {
    return this.request<string>("GET", "/api/estimation/status", req(params, { id: params.id }));
  }

  /** Update an existing estimation. */
  estimationUpdate(params: AuthParams & { body: JsonValue }): Promise<unknown> {
    return this.request<unknown>("POST", "/api/estimation/update", req(params, undefined, params.body));
  }

  /** Return the unique url to the client's estimation. */
  estimationUri(params: AuthParams & { id: number }): Promise<unknown> {
    return this.request<unknown>("GET", "/api/estimation/uri", req(params, { id: params.id }));
  }

  /** Return all of the platform supported countries. */
  generalCountries(params: AuthParams = {}): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/api/general/countries", req(params));
  }

  /** Return all of the platform supported currencies. */
  generalCurrencies(params: AuthParams = {}): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/api/general/currencies", req(params));
  }

  /** Return all of the platform supported date formats. */
  generalDateFormats(params: AuthParams = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/api/general/dateformats", req(params));
  }

  /** Return all of the platform supported UI languages. */
  generalUiLanguages(params: AuthParams = {}): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/api/general/uilanguages", req(params));
  }

  /** Return all invoices for the account. */
  invoiceAll(params: AuthParams & Pagination = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/api/invoice/all",
      req(params, { "queryOptions.page": params.page, "queryOptions.pageSize": params.pageSize })
    );
  }

  /** Return all invoice categories for the account. */
  invoiceAllCategories(params: AuthParams & { query?: string } = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/api/invoice/allcategories", req(params, { query: params.query }));
  }

  /** Change invoice status. */
  invoiceChangeStatus(params: AuthParams & { body: JsonValue }): Promise<boolean> {
    return this.request<boolean>("POST", "/api/invoice/changestatus", req(params, undefined, params.body));
  }

  /** Delete an existing invoice. */
  invoiceDelete(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/invoice/delete", req(params, undefined, params.body));
  }

  /** Delete an existing invoice category. */
  invoiceDeleteCategory(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/invoice/deletecategory", req(params, undefined, params.body));
  }

  /** Return invoice data. */
  invoiceDetails(params: AuthParams & { id: number }): Promise<unknown> {
    return this.request<unknown>("GET", "/api/invoice/details", req(params, { id: params.id }));
  }

  /** Create an invoice. */
  invoiceNew(params: AuthParams & { body: JsonValue }): Promise<unknown> {
    return this.request<unknown>("POST", "/api/invoice/new", req(params, undefined, params.body));
  }

  /** Create an invoice category. */
  invoiceNewCategory(params: AuthParams & { body: JsonValue }): Promise<unknown> {
    return this.request<unknown>("POST", "/api/invoice/newcategory", req(params, undefined, params.body));
  }

  /** Return the PDF for the invoice. */
  invoicePdf(params: AuthParams & { id: number; signedVersion?: boolean }): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/api/invoice/pdf",
      req(params, { id: params.id, signedVersion: params.signedVersion })
    );
  }

  /** Send the provided invoice to the accountant. */
  invoiceSendToAccountant(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/invoice/sendtoaccountant", req(params, undefined, params.body));
  }

  /** Send the provided invoice to the client. */
  invoiceSendToClient(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/invoice/sendtoclient", req(params, undefined, params.body));
  }

  /** Retrieve the status of the invoice. */
  invoiceStatus(params: AuthParams & { id: number }): Promise<string> {
    return this.request<string>("GET", "/api/invoice/status", req(params, { id: params.id }));
  }

  /** Update an existing invoice. */
  invoiceUpdate(params: AuthParams & { body: JsonValue }): Promise<unknown> {
    return this.request<unknown>("POST", "/api/invoice/update", req(params, undefined, params.body));
  }

  /** Update an existing invoice category. */
  invoiceUpdateCategory(params: AuthParams & { body: JsonValue }): Promise<unknown> {
    return this.request<unknown>("POST", "/api/invoice/updatecategory", req(params, undefined, params.body));
  }

  /** Return the unique url to the client's invoice. */
  invoiceUri(params: AuthParams & { id: number }): Promise<unknown> {
    return this.request<unknown>("GET", "/api/invoice/uri", req(params, { id: params.id }));
  }

  /** Return all orders for the account. */
  orderAll(params: AuthParams & Pagination = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/api/order/all",
      req(params, { "queryOptions.page": params.page, "queryOptions.pageSize": params.pageSize })
    );
  }

  /** Change order shipping details. */
  orderChangeShippingDetails(params: AuthParams & { orderId: number; body: JsonValue }): Promise<void> {
    return this.request<void>(
      "POST",
      "/api/order/changeshippingdetails",
      req(params, { orderId: params.orderId }, params.body)
    );
  }

  /** Change order status. */
  orderChangeStatus(params: AuthParams & { body: JsonValue }): Promise<void> {
    return this.request<void>("POST", "/api/order/changestatus", req(params, undefined, params.body));
  }

  /** Delete an existing order. */
  orderDelete(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/order/delete", req(params, undefined, params.body));
  }

  /** Return order details. */
  orderDetails(params: AuthParams & { id: number }): Promise<unknown> {
    return this.request<unknown>("GET", "/api/order/details", req(params, { id: params.id }));
  }

  /** Create an order. */
  orderNew(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/order/new", req(params, undefined, params.body));
  }

  /** Return all supported payment gateways. */
  paymentSupported(params: AuthParams = {}): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/api/payment/supported", req(params));
  }

  /** Return all payment links for the account. */
  paymentLinkAll(params: AuthParams & Pagination = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/api/paymentlink/all",
      req(params, { "queryOptions.page": params.page, "queryOptions.pageSize": params.pageSize })
    );
  }

  /** Delete an existing payment link. */
  paymentLinkDelete(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/paymentlink/delete", req(params, undefined, params.body));
  }

  /** Create a payment link. */
  paymentLinkNew(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/paymentlink/new", req(params, undefined, params.body));
  }

  /** Return the unique url to the client's payment link. */
  paymentLinkUri(params: AuthParams & { id: number }): Promise<unknown> {
    return this.request<unknown>("GET", "/api/paymentlink/uri", req(params, { id: params.id }));
  }

  /** Return all products for the account. */
  productAll(params: AuthParams & Pagination = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/api/product/all",
      req(params, { "queryOptions.page": params.page, "queryOptions.pageSize": params.pageSize })
    );
  }

  /** Delete an existing product. */
  productDelete(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/product/delete", req(params, undefined, params.body));
  }

  /** Return product details. */
  productDetails(params: AuthParams & { id: number }): Promise<unknown> {
    return this.request<unknown>("GET", "/api/product/details", req(params, { id: params.id }));
  }

  /** Create a product. */
  productNew(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/product/new", req(params, undefined, params.body));
  }

  /** Update an existing product. */
  productUpdate(params: AuthParams & { body: JsonValue }): Promise<void> {
    return this.request<void>("POST", "/api/product/update", req(params, undefined, params.body));
  }

  /** Return all taxes for the account. */
  taxAll(params: AuthParams = {}): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/api/tax/all", req(params));
  }

  /** Delete an existing tax. */
  taxDelete(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/tax/delete", req(params, undefined, params.body));
  }

  /** Create a tax. */
  taxNew(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/tax/new", req(params, undefined, params.body));
  }

  /** Update an existing tax. */
  taxUpdate(params: AuthParams & { body: JsonValue }): Promise<void> {
    return this.request<void>("POST", "/api/tax/update", req(params, undefined, params.body));
  }

  /** Return all work types for the account. */
  workTypeAll(params: AuthParams = {}): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/api/worktype/all", req(params));
  }

  /** Delete an existing work type. */
  workTypeDelete(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/worktype/delete", req(params, undefined, params.body));
  }

  /** Return work type details. */
  workTypeDetails(params: AuthParams & { workTypeId: number }): Promise<unknown> {
    return this.request<unknown>("GET", "/api/worktype/details", req(params, { workTypeId: params.workTypeId }));
  }

  /** Create a work type. */
  workTypeNew(params: AuthParams & { body: JsonValue }): Promise<number> {
    return this.request<number>("POST", "/api/worktype/new", req(params, undefined, params.body));
  }

  /** Return all work types for the account that match the query param. */
  workTypeSearch(
    params: AuthParams & {
      query?: string;
      orderBy?: string;
      order?: "None" | "Asc" | "Desc";
      page?: number;
      pageSize?: number;
    } = {}
  ): Promise<unknown[]> {
    return this.request<unknown[]>(
      "GET",
      "/api/worktype/search",
      req(params, {
        "queryOptions.query": params.query,
        "queryOptions.orderBy": params.orderBy,
        "queryOptions.order": params.order,
        "queryOptions.page": params.page,
        "queryOptions.pageSize": params.pageSize,
      })
    );
  }

  /** Update an existing work type. */
  workTypeUpdate(params: AuthParams & { body: JsonValue }): Promise<void> {
    return this.request<void>("POST", "/api/worktype/update", req(params, undefined, params.body));
  }
}

export function createClient(options: ClientOptions = {}): EnvoiceClient {
  return new EnvoiceClient(options);
}
