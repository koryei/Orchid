/**
 * Zero-dependency TypeScript SDK for the Adyen Management API (v3).
 *
 * Transport is pure Web Standards: fetch, URL, Headers and AbortController.
 * Every operation declared in the OpenAPI document is reachable through
 * {@link ManagementServiceClient.call} and described by {@link SDK_ENDPOINTS}.
 */
import {
  assertBoundedJson,
  assertSafeBaseUrl,
  assertSafeHeaderName,
  createSingleFlight,
  encodePathParam,
  isSafePath,
  isSafeQueryValue,
  redactSecrets,
  sanitizeHeaderValue,
} from "./security";

/** Loose JSON object shape used for free-form Adyen payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** A single path, query or header parameter of an operation. */
export interface ParameterSpec {
  readonly name: string;
  readonly in: "path" | "query" | "header";
  readonly required: boolean;
}

/** One entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
  readonly params: readonly ParameterSpec[];
  readonly hasBody: boolean;
}

/** Per-call overrides accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ManagementServiceClient}. */
export interface ManagementServiceClientConfig {
  /** Base URL of the API, including the version segment. */
  baseUrl?: string;
  /** API key sent as the `X-API-Key` header. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Per-attempt timeout in milliseconds. */
  timeoutMs?: number;
  /** Number of retries for retryable failures. */
  maxRetries?: number;
  /** Signal that aborts every request of this client. */
  signal?: AbortSignal;
  /** Optional OAuth-style bearer token provider with single-flight refresh. */
  tokenProvider?: TokenProvider;
}

/** Error thrown for every non-2xx response. */
export class ManagementApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ManagementApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://management-test.adyen.com/v3";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

const p = (name: string, required = true): ParameterSpec => ({
  name,
  in: "path",
  required,
});

const q = (name: string, required = false): ParameterSpec => ({
  name,
  in: "query",
  required,
});

const o = (
  method: string,
  path: string,
  operationId: string,
  summary: string,
  params: readonly ParameterSpec[],
  hasBody = false
): EndpointSpec => ({ method, path, operationId, summary, params, hasBody });

