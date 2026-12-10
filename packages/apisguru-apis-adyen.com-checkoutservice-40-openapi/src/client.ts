import { requestJson, type CoreClientConfig, type EndpointSpec } from "@factory/core";

export type JsonObject = Record<string, unknown>;

export interface AdyenCheckoutConfig extends Partial<CoreClientConfig> {
  apiKey?: string;
  baseUrl?: string;
  merchantAccount?: string;
}

export interface PaymentLinkQuery {
  linkId: string;
}

export interface PaymentPspReferenceQuery {
  paymentPspReference: string;
}

export const DEFAULT_BASE_URL = "https://checkout-test.adyen.com/v40";

export const SDK_ENDPOINTS = [
  { method: "POST", path: "/applePay/sessions", operationId: "post-applePay-sessions" },
  { method: "POST", path: "/cancels", operationId: "post-cancels" },
  { method: "POST", path: "/cardDetails", operationId: "post-cardDetails" },
  { method: "POST", path: "/donations", operationId: "post-donations" },
  { method: "POST", path: "/orders", operationId: "post-orders" },
  { method: "POST", path: "/orders/cancel", operationId: "post-orders-cancel" },
  { method: "POST", path: "/originKeys", operationId: "post-originKeys" },
  { method: "POST", path: "/paymentLinks", operationId: "post-paymentLinks" },
  { method: "GET", path: "/paymentLinks/{linkId}", operationId: "get-paymentLinks-linkId" },
  { method: "PATCH", path: "/paymentLinks/{linkId}", operationId: "patch-paymentLinks-linkId" },
  { method: "POST", path: "/paymentMethods", operationId: "post-paymentMethods" },
  { method: "POST", path: "/paymentMethods/balance", operationId: "post-paymentMethods-balance" },
  { method: "POST", path: "/paymentSession", operationId: "post-paymentSession" },
  { method: "POST", path: "/payments", operationId: "post-payments" },
  { method: "POST", path: "/payments/details", operationId: "post-payments-details" },
  { method: "POST", path: "/payments/result", operationId: "post-payments-result" },
  { method: "POST", path: "/payments/{paymentPspReference}/amountUpdates", operationId: "post-payments-paymentPspReference-amountUpdates" },
  { method: "POST", path: "/payments/{paymentPspReference}/cancels", operationId: "post-payments-paymentPspReference-cancels" },
  { method: "POST", path: "/payments/{paymentPspReference}/captures", operationId: "post-payments-paymentPspReference-captures" },
  { method: "POST", path: "/payments/{paymentPspReference}/refunds", operationId: "post-payments-paymentPspReference-refunds" },
  { method: "POST", path: "/payments/{paymentPspReference}/reversals", operationId: "post-payments-paymentPspReference-reversals" },
] as const satisfies readonly EndpointSpec[];

interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, unknown>;
  body?: unknown;
  headers?: Record<string, string>;
}

export class CheckoutClient {
  private readonly config: AdyenCheckoutConfig;

  constructor(config: AdyenCheckoutConfig = {}) {
    this.config = config;
  }

  private request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
    const headers: Record<string, string> = { Accept: "application/json", ...(opts.headers ?? {}) };
    const apiKey = this.config.apiKey;
    if (apiKey) headers["X-API-Key"] = apiKey;
    const cfg: CoreClientConfig = {
      ...this.config,
      baseUrl: this.config.baseUrl ?? DEFAULT_BASE_URL,
      headers: { ...headers, ...(this.config.headers ?? {}) },
    };
    return requestJson<T>(cfg, method, path, opts);
  }

  getApplePaySession(body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/applePay/sessions", { body });
  }

  cancelAuthorisedPayment(body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/cancels", { body });
  }

  cardDetails(body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/cardDetails", { body });
  }

  donations(body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/donations", { body });
  }

  orders(body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/orders", { body });
  }

  cancelOrder(body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/orders/cancel", { body });
  }

  originKeys(body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/originKeys", { body });
  }

  createPaymentLink(body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/paymentLinks", { body });
  }

  getPaymentLink(linkId: string): Promise<JsonObject> {
    return this.request("GET", "/paymentLinks/{linkId}", { pathParams: { linkId } });
  }

  updatePaymentLink(linkId: string, body: JsonObject = {}): Promise<JsonObject> {
    return this.request("PATCH", "/paymentLinks/{linkId}", { pathParams: { linkId }, body });
  }

  paymentMethods(body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/paymentMethods", { body });
  }

  getBalanceOfGiftCard(body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/paymentMethods/balance", { body });
  }

  paymentSession(body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/paymentSession", { body });
  }

  payments(body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/payments", { body });
  }

  paymentsDetails(body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/payments/details", { body });
  }

  verifyPaymentResult(body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/payments/result", { body });
  }

  updateAuthorisedAmount(paymentPspReference: string, body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/payments/{paymentPspReference}/amountUpdates", {
      pathParams: { paymentPspReference },
      body,
    });
  }

  cancelAuthorisedPaymentByPspReference(paymentPspReference: string, body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/payments/{paymentPspReference}/cancels", {
      pathParams: { paymentPspReference },
      body,
    });
  }

  captureAuthorisedPayment(paymentPspReference: string, body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/payments/{paymentPspReference}/captures", {
      pathParams: { paymentPspReference },
      body,
    });
  }

  refundCapturedPayment(paymentPspReference: string, body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/payments/{paymentPspReference}/refunds", {
      pathParams: { paymentPspReference },
      body,
    });
  }

  refundOrCancelPayment(paymentPspReference: string, body: JsonObject = {}): Promise<JsonObject> {
    return this.request("POST", "/payments/{paymentPspReference}/reversals", {
      pathParams: { paymentPspReference },
      body,
    });
  }
}

export function createClient(config: AdyenCheckoutConfig = {}): CheckoutClient {
  return new CheckoutClient(config);
}
