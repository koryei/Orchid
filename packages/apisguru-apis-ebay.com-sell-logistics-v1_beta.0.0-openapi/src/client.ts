/**
 * Zero-dependency TypeScript SDK for the eBay Logistics API (v1_beta.0.0).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Amount {
  currency?: string;
  value?: string;
}

export interface AdditionalOption {
  additionalCost?: Amount;
  optionType?: string;
}

export interface PhoneNumber {
  phoneNumber?: string;
}

export interface ContactAddress {
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  countryCode?: string;
  county?: string;
  postalCode?: string;
  stateOrProvince?: string;
}

export interface Contact {
  companyName?: string;
  contactAddress?: ContactAddress;
  fullName?: string;
  primaryPhone?: PhoneNumber;
}

export interface Dimensions {
  height?: string;
  length?: string;
  unit?: string;
  width?: string;
}

export interface Weight {
  unit?: string;
  value?: string;
}

export interface PackageSpecification {
  dimensions?: Dimensions;
  weight?: Weight;
}

export interface Order {
  channel?: string;
  orderId?: string;
}

export interface ErrorParameter {
  name?: string;
  value?: string;
}

export interface ApiErrorPayload {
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

export interface PickupSlot {
  pickupSlotEndTime?: string;
  pickupSlotId?: string;
  pickupSlotStartTime?: string;
  pickupSlotTimeZone?: string;
}

export interface Rate {
  additionalOptions?: AdditionalOption[];
  baseShippingCost?: Amount;
  destinationTimeZone?: string;
  maxEstimatedDeliveryDate?: string;
  minEstimatedDeliveryDate?: string;
  pickupNetworks?: string[];
  pickupSlots?: PickupSlot[];
  pickupType?: string;
  rateId?: string;
  rateRecommendation?: string[];
  shippingCarrierCode?: string;
  shippingCarrierName?: string;
  shippingServiceCode?: string;
  shippingServiceName?: string;
}

export interface ShippingQuote {
  creationDate?: string;
  expirationDate?: string;
  orders?: Order[];
  packageSpecification?: PackageSpecification;
  rates?: Rate[];
  shipFrom?: Contact;
  shipTo?: Contact;
  shippingQuoteId?: string;
  warnings?: ApiErrorPayload[];
}

export interface ShippingQuoteRequest {
  orders?: Order[];
  packageSpecification?: PackageSpecification;
  shipFrom?: Contact;
  shipTo?: Contact;
}

export interface PurchasedRate {
  additionalOptions?: AdditionalOption[];
  baseShippingCost?: Amount;
  destinationTimeZone?: string;
  maxEstimatedDeliveryDate?: string;
  minEstimatedDeliveryDate?: string;
  pickupNetworks?: string[];
  pickupSlotId?: string;
  pickupType?: string;
  rateId?: string;
  shippingCarrierCode?: string;
  shippingCarrierName?: string;
  shippingQuoteId?: string;
  shippingServiceCode?: string;
  shippingServiceName?: string;
  totalShippingCost?: Amount;
}

export interface ShipmentCancellation {
  cancellationRequestedDate?: string;
  cancellationStatus?: string;
}

export interface Shipment {
  cancellation?: ShipmentCancellation;
  creationDate?: string;
  labelCustomMessage?: string;
  labelDownloadUrl?: string;
  labelSize?: string;
  orders?: Order[];
  packageSpecification?: PackageSpecification;
  rate?: PurchasedRate;
  returnTo?: Contact;
  shipFrom?: Contact;
  shipTo?: Contact;
  shipmentId?: string;
  shipmentTrackingNumber?: string;
}

export interface CreateShipmentFromQuoteRequest {
  additionalOptions?: AdditionalOption[];
  labelCustomMessage?: string;
  labelSize?: string;
  rateId?: string;
  returnTo?: Contact;
  shippingQuoteId?: string;
}

export interface ClientOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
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
  { method: "POST", path: "/shipment/create_from_shipping_quote", operationId: "createFromShippingQuote" },
  { method: "GET", path: "/shipment/{shipmentId}", operationId: "getShipment" },
  { method: "POST", path: "/shipment/{shipmentId}/cancel", operationId: "cancelShipment" },
  { method: "GET", path: "/shipment/{shipmentId}/download_label_file", operationId: "downloadLabelFile" },
  { method: "POST", path: "/shipping_quote", operationId: "createShippingQuote" },
  { method: "GET", path: "/shipping_quote/{shippingQuoteId}", operationId: "getShippingQuote" },
];

const DEFAULT_BASE_URL = "https://api.ebay.com/sell/logistics/v1_beta";

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathParam(name: string, value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    /%2e/i.test(raw) ||
    /[\r\n]/.test(raw)
  ) {
    throw new Error(`Unsafe path parameter ${name}: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function buildUrl(
  baseUrl: string,
  path: string,
  pathParams: Record<string, string>,
  query: Record<string, string | undefined>
): string {
  const base = parseBaseUrl(baseUrl);
  const resolvedPath = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(key, value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = resolvedPath.startsWith("/") ? resolvedPath : `/${resolvedPath}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestExtras {
  pathParams?: Record<string, string>;
  query?: Record<string, string | undefined>;
  body?: unknown;
  headers?: Record<string, string | undefined>;
  accept?: string;
  expectBinary?: boolean;
}

export class EbayLogisticsClient {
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

  private async request<T>(method: string, path: string, extras: RequestExtras = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, extras.pathParams ?? {}, extras.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(key, value));
      }
      for (const [key, value] of Object.entries(extras.headers ?? {})) {
        if (value !== undefined) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
      }
      if (extras.accept) {
        headers.set("Accept", sanitizeHeaderValue("Accept", extras.accept));
      }
      if (extras.body !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      if (this.getAccessToken) {
        const token = await this.getAccessToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue("Authorization", `Bearer ${token}`));
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (extras.body !== undefined) {
          init.body = JSON.stringify(extras.body);
        }
        const response = await this.fetchFn(url, init);
        if (response.ok) {
          if (extras.expectBinary) {
            return (await response.text()) as T;
          }
          const text = await response.text();
          if (text.length === 0) {
            return undefined as T;
          }
          try {
            return JSON.parse(text) as T;
          } catch {
            throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
          }
        }
        const errorText = await response.text();
        let parsedError: unknown = errorText;
        if (errorText.length > 0) {
          try {
            parsedError = JSON.parse(errorText);
          } catch {
            parsedError = errorText;
          }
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
        throw new ApiError(`HTTP ${response.status}`, response.status, parsedError);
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

  /** POST /shipment/create_from_shipping_quote — creates a shipment from a quoted rate. */
  createFromShippingQuote(body: CreateShipmentFromQuoteRequest): Promise<Shipment> {
    return this.request<Shipment>("POST", "/shipment/create_from_shipping_quote", { body });
  }

  /** GET /shipment/{shipmentId} — retrieves the details of a shipment. */
  getShipment(shipmentId: string): Promise<Shipment> {
    return this.request<Shipment>("GET", "/shipment/{shipmentId}", {
      pathParams: { shipmentId },
    });
  }

  /** POST /shipment/{shipmentId}/cancel — cancels a shipment and deletes its label. */
  cancelShipment(shipmentId: string): Promise<Shipment> {
    return this.request<Shipment>("POST", "/shipment/{shipmentId}/cancel", {
      pathParams: { shipmentId },
    });
  }

  /** GET /shipment/{shipmentId}/download_label_file — downloads the shipment label file. */
  downloadLabelFile(shipmentId: string, accept?: string): Promise<string> {
    return this.request<string>("GET", "/shipment/{shipmentId}/download_label_file", {
      pathParams: { shipmentId },
      accept: accept ?? "application/pdf",
      expectBinary: true,
    });
  }

  /** POST /shipping_quote — creates a shipping quote with live rates. */
  createShippingQuote(
    body: ShippingQuoteRequest,
    marketplaceId: string
  ): Promise<ShippingQuote> {
    return this.request<ShippingQuote>("POST", "/shipping_quote", {
      body,
      headers: { "X-EBAY-C-MARKETPLACE-ID": marketplaceId },
    });
  }

  /** GET /shipping_quote/{shippingQuoteId} — retrieves a shipping quote. */
  getShippingQuote(shippingQuoteId: string): Promise<ShippingQuote> {
    return this.request<ShippingQuote>("GET", "/shipping_quote/{shippingQuoteId}", {
      pathParams: { shippingQuoteId },
    });
  }
}

export function createClient(options: ClientOptions = {}): EbayLogisticsClient {
  return new EbayLogisticsClient(options);
}