/** Every (method, path) pair exposed by this SDK, mirroring the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  o("GET", "/companies", "get-companies", "Get a list of company accounts", [q("pageNumber"), q("pageSize")]),
  o("GET", "/companies/{companyId}", "get-companies-companyId", "Get a company account", [p("companyId")]),
  o("GET", "/companies/{companyId}/androidApps", "get-companies-companyId-androidApps", "Get a list of Android apps", [
    p("companyId"),
    q("pageNumber"),
    q("pageSize"),
    q("packageName"),
    q("versionCode"),
  ]),
  o("POST", "/companies/{companyId}/androidApps", "post-companies-companyId-androidApps", "Upload Android App", [p("companyId")], true),
  o("GET", "/companies/{companyId}/androidApps/{id}", "get-companies-companyId-androidApps-id", "Get Android app", [p("companyId"), p("id")]),
  o("GET", "/companies/{companyId}/androidCertificates", "get-companies-companyId-androidCertificates", "Get a list of Android certificates", [
    p("companyId"),
    q("pageNumber"),
    q("pageSize"),
    q("certificateName"),
  ]),
  o("GET", "/companies/{companyId}/apiCredentials", "get-companies-companyId-apiCredentials", "Get a list of API credentials", [
    p("companyId"),
    q("pageNumber"),
    q("pageSize"),
  ]),
  o("POST", "/companies/{companyId}/apiCredentials", "post-companies-companyId-apiCredentials", "Create an API credential", [p("companyId")], true),
  o("GET", "/companies/{companyId}/apiCredentials/{apiCredentialId}", "get-companies-companyId-apiCredentials-apiCredentialId", "Get an API credential", [
    p("companyId"),
    p("apiCredentialId"),
  ]),
  o(
    "PATCH",
    "/companies/{companyId}/apiCredentials/{apiCredentialId}",
    "patch-companies-companyId-apiCredentials-apiCredentialId",
    "Update an API credential",
    [p("companyId"), p("apiCredentialId")],
    true
  ),
  o(
    "GET",
    "/companies/{companyId}/apiCredentials/{apiCredentialId}/allowedOrigins",
    "get-companies-companyId-apiCredentials-apiCredentialId-allowedOrigins",
    "Get a list of allowed origins",
    [p("companyId"), p("apiCredentialId")]
  ),
  o(
    "POST",
    "/companies/{companyId}/apiCredentials/{apiCredentialId}/allowedOrigins",
    "post-companies-companyId-apiCredentials-apiCredentialId-allowedOrigins",
    "Create an allowed origin",
    [p("companyId"), p("apiCredentialId")],
    true
  ),
  o(
    "DELETE",
    "/companies/{companyId}/apiCredentials/{apiCredentialId}/allowedOrigins/{originId}",
    "delete-companies-companyId-apiCredentials-apiCredentialId-allowedOrigins-originId",
    "Delete an allowed origin",
    [p("companyId"), p("apiCredentialId"), p("originId")]
  ),
  o(
    "GET",
    "/companies/{companyId}/apiCredentials/{apiCredentialId}/allowedOrigins/{originId}",
    "get-companies-companyId-apiCredentials-apiCredentialId-allowedOrigins-originId",
    "Get an allowed origin",
    [p("companyId"), p("apiCredentialId"), p("originId")]
  ),
  o(
    "POST",
    "/companies/{companyId}/apiCredentials/{apiCredentialId}/generateApiKey",
    "post-companies-companyId-apiCredentials-apiCredentialId-generateApiKey",
    "Generate new API key",
    [p("companyId"), p("apiCredentialId")]
  ),
  o(
    "POST",
    "/companies/{companyId}/apiCredentials/{apiCredentialId}/generateClientKey",
    "post-companies-companyId-apiCredentials-apiCredentialId-generateClientKey",
    "Generate new client key",
    [p("companyId"), p("apiCredentialId")]
  ),
  o("GET", "/companies/{companyId}/billingEntities", "get-companies-companyId-billingEntities", "Get a list of billing entities", [
    p("companyId"),
    q("name"),
  ]),
  o("GET", "/companies/{companyId}/merchants", "get-companies-companyId-merchants", "Get a list of merchant accounts", [
    p("companyId"),
    q("pageNumber"),
    q("pageSize"),
  ]),
  o("GET", "/companies/{companyId}/shippingLocations", "get-companies-companyId-shippingLocations", "Get a list of shipping locations", [
    p("companyId"),
    q("name"),
    q("offset"),
    q("limit"),
  ]),
  o("POST", "/companies/{companyId}/shippingLocations", "post-companies-companyId-shippingLocations", "Create a shipping location", [p("companyId")], true),
  o("GET", "/companies/{companyId}/terminalActions", "get-companies-companyId-terminalActions", "Get a list of terminal actions", [
    p("companyId"),
    q("pageNumber"),
    q("pageSize"),
    q("status"),
    q("type"),
  ]),
  o("GET", "/companies/{companyId}/terminalActions/{actionId}", "get-companies-companyId-terminalActions-actionId", "Get terminal action", [
    p("companyId"),
    p("actionId"),
  ]),
  o("GET", "/companies/{companyId}/terminalLogos", "get-companies-companyId-terminalLogos", "Get the terminal logo", [
    p("companyId"),
    q("model", true),
  ]),
  o("PATCH", "/companies/{companyId}/terminalLogos", "patch-companies-companyId-terminalLogos", "Update the terminal logo", [
    p("companyId"),
    q("model", true),
  ], true),
  o("GET", "/companies/{companyId}/terminalModels", "get-companies-companyId-terminalModels", "Get a list of terminal models", [p("companyId")]),
  o("GET", "/companies/{companyId}/terminalOrders", "get-companies-companyId-terminalOrders", "Get a list of orders", [
    p("companyId"),
    q("customerOrderReference"),
    q("status"),
    q("offset"),
    q("limit"),
  ]),
  o("POST", "/companies/{companyId}/terminalOrders", "post-companies-companyId-terminalOrders", "Create an order", [p("companyId")], true),
  o("GET", "/companies/{companyId}/terminalOrders/{orderId}", "get-companies-companyId-terminalOrders-orderId", "Get an order", [
    p("companyId"),
    p("orderId"),
  ]),
  o("PATCH", "/companies/{companyId}/terminalOrders/{orderId}", "patch-companies-companyId-terminalOrders-orderId", "Update an order", [
    p("companyId"),
    p("orderId"),
  ], true),
  o("POST", "/companies/{companyId}/terminalOrders/{orderId}/cancel", "post-companies-companyId-terminalOrders-orderId-cancel", "Cancel an order", [
    p("companyId"),
    p("orderId"),
  ]),
  o("GET", "/companies/{companyId}/terminalProducts", "get-companies-companyId-terminalProducts", "Get a list of terminal products", [
    p("companyId"),
    q("country", true),
    q("terminalModelId"),
    q("offset"),
    q("limit"),
  ]),
  o("GET", "/companies/{companyId}/terminalSettings", "get-companies-companyId-terminalSettings", "Get terminal settings", [p("companyId")]),
  o("PATCH", "/companies/{companyId}/terminalSettings", "patch-companies-companyId-terminalSettings", "Update terminal settings", [p("companyId")], true),
  o("GET", "/companies/{companyId}/users", "get-companies-companyId-users", "Get a list of users", [
    p("companyId"),
    q("pageNumber"),
    q("pageSize"),
    q("username"),
  ]),
  o("POST", "/companies/{companyId}/users", "post-companies-companyId-users", "Create a new user", [p("companyId")], true),
  o("GET", "/companies/{companyId}/users/{userId}", "get-companies-companyId-users-userId", "Get user details", [p("companyId"), p("userId")]),
  o("PATCH", "/companies/{companyId}/users/{userId}", "patch-companies-companyId-users-userId", "Update user details", [p("companyId"), p("userId")], true),
  o("GET", "/companies/{companyId}/webhooks", "get-companies-companyId-webhooks", "List all webhooks", [
    p("companyId"),
    q("pageNumber"),
    q("pageSize"),
  ]),
  o("POST", "/companies/{companyId}/webhooks", "post-companies-companyId-webhooks", "Set up a webhook", [p("companyId")], true),
  o("DELETE", "/companies/{companyId}/webhooks/{webhookId}", "delete-companies-companyId-webhooks-webhookId", "Remove a webhook", [
    p("companyId"),
    p("webhookId"),
  ]),
  o("GET", "/companies/{companyId}/webhooks/{webhookId}", "get-companies-companyId-webhooks-webhookId", "Get a webhook", [
    p("companyId"),
    p("webhookId"),
  ]),
  o("PATCH", "/companies/{companyId}/webhooks/{webhookId}", "patch-companies-companyId-webhooks-webhookId", "Update a webhook", [
    p("companyId"),
    p("webhookId"),
  ], true),
  o(
    "POST",
    "/companies/{companyId}/webhooks/{webhookId}/generateHmac",
    "post-companies-companyId-webhooks-webhookId-generateHmac",
    "Generate an HMAC key",
    [p("companyId"), p("webhookId")]
  ),
  o(
    "POST",
    "/companies/{companyId}/webhooks/{webhookId}/test",
    "post-companies-companyId-webhooks-webhookId-test",
    "Test a webhook",
    [p("companyId"), p("webhookId")],
    true
  ),
  o("GET", "/me", "get-me", "Get API credential details", []),
  o("GET", "/me/allowedOrigins", "get-me-allowedOrigins", "Get allowed origins", []),
  o("POST", "/me/allowedOrigins", "post-me-allowedOrigins", "Add allowed origin", [], true),
  o("DELETE", "/me/allowedOrigins/{originId}", "delete-me-allowedOrigins-originId", "Remove allowed origin", [p("originId")]),
  o("GET", "/me/allowedOrigins/{originId}", "get-me-allowedOrigins-originId", "Get allowed origin details", [p("originId")]),
  o("POST", "/me/generateClientKey", "post-me-generateClientKey", "Generate a client key", []),
  o("GET", "/merchants", "get-merchants", "Get a list of merchant accounts", [q("pageNumber"), q("pageSize")]),
  o("POST", "/merchants", "post-merchants", "Create a merchant account", [], true),
  o("GET", "/merchants/{merchantId}", "get-merchants-merchantId", "Get a merchant account", [p("merchantId")]),
  o("POST", "/merchants/{merchantId}/activate", "post-merchants-merchantId-activate", "Request to activate a merchant account", [p("merchantId")]),
  o("GET", "/merchants/{merchantId}/apiCredentials", "get-merchants-merchantId-apiCredentials", "Get a list of API credentials", [
    p("merchantId"),
    q("pageNumber"),
    q("pageSize"),
  ]),
  o("POST", "/merchants/{merchantId}/apiCredentials", "post-merchants-merchantId-apiCredentials", "Create an API credential", [p("merchantId")], true),
  o("GET", "/merchants/{merchantId}/apiCredentials/{apiCredentialId}", "get-merchants-merchantId-apiCredentials-apiCredentialId", "Get an API credential", [
    p("merchantId"),
    p("apiCredentialId"),
  ]),
  o(
    "PATCH",
    "/merchants/{merchantId}/apiCredentials/{apiCredentialId}",
    "patch-merchants-merchantId-apiCredentials-apiCredentialId",
    "Update an API credential",
    [p("merchantId"), p("apiCredentialId")],
    true
  ),
  o(
    "GET",
    "/merchants/{merchantId}/apiCredentials/{apiCredentialId}/allowedOrigins",
    "get-merchants-merchantId-apiCredentials-apiCredentialId-allowedOrigins",
    "Get a list of allowed origins",
    [p("merchantId"), p("apiCredentialId")]
  ),
  o(
    "POST",
    "/merchants/{merchantId}/apiCredentials/{apiCredentialId}/allowedOrigins",
    "post-merchants-merchantId-apiCredentials-apiCredentialId-allowedOrigins",
    "Create an allowed origin",
    [p("merchantId"), p("apiCredentialId")],
    true
  ),
  o(
    "DELETE",
    "/merchants/{merchantId}/apiCredentials/{apiCredentialId}/allowedOrigins/{originId}",
    "delete-merchants-merchantId-apiCredentials-apiCredentialId-allowedOrigins-originId",
    "Delete an allowed origin",
    [p("merchantId"), p("apiCredentialId"), p("originId")]
  ),
  o(
    "GET",
    "/merchants/{merchantId}/apiCredentials/{apiCredentialId}/allowedOrigins/{originId}",
    "get-merchants-merchantId-apiCredentials-apiCredentialId-allowedOrigins-originId",
    "Get an allowed origin",
    [p("merchantId"), p("apiCredentialId"), p("originId")]
  ),
  o(
    "POST",
    "/merchants/{merchantId}/apiCredentials/{apiCredentialId}/generateApiKey",
    "post-merchants-merchantId-apiCredentials-apiCredentialId-generateApiKey",
    "Generate new API key",
    [p("merchantId"), p("apiCredentialId")]
  ),
  o(
    "POST",
    "/merchants/{merchantId}/apiCredentials/{apiCredentialId}/generateClientKey",
    "post-merchants-merchantId-apiCredentials-apiCredentialId-generateClientKey",
    "Generate new client key",
    [p("merchantId"), p("apiCredentialId")]
  ),
  o("GET", "/merchants/{merchantId}/billingEntities", "get-merchants-merchantId-billingEntities", "Get a list of billing entities", [
    p("merchantId"),
    q("name"),
  ]),
  o("GET", "/merchants/{merchantId}/paymentMethodSettings", "get-merchants-merchantId-paymentMethodSettings", "Get all payment methods", [
    p("merchantId"),
    q("storeId"),
    q("businessLineId"),
    q("pageSize"),
    q("pageNumber"),
  ]),
  o("POST", "/merchants/{merchantId}/paymentMethodSettings", "post-merchants-merchantId-paymentMethodSettings", "Request a payment method", [p("merchantId")], true),
  o("GET", "/merchants/{merchantId}/paymentMethodSettings/{paymentMethodId}", "get-merchants-merchantId-paymentMethodSettings-paymentMethodId", "Get payment method details", [
    p("merchantId"),
    p("paymentMethodId"),
  ]),
  o(
    "PATCH",
    "/merchants/{merchantId}/paymentMethodSettings/{paymentMethodId}",
    "patch-merchants-merchantId-paymentMethodSettings-paymentMethodId",
    "Update a payment method",
    [p("merchantId"), p("paymentMethodId")],
    true
  ),
  o(
    "POST",
    "/merchants/{merchantId}/paymentMethodSettings/{paymentMethodId}/addApplePayDomains",
    "post-merchants-merchantId-paymentMethodSettings-paymentMethodId-addApplePayDomains",
    "Add an Apple Pay domain",
    [p("merchantId"), p("paymentMethodId")],
    true
  ),
  o(
    "GET",
    "/merchants/{merchantId}/paymentMethodSettings/{paymentMethodId}/getApplePayDomains",
    "get-merchants-merchantId-paymentMethodSettings-paymentMethodId-getApplePayDomains",
    "Get Apple Pay domains",
    [p("merchantId"), p("paymentMethodId")]
  ),
  o("GET", "/merchants/{merchantId}/payoutSettings", "get-merchants-merchantId-payoutSettings", "Get a list of payout settings", [p("merchantId")]),
  o("POST", "/merchants/{merchantId}/payoutSettings", "post-merchants-merchantId-payoutSettings", "Add a payout setting", [p("merchantId")], true),
  o("DELETE", "/merchants/{merchantId}/payoutSettings/{payoutSettingsId}", "delete-merchants-merchantId-payoutSettings-payoutSettingsId", "Delete a payout setting", [
    p("merchantId"),
    p("payoutSettingsId"),
  ]),
  o("GET", "/merchants/{merchantId}/payoutSettings/{payoutSettingsId}", "get-merchants-merchantId-payoutSettings-payoutSettingsId", "Get a payout setting", [
    p("merchantId"),
    p("payoutSettingsId"),
  ]),
  o("PATCH", "/merchants/{merchantId}/payoutSettings/{payoutSettingsId}", "patch-merchants-merchantId-payoutSettings-payoutSettingsId", "Update a payout setting", [
    p("merchantId"),
    p("payoutSettingsId"),
  ], true),
  o("GET", "/merchants/{merchantId}/shippingLocations", "get-merchants-merchantId-shippingLocations", "Get a list of shipping locations", [
    p("merchantId"),
    q("name"),
    q("offset"),
    q("limit"),
  ]),
  o("POST", "/merchants/{merchantId}/shippingLocations", "post-merchants-merchantId-shippingLocations", "Create a shipping location", [p("merchantId")], true),
  o("GET", "/merchants/{merchantId}/splitConfigurations", "get-merchants-merchantId-splitConfigurations", "Get a list of split configurations", [p("merchantId")]),
  o("POST", "/merchants/{merchantId}/splitConfigurations", "post-merchants-merchantId-splitConfigurations", "Create a split configuration", [p("merchantId")], true),
  o("DELETE", "/merchants/{merchantId}/splitConfigurations/{splitConfigurationId}", "delete-merchants-merchantId-splitConfigurations-splitConfigurationId", "Delete a split configuration", [
    p("merchantId"),
    p("splitConfigurationId"),
  ]),
  o("GET", "/merchants/{merchantId}/splitConfigurations/{splitConfigurationId}", "get-merchants-merchantId-splitConfigurations-splitConfigurationId", "Get a split configuration", [
    p("merchantId"),
    p("splitConfigurationId"),
  ]),
  o(
    "PATCH",
    "/merchants/{merchantId}/splitConfigurations/{splitConfigurationId}",
    "patch-merchants-merchantId-splitConfigurations-splitConfigurationId",
    "Update split configuration description",
    [p("merchantId"), p("splitConfigurationId")],
    true
  ),
  o(
    "POST",
    "/merchants/{merchantId}/splitConfigurations/{splitConfigurationId}",
    "post-merchants-merchantId-splitConfigurations-splitConfigurationId",
    "Create a rule",
    [p("merchantId"), p("splitConfigurationId")],
    true
  ),
  o(
    "DELETE",
    "/merchants/{merchantId}/splitConfigurations/{splitConfigurationId}/rules/{ruleId}",
    "delete-merchants-merchantId-splitConfigurations-splitConfigurationId-rules-ruleId",
    "Delete a split configuration rule",
    [p("merchantId"), p("splitConfigurationId"), p("ruleId")]
  ),
  o(
    "PATCH",
    "/merchants/{merchantId}/splitConfigurations/{splitConfigurationId}/rules/{ruleId}",
    "patch-merchants-merchantId-splitConfigurations-splitConfigurationId-rules-ruleId",
    "Update split conditions",
    [p("merchantId"), p("splitConfigurationId"), p("ruleId")],
    true
  ),
  o(
    "PATCH",
    "/merchants/{merchantId}/splitConfigurations/{splitConfigurationId}/rules/{ruleId}/splitLogic/{splitLogicId}",
    "patch-merchants-merchantId-splitConfigurations-splitConfigurationId-rules-ruleId-splitLogic-splitLogicId",
    "Update the split logic",
    [p("merchantId"), p("splitConfigurationId"), p("ruleId"), p("splitLogicId")],
    true
  ),
  o("GET", "/merchants/{merchantId}/stores", "get-merchants-merchantId-stores", "Get a list of stores", [
    p("merchantId"),
    q("pageNumber"),
    q("pageSize"),
    q("reference"),
  ]),
  o("POST", "/merchants/{merchantId}/stores", "post-merchants-merchantId-stores", "Create a store", [p("merchantId")], true),
  o("GET", "/merchants/{merchantId}/stores/{reference}/terminalLogos", "get-merchants-merchantId-stores-reference-terminalLogos", "Get the terminal logo", [
    p("merchantId"),
    p("reference"),
    q("model", true),
  ]),
  o("PATCH", "/merchants/{merchantId}/stores/{reference}/terminalLogos", "patch-merchants-merchantId-stores-reference-terminalLogos", "Update the terminal logo", [
    p("merchantId"),
    p("reference"),
    q("model", true),
  ], true),
  o("GET", "/merchants/{merchantId}/stores/{reference}/terminalSettings", "get-merchants-merchantId-stores-reference-terminalSettings", "Get terminal settings", [
    p("merchantId"),
    p("reference"),
  ]),
  o("PATCH", "/merchants/{merchantId}/stores/{reference}/terminalSettings", "patch-merchants-merchantId-stores-reference-terminalSettings", "Update terminal settings", [
    p("merchantId"),
    p("reference"),
  ], true),
  o("GET", "/merchants/{merchantId}/stores/{storeId}", "get-merchants-merchantId-stores-storeId", "Get a store", [p("merchantId"), p("storeId")]),
  o("PATCH", "/merchants/{merchantId}/stores/{storeId}", "patch-merchants-merchantId-stores-storeId", "Update a store", [p("merchantId"), p("storeId")], true),
  o("GET", "/merchants/{merchantId}/terminalLogos", "get-merchants-merchantId-terminalLogos", "Get the terminal logo", [
    p("merchantId"),
    q("model", true),
  ]),
  o("PATCH", "/merchants/{merchantId}/terminalLogos", "patch-merchants-merchantId-terminalLogos", "Update the terminal logo", [
    p("merchantId"),
    q("model", true),
  ], true),
  o("GET", "/merchants/{merchantId}/terminalModels", "get-merchants-merchantId-terminalModels", "Get a list of terminal models", [p("merchantId")]),
  o("GET", "/merchants/{merchantId}/terminalOrders", "get-merchants-merchantId-terminalOrders", "Get a list of orders", [
    p("merchantId"),
    q("customerOrderReference"),
    q("status"),
    q("offset"),
    q("limit"),
  ]),
  o("POST", "/merchants/{merchantId}/terminalOrders", "post-merchants-merchantId-terminalOrders", "Create an order", [p("merchantId")], true),
  o("GET", "/merchants/{merchantId}/terminalOrders/{orderId}", "get-merchants-merchantId-terminalOrders-orderId", "Get an order", [
    p("merchantId"),
    p("orderId"),
  ]),
  o("PATCH", "/merchants/{merchantId}/terminalOrders/{orderId}", "patch-merchants-merchantId-terminalOrders-orderId", "Update an order", [
    p("merchantId"),
    p("orderId"),
  ], true),
  o("POST", "/merchants/{merchantId}/terminalOrders/{orderId}/cancel", "post-merchants-merchantId-terminalOrders-orderId-cancel", "Cancel an order", [
    p("merchantId"),
    p("orderId"),
  ]),
  o("GET", "/merchants/{merchantId}/terminalProducts", "get-merchants-merchantId-terminalProducts", "Get a list of terminal products", [
    p("merchantId"),
    q("country", true),
    q("terminalModelId"),
    q("offset"),
    q("limit"),
  ]),
  o("GET", "/merchants/{merchantId}/terminalSettings", "get-merchants-merchantId-terminalSettings", "Get terminal settings", [p("merchantId")]),
  o("PATCH", "/merchants/{merchantId}/terminalSettings", "patch-merchants-merchantId-terminalSettings", "Update terminal settings", [p("merchantId")], true),
  o("GET", "/merchants/{merchantId}/users", "get-merchants-merchantId-users", "Get a list of users", [
    p("merchantId"),
    q("pageNumber"),
    q("pageSize"),
    q("username"),
  ]),
  o("POST", "/merchants/{merchantId}/users", "post-merchants-merchantId-users", "Create a new user", [p("merchantId")], true),
  o("GET", "/merchants/{merchantId}/users/{userId}", "get-merchants-merchantId-users-userId", "Get user details", [p("merchantId"), p("userId")]),
  o("PATCH", "/merchants/{merchantId}/users/{userId}", "patch-merchants-merchantId-users-userId", "Update a user", [p("merchantId"), p("userId")], true),
  o("GET", "/merchants/{merchantId}/webhooks", "get-merchants-merchantId-webhooks", "List all webhooks", [
    p("merchantId"),
    q("pageNumber"),
    q("pageSize"),
  ]),
  o("POST", "/merchants/{merchantId}/webhooks", "post-merchants-merchantId-webhooks", "Set up a webhook", [p("merchantId")], true),
  o("DELETE", "/merchants/{merchantId}/webhooks/{webhookId}", "delete-merchants-merchantId-webhooks-webhookId", "Remove a webhook", [
    p("merchantId"),
    p("webhookId"),
  ]),
  o("GET", "/merchants/{merchantId}/webhooks/{webhookId}", "get-merchants-merchantId-webhooks-webhookId", "Get a webhook", [
    p("merchantId"),
    p("webhookId"),
  ]),
  o("PATCH", "/merchants/{merchantId}/webhooks/{webhookId}", "patch-merchants-merchantId-webhooks-webhookId", "Update a webhook", [
    p("merchantId"),
    p("webhookId"),
  ], true),
  o(
    "POST",
    "/merchants/{merchantId}/webhooks/{webhookId}/generateHmac",
    "post-merchants-merchantId-webhooks-webhookId-generateHmac",
    "Generate an HMAC key",
    [p("merchantId"), p("webhookId")]
  ),
  o(
    "POST",
    "/merchants/{merchantId}/webhooks/{webhookId}/test",
    "post-merchants-merchantId-webhooks-webhookId-test",
    "Test a webhook",
    [p("merchantId"), p("webhookId")],
    true
  ),
  o("GET", "/stores", "get-stores", "Get a list of stores", [q("pageNumber"), q("pageSize"), q("reference"), q("merchantId")]),
  o("POST", "/stores", "post-stores", "Create a store", [], true),
  o("GET", "/stores/{storeId}", "get-stores-storeId", "Get a store", [p("storeId")]),
  o("PATCH", "/stores/{storeId}", "patch-stores-storeId", "Update a store", [p("storeId")], true),
  o("GET", "/stores/{storeId}/terminalLogos", "get-stores-storeId-terminalLogos", "Get the terminal logo", [
    p("storeId"),
    q("model", true),
  ]),
  o("PATCH", "/stores/{storeId}/terminalLogos", "patch-stores-storeId-terminalLogos", "Update the terminal logo", [
    p("storeId"),
    q("model", true),
  ], true),
  o("GET", "/stores/{storeId}/terminalSettings", "get-stores-storeId-terminalSettings", "Get terminal settings", [p("storeId")]),
  o("PATCH", "/stores/{storeId}/terminalSettings", "patch-stores-storeId-terminalSettings", "Update terminal settings", [p("storeId")], true),
  o("GET", "/terminals", "get-terminals", "Get a list of terminals", [
    q("searchQuery"),
    q("otpQuery"),
    q("countries"),
    q("merchantIds"),
    q("storeIds"),
    q("brandModels"),
    q("pageNumber"),
    q("pageSize"),
  ]),
  o("POST", "/terminals/scheduleActions", "post-terminals-scheduleActions", "Create a terminal action", [], true),
  o("POST", "/terminals/{terminalId}/reassign", "post-terminals-terminalId-reassign", "Reassign a terminal", [p("terminalId")], true),
  o("GET", "/terminals/{terminalId}/terminalLogos", "get-terminals-terminalId-terminalLogos", "Get the terminal logo", [p("terminalId")]),
  o("PATCH", "/terminals/{terminalId}/terminalLogos", "patch-terminals-terminalId-terminalLogos", "Update the logo", [p("terminalId")], true),
  o("GET", "/terminals/{terminalId}/terminalSettings", "get-terminals-terminalId-terminalSettings", "Get terminal settings", [p("terminalId")]),
  o("PATCH", "/terminals/{terminalId}/terminalSettings", "patch-terminals-terminalId-terminalSettings", "Update terminal settings", [p("terminalId")], true),
];

/** Lookup of endpoint metadata by `${METHOD} ${path}`. */
const ENDPOINT_BY_KEY = new Map<string, EndpointSpec>(
  SDK_ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint])
);

