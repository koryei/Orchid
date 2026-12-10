/**
 * Zero-dependency TypeScript SDK for the Google Content API for Shopping
 * (`apisguru-apis-googleapis.com-content-v2.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** JSON value exchanged with the Content API. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** JSON object exchanged with the Content API. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

type Route = readonly [method: string, path: string, operationId: string];

/**
 * Every operation of the OpenAPI document as `[method, path, operationId]`.
 * Path templates are identical to the specification keys.
 */
const ROUTES = [
  ["GET", "/accounts/authinfo", "content.accounts.authinfo"],
  ["POST", "/accounts/batch", "content.accounts.custombatch"],
  ["POST", "/accounts/{accountId}/credentials", "content.accounts.credentials.create"],
  ["GET", "/accounts/{accountId}/labels", "content.accounts.labels.list"],
  ["POST", "/accounts/{accountId}/labels", "content.accounts.labels.create"],
  ["DELETE", "/accounts/{accountId}/labels/{labelId}", "content.accounts.labels.delete"],
  ["PATCH", "/accounts/{accountId}/labels/{labelId}", "content.accounts.labels.patch"],
  ["GET", "/accounts/{accountId}/returncarrier", "content.accounts.returncarrier.list"],
  ["POST", "/accounts/{accountId}/returncarrier", "content.accounts.returncarrier.create"],
  [
    "DELETE",
    "/accounts/{accountId}/returncarrier/{carrierAccountId}",
    "content.accounts.returncarrier.delete",
  ],
  [
    "PATCH",
    "/accounts/{accountId}/returncarrier/{carrierAccountId}",
    "content.accounts.returncarrier.patch",
  ],
  ["POST", "/accountstatuses/batch", "content.accountstatuses.custombatch"],
  ["POST", "/accounttax/batch", "content.accounttax.custombatch"],
  ["POST", "/datafeeds/batch", "content.datafeeds.custombatch"],
  ["POST", "/datafeedstatuses/batch", "content.datafeedstatuses.custombatch"],
  ["POST", "/liasettings/batch", "content.liasettings.custombatch"],
  ["GET", "/liasettings/posdataproviders", "content.liasettings.listposdataproviders"],
  ["POST", "/localinventory/batch", "content.localinventory.custombatch"],
  ["POST", "/pos/batch", "content.pos.custombatch"],
  ["POST", "/products/batch", "content.products.custombatch"],
  ["POST", "/productstatuses/batch", "content.productstatuses.custombatch"],
  ["POST", "/regionalinventory/batch", "content.regionalinventory.custombatch"],
  ["POST", "/returnaddress/batch", "content.returnaddress.custombatch"],
  ["POST", "/returnpolicy/batch", "content.returnpolicy.custombatch"],
  ["POST", "/shippingsettings/batch", "content.shippingsettings.custombatch"],
  ["GET", "/{cssGroupId}/csses", "content.csses.list"],
  ["GET", "/{cssGroupId}/csses/{cssDomainId}", "content.csses.get"],
  ["POST", "/{cssGroupId}/csses/{cssDomainId}/updatelabels", "content.csses.updatelabels"],
  ["GET", "/{merchantId}/accounts", "content.accounts.list"],
  ["POST", "/{merchantId}/accounts", "content.accounts.insert"],
  ["DELETE", "/{merchantId}/accounts/{accountId}", "content.accounts.delete"],
  ["GET", "/{merchantId}/accounts/{accountId}", "content.accounts.get"],
  ["PUT", "/{merchantId}/accounts/{accountId}", "content.accounts.update"],
  ["POST", "/{merchantId}/accounts/{accountId}/claimwebsite", "content.accounts.claimwebsite"],
  ["POST", "/{merchantId}/accounts/{accountId}/link", "content.accounts.link"],
  ["GET", "/{merchantId}/accounts/{accountId}/listlinks", "content.accounts.listlinks"],
  [
    "POST",
    "/{merchantId}/accounts/{accountId}/requestphoneverification",
    "content.accounts.requestphoneverification",
  ],
  ["POST", "/{merchantId}/accounts/{accountId}/updatelabels", "content.accounts.updatelabels"],
  [
    "POST",
    "/{merchantId}/accounts/{accountId}/verifyphonenumber",
    "content.accounts.verifyphonenumber",
  ],
  ["GET", "/{merchantId}/accountstatuses", "content.accountstatuses.list"],
  ["GET", "/{merchantId}/accountstatuses/{accountId}", "content.accountstatuses.get"],
  ["GET", "/{merchantId}/accounttax", "content.accounttax.list"],
  ["GET", "/{merchantId}/accounttax/{accountId}", "content.accounttax.get"],
  ["PUT", "/{merchantId}/accounttax/{accountId}", "content.accounttax.update"],
  ["GET", "/{merchantId}/buyongoogleprograms/{regionCode}", "content.buyongoogleprograms.get"],
  [
    "PATCH",
    "/{merchantId}/buyongoogleprograms/{regionCode}",
    "content.buyongoogleprograms.patch",
  ],
  [
    "POST",
    "/{merchantId}/buyongoogleprograms/{regionCode}/activate",
    "content.buyongoogleprograms.activate",
  ],
  [
    "POST",
    "/{merchantId}/buyongoogleprograms/{regionCode}/onboard",
    "content.buyongoogleprograms.onboard",
  ],
  [
    "POST",
    "/{merchantId}/buyongoogleprograms/{regionCode}/pause",
    "content.buyongoogleprograms.pause",
  ],
  [
    "POST",
    "/{merchantId}/buyongoogleprograms/{regionCode}/requestreview",
    "content.buyongoogleprograms.requestreview",
  ],
  ["GET", "/{merchantId}/collections", "content.collections.list"],
  ["POST", "/{merchantId}/collections", "content.collections.create"],
  ["DELETE", "/{merchantId}/collections/{collectionId}", "content.collections.delete"],
  ["GET", "/{merchantId}/collections/{collectionId}", "content.collections.get"],
  ["GET", "/{merchantId}/collectionstatuses", "content.collectionstatuses.list"],
  ["GET", "/{merchantId}/collectionstatuses/{collectionId}", "content.collectionstatuses.get"],
  ["GET", "/{merchantId}/conversionsources", "content.conversionsources.list"],
  ["POST", "/{merchantId}/conversionsources", "content.conversionsources.create"],
  [
    "DELETE",
    "/{merchantId}/conversionsources/{conversionSourceId}",
    "content.conversionsources.delete",
  ],
  [
    "GET",
    "/{merchantId}/conversionsources/{conversionSourceId}",
    "content.conversionsources.get",
  ],
  [
    "PATCH",
    "/{merchantId}/conversionsources/{conversionSourceId}",
    "content.conversionsources.patch",
  ],
  [
    "POST",
    "/{merchantId}/conversionsources/{conversionSourceId}:undelete",
    "content.conversionsources.undelete",
  ],
  ["GET", "/{merchantId}/datafeeds", "content.datafeeds.list"],
  ["POST", "/{merchantId}/datafeeds", "content.datafeeds.insert"],
  ["DELETE", "/{merchantId}/datafeeds/{datafeedId}", "content.datafeeds.delete"],
  ["GET", "/{merchantId}/datafeeds/{datafeedId}", "content.datafeeds.get"],
  ["PUT", "/{merchantId}/datafeeds/{datafeedId}", "content.datafeeds.update"],
  ["POST", "/{merchantId}/datafeeds/{datafeedId}/fetchNow", "content.datafeeds.fetchnow"],
  ["GET", "/{merchantId}/datafeedstatuses", "content.datafeedstatuses.list"],
  ["GET", "/{merchantId}/datafeedstatuses/{datafeedId}", "content.datafeedstatuses.get"],
  ["GET", "/{merchantId}/freelistingsprogram", "content.freelistingsprogram.get"],
  [
    "DELETE",
    "/{merchantId}/freelistingsprogram/checkoutsettings",
    "content.freelistingsprogram.checkoutsettings.delete",
  ],
  [
    "GET",
    "/{merchantId}/freelistingsprogram/checkoutsettings",
    "content.freelistingsprogram.checkoutsettings.get",
  ],
  [
    "POST",
    "/{merchantId}/freelistingsprogram/checkoutsettings",
    "content.freelistingsprogram.checkoutsettings.insert",
  ],
  [
    "POST",
    "/{merchantId}/freelistingsprogram/requestreview",
    "content.freelistingsprogram.requestreview",
  ],
  ["GET", "/{merchantId}/liasettings", "content.liasettings.list"],
  ["GET", "/{merchantId}/liasettings/{accountId}", "content.liasettings.get"],
  ["PUT", "/{merchantId}/liasettings/{accountId}", "content.liasettings.update"],
  [
    "GET",
    "/{merchantId}/liasettings/{accountId}/accessiblegmbaccounts",
    "content.liasettings.getaccessiblegmbaccounts",
  ],
  [
    "POST",
    "/{merchantId}/liasettings/{accountId}/requestgmbaccess",
    "content.liasettings.requestgmbaccess",
  ],
  [
    "POST",
    "/{merchantId}/liasettings/{accountId}/requestinventoryverification/{country}",
    "content.liasettings.requestinventoryverification",
  ],
  [
    "POST",
    "/{merchantId}/liasettings/{accountId}/setinventoryverificationcontact",
    "content.liasettings.setinventoryverificationcontact",
  ],
  [
    "POST",
    "/{merchantId}/liasettings/{accountId}/setomnichannelexperience",
    "content.liasettings.setomnichannelexperience",
  ],
  [
    "POST",
    "/{merchantId}/liasettings/{accountId}/setposdataprovider",
    "content.liasettings.setposdataprovider",
  ],
  [
    "POST",
    "/{merchantId}/merchantsupport/renderaccountissues",
    "content.merchantsupport.renderaccountissues",
  ],
  [
    "POST",
    "/{merchantId}/merchantsupport/renderproductissues/{productId}",
    "content.merchantsupport.renderproductissues",
  ],
  [
    "POST",
    "/{merchantId}/orderinvoices/{orderId}/createChargeInvoice",
    "content.orderinvoices.createchargeinvoice",
  ],
  [
    "POST",
    "/{merchantId}/orderinvoices/{orderId}/createRefundInvoice",
    "content.orderinvoices.createrefundinvoice",
  ],
  ["GET", "/{merchantId}/orderreports/disbursements", "content.orderreports.listdisbursements"],
  [
    "GET",
    "/{merchantId}/orderreports/disbursements/{disbursementId}/transactions",
    "content.orderreports.listtransactions",
  ],
  ["GET", "/{merchantId}/orderreturns", "content.orderreturns.list"],
  [
    "POST",
    "/{merchantId}/orderreturns/createOrderReturn",
    "content.orderreturns.createorderreturn",
  ],
  ["GET", "/{merchantId}/orderreturns/{returnId}", "content.orderreturns.get"],
  [
    "POST",
    "/{merchantId}/orderreturns/{returnId}/acknowledge",
    "content.orderreturns.acknowledge",
  ],
  ["POST", "/{merchantId}/orderreturns/{returnId}/labels", "content.orderreturns.labels.create"],
  ["POST", "/{merchantId}/orderreturns/{returnId}/process", "content.orderreturns.process"],
  ["GET", "/{merchantId}/orders", "content.orders.list"],
  ["GET", "/{merchantId}/orders/{orderId}", "content.orders.get"],
  ["POST", "/{merchantId}/orders/{orderId}/acknowledge", "content.orders.acknowledge"],
  ["POST", "/{merchantId}/orders/{orderId}/cancel", "content.orders.cancel"],
  ["POST", "/{merchantId}/orders/{orderId}/cancelLineItem", "content.orders.cancellineitem"],
  ["POST", "/{merchantId}/orders/{orderId}/captureOrder", "content.orders.captureOrder"],
  [
    "POST",
    "/{merchantId}/orders/{orderId}/inStoreRefundLineItem",
    "content.orders.instorerefundlineitem",
  ],
  ["POST", "/{merchantId}/orders/{orderId}/refunditem", "content.orders.refunditem"],
  ["POST", "/{merchantId}/orders/{orderId}/refundorder", "content.orders.refundorder"],
  [
    "POST",
    "/{merchantId}/orders/{orderId}/rejectReturnLineItem",
    "content.orders.rejectreturnlineitem",
  ],
  [
    "POST",
    "/{merchantId}/orders/{orderId}/returnRefundLineItem",
    "content.orders.returnrefundlineitem",
  ],
  [
    "POST",
    "/{merchantId}/orders/{orderId}/setLineItemMetadata",
    "content.orders.setlineitemmetadata",
  ],
  ["POST", "/{merchantId}/orders/{orderId}/shipLineItems", "content.orders.shiplineitems"],
  ["POST", "/{merchantId}/orders/{orderId}/testreturn", "content.orders.createtestreturn"],
  [
    "POST",
    "/{merchantId}/orders/{orderId}/updateLineItemShippingDetails",
    "content.orders.updatelineitemshippingdetails",
  ],
  [
    "POST",
    "/{merchantId}/orders/{orderId}/updateMerchantOrderId",
    "content.orders.updatemerchantorderid",
  ],
  ["POST", "/{merchantId}/orders/{orderId}/updateShipment", "content.orders.updateshipment"],
  [
    "GET",
    "/{merchantId}/ordersbymerchantid/{merchantOrderId}",
    "content.orders.getbymerchantorderid",
  ],
  ["POST", "/{merchantId}/ordertrackingsignals", "content.ordertrackingsignals.create"],
  ["POST", "/{merchantId}/pos/{targetMerchantId}/inventory", "content.pos.inventory"],
  ["POST", "/{merchantId}/pos/{targetMerchantId}/sale", "content.pos.sale"],
  ["GET", "/{merchantId}/pos/{targetMerchantId}/store", "content.pos.list"],
  ["POST", "/{merchantId}/pos/{targetMerchantId}/store", "content.pos.insert"],
  ["DELETE", "/{merchantId}/pos/{targetMerchantId}/store/{storeCode}", "content.pos.delete"],
  ["GET", "/{merchantId}/pos/{targetMerchantId}/store/{storeCode}", "content.pos.get"],
  ["POST", "/{merchantId}/productdeliverytime", "content.productdeliverytime.create"],
  [
    "DELETE",
    "/{merchantId}/productdeliverytime/{productId}",
    "content.productdeliverytime.delete",
  ],
  ["GET", "/{merchantId}/productdeliverytime/{productId}", "content.productdeliverytime.get"],
  ["GET", "/{merchantId}/products", "content.products.list"],
  ["POST", "/{merchantId}/products", "content.products.insert"],
  ["DELETE", "/{merchantId}/products/{productId}", "content.products.delete"],
  ["GET", "/{merchantId}/products/{productId}", "content.products.get"],
  ["PATCH", "/{merchantId}/products/{productId}", "content.products.update"],
  ["POST", "/{merchantId}/products/{productId}/localinventory", "content.localinventory.insert"],
  [
    "POST",
    "/{merchantId}/products/{productId}/regionalinventory",
    "content.regionalinventory.insert",
  ],
  ["GET", "/{merchantId}/productstatuses", "content.productstatuses.list"],
  ["GET", "/{merchantId}/productstatuses/{productId}", "content.productstatuses.get"],
  ["GET", "/{merchantId}/promotions", "content.promotions.list"],
  ["POST", "/{merchantId}/promotions", "content.promotions.create"],
  ["GET", "/{merchantId}/promotions/{id}", "content.promotions.get"],
  ["GET", "/{merchantId}/pubsubnotificationsettings", "content.pubsubnotificationsettings.get"],
  [
    "PUT",
    "/{merchantId}/pubsubnotificationsettings",
    "content.pubsubnotificationsettings.update",
  ],
  ["GET", "/{merchantId}/quotas", "content.quotas.list"],
  ["GET", "/{merchantId}/recommendations/generate", "content.recommendations.generate"],
  [
    "POST",
    "/{merchantId}/recommendations/reportInteraction",
    "content.recommendations.reportInteraction",
  ],
  ["GET", "/{merchantId}/regions", "content.regions.list"],
  ["POST", "/{merchantId}/regions", "content.regions.create"],
  ["DELETE", "/{merchantId}/regions/{regionId}", "content.regions.delete"],
  ["GET", "/{merchantId}/regions/{regionId}", "content.regions.get"],
  ["PATCH", "/{merchantId}/regions/{regionId}", "content.regions.patch"],
  ["POST", "/{merchantId}/reports/search", "content.reports.search"],
  ["GET", "/{merchantId}/returnaddress", "content.returnaddress.list"],
  ["POST", "/{merchantId}/returnaddress", "content.returnaddress.insert"],
  ["DELETE", "/{merchantId}/returnaddress/{returnAddressId}", "content.returnaddress.delete"],
  ["GET", "/{merchantId}/returnaddress/{returnAddressId}", "content.returnaddress.get"],
  ["GET", "/{merchantId}/returnpolicy", "content.returnpolicy.list"],
  ["POST", "/{merchantId}/returnpolicy", "content.returnpolicy.insert"],
  ["DELETE", "/{merchantId}/returnpolicy/{returnPolicyId}", "content.returnpolicy.delete"],
  ["GET", "/{merchantId}/returnpolicy/{returnPolicyId}", "content.returnpolicy.get"],
  ["GET", "/{merchantId}/returnpolicyonline", "content.returnpolicyonline.list"],
  ["POST", "/{merchantId}/returnpolicyonline", "content.returnpolicyonline.create"],
  [
    "DELETE",
    "/{merchantId}/returnpolicyonline/{returnPolicyId}",
    "content.returnpolicyonline.delete",
  ],
  ["GET", "/{merchantId}/returnpolicyonline/{returnPolicyId}", "content.returnpolicyonline.get"],
  [
    "PATCH",
    "/{merchantId}/returnpolicyonline/{returnPolicyId}",
    "content.returnpolicyonline.patch",
  ],
  ["GET", "/{merchantId}/settlementreports", "content.settlementreports.list"],
  ["GET", "/{merchantId}/settlementreports/{settlementId}", "content.settlementreports.get"],
  [
    "GET",
    "/{merchantId}/settlementreports/{settlementId}/transactions",
    "content.settlementtransactions.list",
  ],
  ["GET", "/{merchantId}/shippingsettings", "content.shippingsettings.list"],
  ["GET", "/{merchantId}/shippingsettings/{accountId}", "content.shippingsettings.get"],
  ["PUT", "/{merchantId}/shippingsettings/{accountId}", "content.shippingsettings.update"],
  ["GET", "/{merchantId}/shoppingadsprogram", "content.shoppingadsprogram.get"],
  [
    "POST",
    "/{merchantId}/shoppingadsprogram/requestreview",
    "content.shoppingadsprogram.requestreview",
  ],
  ["GET", "/{merchantId}/supportedCarriers", "content.shippingsettings.getsupportedcarriers"],
  ["GET", "/{merchantId}/supportedHolidays", "content.shippingsettings.getsupportedholidays"],
  [
    "GET",
    "/{merchantId}/supportedPickupServices",
    "content.shippingsettings.getsupportedpickupservices",
  ],
  ["POST", "/{merchantId}/testorders", "content.orders.createtestorder"],
  ["POST", "/{merchantId}/testorders/{orderId}/advance", "content.orders.advancetestorder"],
  [
    "POST",
    "/{merchantId}/testorders/{orderId}/cancelByCustomer",
    "content.orders.canceltestorderbycustomer",
  ],
  [
    "GET",
    "/{merchantId}/testordertemplates/{templateName}",
    "content.orders.gettestordertemplate",
  ],
] as const satisfies readonly Route[];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