/** Returns the endpoint metadata registered for a method and path. */
export function findEndpoint(method: string, path: string): EndpointSpec | undefined {
  return ENDPOINT_BY_KEY.get(`${method.toUpperCase()} ${path}`);
}

/** Input accepted by {@link ManagementServiceClient.call}. */
export interface CallOptions extends RequestOptions {
  /** Values for the path parameters of the operation. */
  pathParams?: Record<string, string>;
  /** Values for the query parameters of the operation. */
  query?: Record<string, string | number | boolean | undefined>;
  /** JSON request body. */
  body?: JsonObject;
}

/**
 * Caches a bearer token and collapses concurrent refreshes into a single
 * in-flight request, so parallel calls can never race a token refresh.
 */
export class TokenProvider {
  private token: string | null = null;
  private readonly refreshTask: () => Promise<string>;
  private readonly headerName: string;

  constructor(refresh: () => Promise<string>, headerName = "Authorization") {
    this.refreshTask = createSingleFlight(refresh);
    this.headerName = headerName;
  }

  /** Header name the token is sent under. */
  get header(): string {
    return this.headerName;
  }

  /** Returns the cached token, refreshing it at most once concurrently. */
  async getToken(): Promise<string> {
    if (this.token !== null) {
      return this.token;
    }
    const fresh = await this.refreshTask();
    this.token = fresh;
    return fresh;
  }