/** Union of every OpenAPI `operationId` implemented by this SDK. */
export type OperationId = (typeof ROUTES)[number][2];

type StripPrefix<S extends string> = S extends `content.${infer Rest}` ? Rest : S;

type CamelCase<S extends string> = S extends `${infer Head}.${infer Tail}`
  ? `${Head}${Capitalize<CamelCase<Tail>>}`
  : S;

/** Method name generated for an operation, for example `accountsList`. */
export type MethodName<Id extends string> = CamelCase<StripPrefix<Id>>;

/** Union of every generated method name. */
export type MethodNames = MethodName<OperationId>;

/** One generated typed method. */
export type OperationMethod = (options?: CallOptions) => Promise<JsonValue>;

/** Every generated typed method, keyed by its camel-cased operation name. */
export type OperationMethods = { [K in MethodNames]: OperationMethod };

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options shared by every generated method. */
export interface CallOptions {
  pathParams?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: JsonValue;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Constructor options for {@link ContentClient}. */
export interface ClientOptions {
  baseUrl?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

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

const DEFAULT_BASE_URL = "https://shoppingcontent.googleapis.com/content/v2.1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const PATH_PARAM_PATTERN = /\{([^}]+)\}/g;

function camelize(operationId: string): string {
  const tail = operationId.startsWith("content.") ? operationId.slice(8) : operationId;
  return tail
    .split(".")
    .map((part, index) => (index === 0 ? part : `${part.charAt(0).toUpperCase()}${part.slice(1)}`))
    .join("");
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): JsonValue | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Google Content API for Shopping.
 *
 * Every OpenAPI operation is reachable through {@link ContentClient.call} and
 * through the generated {@link ContentClient.ops} table, for example
 * `client.ops.accountsList({ query: { maxResults: 10 } })`.
 */
export class ContentClient {
  readonly baseUrl: string;
  readonly ops: OperationMethods;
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

    const table: Record<string, OperationMethod> = {};
    for (const [, , operationId] of ROUTES) {
      table[camelize(operationId)] = (callOptions?: CallOptions) =>
        this.call(operationId, callOptions);
    }
    this.ops = table as OperationMethods;
  }

  /** The `(method, path)` pair registered for an operation id. */
  endpoint(operationId: OperationId): EndpointSpec {
    const route = ROUTES.find(([, , id]) => id === operationId);
    if (!route) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return { method: route[0], path: route[1], operationId: route[2] };
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(PATH_PARAM_PATTERN, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  /**
   * Invokes one OpenAPI operation.
   *
   * Retries `429`/`5xx` responses honouring `Retry-After`, aborts after
   * `timeoutMs` and never sends a request to a foreign origin.
   */
  async call(operationId: OperationId, options: CallOptions = {}): Promise<JsonValue> {
    const endpoint = this.endpoint(operationId);
    const url = this.buildUrl(endpoint.path, options.pathParams, options.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      if (options.signal?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method: endpoint.method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed ?? null;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${endpoint.method} ${endpoint.path}`,
          response.status,
          parsed
        );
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
    throw new Error(`Request failed: ${endpoint.method} ${endpoint.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ContentClient(options)`. */
export function createClient(options: ClientOptions = {}): ContentClient {
  return new ContentClient(options);
}