  /** Drops the cached token so the next call refreshes it. */
  invalidate(): void {
    this.token = null;
  }
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function retryDelayMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Client for the Adyen Management API v3.
 *
 * All transport concerns (URL building, timeouts, abort signals, retry with
 * backoff) live here, so operation metadata stays declarative. Every
 * attacker-controlled input (base URL, path, path parameters, query values,
 * headers, JSON body, error text) is validated or escaped before use.
 */
export class ManagementServiceClient {
  private readonly base: URL;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly secrets: readonly string[];

  constructor(config: ManagementServiceClientConfig = {}) {
    this.base = assertSafeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (config.apiKey !== undefined) {
      assertSafeHeaderName("X-API-Key");
      headers["X-API-Key"] = sanitizeHeaderValue("X-API-Key", config.apiKey);
    }
    for (const [name, value] of Object.entries(config.headers ?? {})) {
      assertSafeHeaderName(name);
      headers[name] = sanitizeHeaderValue(name, value);
    }
    this.defaultHeaders = headers;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.tokenProvider = config.tokenProvider;
    this.secrets = config.apiKey === undefined ? [] : [config.apiKey];
  }

  /** Origin this client is pinned to; requests can never leave it. */
  get origin(): string {
    return this.base.origin;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: Record<string, string | number | boolean | undefined>): string {
    if (!path.startsWith("/")) {
      throw new Error(`Endpoint path must start with "/": ${path}`);
    }
    if (!isSafePath(path)) {
      throw new Error("Refusing to build a URL from an unsafe endpoint path");
    }
    const prefix = this.base.pathname.replace(/\/+$/, "");
    const url = new URL(`${this.base.origin}${prefix}${path}`);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined) continue;
      if (!isSafeQueryValue(value)) {
        throw new Error(`Unsafe query parameter: ${key}`);
      }
      url.searchParams.set(key, String(value));
    }
    if (url.origin !== this.base.origin || !url.pathname.startsWith(prefix)) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /** Substitutes `{name}` path parameters and rejects missing or unsafe values. */
  static fillPath(path: string, params: Record<string, string>): string {
    const filled = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodePathParam(name, value);
    });
    if (!isSafePath(filled)) {
      throw new Error("Refusing to use a path that escapes the pinned origin");
    }
    return filled;
  }

  /** Performs one API request with retries and returns the parsed response body. */
  async call<T = unknown>(
    method: string,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const resolvedPath = ManagementServiceClient.fillPath(path, options.pathParams ?? {});
    const url = this.buildUrl(resolvedPath, options.query);
    if (options.body !== undefined) {
      assertBoundedJson(options.body);
    }
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (this.tokenProvider !== undefined) {
          const token = await this.tokenProvider.getToken();
          headers.set(this.tokenProvider.header, sanitizeHeaderValue(this.tokenProvider.header, token));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          assertSafeHeaderName(key);
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        const response = await this.fetchImpl(url, {
          method: method.toUpperCase(),
          headers,
          ...(payload === undefined ? {} : { body: payload }),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ManagementApiError(
          redactSecrets(`HTTP ${response.status} for ${method.toUpperCase()} ${resolvedPath}`, this.secrets),
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ManagementApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ManagementServiceClientConfig = {}): ManagementServiceClient {
  return new ManagementServiceClient(config);
}
