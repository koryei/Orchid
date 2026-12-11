/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub Device Provisioning
 * Service REST API (2017-08-21-preview).
 *
 * Web Standards only: fetch, URL, Headers, AbortController.
 */

import {
  MAX_PATH_TEXT,
  TokenSource,
  assertSafeHeaders,
  assertSafeObject,
  assertSafeQueryValue,
  isForbiddenKey,
  redactObject,
  redactSecrets,
} from "./security.js";

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export type AllocationPolicy = "Hashed" | "GeoLatency" | "Static";
export type IotDpsSku = "S1";
export type CertificatePurpose = "clientAuthentication" | "serverAuthentication";
export type AccessRights =
  | "ServiceConfig"
  | "EnrollmentRead"
  | "EnrollmentWrite"
  | "DeviceConnect"
  | "RegistrationStatusRead"
  | "RegistrationStatusWrite";
export type ProvisioningServiceState =
  | "Activating"
  | "Active"
  | "Deleting"
  | "Deleted"
  | "ActivationFailed"
  | "DeletionFailed"
  | "Transitioning"
  | "Suspending"
  | "Suspended"
  | "Resuming"
  | "FailingOver"
  | "FailoverFailed";

export interface Operation {
  name?: string;
  display?: { operation?: string; provider?: string; resource?: string };
}
export interface OperationListResult {
  nextLink?: string;
  value?: Operation[];
}
export interface NameAvailabilityInfo {
  message?: string;
  nameAvailable?: boolean;
  reason?: "Invalid" | "AlreadyExists";
}
export interface IotDpsPropertiesDescription {
  allocationPolicy?: AllocationPolicy;
  deviceProvisioningHostName?: string;
  idScope?: string;
  provisioningState?: string;
  serviceOperationsHostName?: string;
  state?: ProvisioningServiceState;
}
export interface IotDpsSkuInfo {
  capacity?: number;
  name?: IotDpsSku;
  tier?: string;
}
export interface ProvisioningServiceDescription extends Resource {
  etag?: string;
  properties?: IotDpsPropertiesDescription;
  sku?: IotDpsSkuInfo;
}
export interface ProvisioningServiceDescriptionListResult {
  nextLink?: string;
  value?: ProvisioningServiceDescription[];
}
export interface CertificateProperties {
  created?: string;
  expiry?: string;
  isVerified?: boolean;
  subject?: string;
  thumbprint?: string;
  updated?: string;
}
export interface CertificateResponse extends Resource {
  etag?: string;
  properties?: CertificateProperties;
}
export interface CertificateListDescription {
  value?: CertificateResponse[];
}
export interface SharedAccessSignatureAuthorizationRule {
  keyName?: string;
  primaryKey?: string;
  rights?: AccessRights;
  secondaryKey?: string;
}
export interface SharedAccessSignatureAuthorizationRuleListResult {
  nextLink?: string;
  value?: SharedAccessSignatureAuthorizationRule[];
}
export interface AsyncOperationResult {
  status?: string;
  error?: { code?: string; message?: string };
}
export interface IotDpsSkuDefinitionListResult {
  nextLink?: string;
  value?: { name?: IotDpsSku }[];
}
export interface VerificationCodeResponse {
  created?: string;
  etag?: string;
  expiry?: string;
  isVerified?: boolean;
  name?: string;
  subject?: string;
  thumbprint?: string;
  updated?: string;
  verificationCode?: string;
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
  apiVersion?: string;
  /** Token source (for example an OAuth access token) resolved once per request. */
  getToken?: () => Promise<string>;
}
export interface Scope {
  subscriptionId: string;
}
export interface GroupScope extends Scope {
  resourceGroupName: string;
}
export interface ServiceScope extends GroupScope {
  provisioningServiceName: string;
}
export interface CertificateScope extends ServiceScope {
  certificateName: string;
}
export interface CertificateQueryOptions {
  certificateCommonName?: string;
  certificateRawBytes?: string;
  certificateIsVerified?: boolean;
  certificatePurpose?: CertificatePurpose;
  certificateCreated?: string;
  certificateLastUpdated?: string;
  certificateHasPrivateKey?: boolean;
  certificateNonce?: string;
}
export type CertificateParams = CertificateScope & CertificateQueryOptions;

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = redactObject(body);
  }
}

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2017-08-21-preview";
const SUB = "/subscriptions/{subscriptionId}";
const GROUP = `${SUB}/resourceGroups/{resourceGroupName}`;
const DEVICES = "/providers/Microsoft.Devices";
const SERVICES = `${DEVICES}/provisioningServices`;
const SERVICE = `${GROUP}${SERVICES}/{provisioningServiceName}`;
const CERTIFICATE = `${SERVICE}/certificates/{certificateName}`;
const OPERATIONS = `${DEVICES}/operations`;
const CHECK_NAME = `${SUB}${DEVICES}/checkProvisioningServiceNameAvailability`;

type Route = readonly [method: string, path: string, operationId: string];

const ROUTES: readonly Route[] = [
  ["GET", OPERATIONS, "Operations_List"],
  ["POST", CHECK_NAME, "IotDpsResource_CheckNameAvailability"],
  ["GET", `${SUB}${SERVICES}`, "IotDpsResource_ListBySubscription"],
  ["GET", `${GROUP}${SERVICES}`, "IotDpsResource_ListByResourceGroup"],
  ["DELETE", SERVICE, "IotDpsResource_Delete"],
  ["GET", SERVICE, "IotDpsResource_Get"],
  ["PUT", SERVICE, "IotDpsResource_CreateOrUpdate"],
  ["GET", `${SERVICE}/certificates`, "DpsCertificates_List"],
  ["DELETE", CERTIFICATE, "DpsCertificate_Delete"],
  ["GET", CERTIFICATE, "DpsCertificate_Get"],
  ["PUT", CERTIFICATE, "DpsCertificate_CreateOrUpdate"],
  ["POST", `${CERTIFICATE}/generateVerificationCode`, "DpsCertificate_GenerateVerificationCode"],
  ["POST", `${CERTIFICATE}/verify`, "DpsCertificate_VerifyCertificate"],
  ["POST", `${SERVICE}/keys/{keyName}/listkeys`, "IotDpsResource_GetKeysForKeyName"],
  ["POST", `${SERVICE}/listkeys`, "IotDpsResource_ListKeys"],
  ["GET", `${SERVICE}/operationresults/{operationId}`, "IotDpsResource_GetOperationResult"],
  ["GET", `${SERVICE}/skus`, "IotDpsResource_listValidSkus"],
];

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Option alias -> wire query name of the REST API. */
const QUERY: Record<string, string> = {
  certificateCommonName: "certificate.name",
  certificateRawBytes: "certificate.rawBytes",
  certificateIsVerified: "certificate.isVerified",
  certificatePurpose: "certificate.purpose",
  certificateCreated: "certificate.created",
  certificateLastUpdated: "certificate.lastUpdated",
  certificateHasPrivateKey: "certificate.hasPrivateKey",
  certificateNonce: "certificate.nonce",
  asyncinfo: "asyncinfo",
};

const UNSAFE_RAW = /(?:\.\.|\\|%2e|%2f|%5c|[\r\n\u0000:?#@])/i;
const UNSAFE_DECODED = /(?:\.\.|[\\/]|%2e|%2f|%5c|[\r\n\u0000])/i;

/**
 * Encodes one path value. Traversal markers, encoded slashes/dots, header
 * separators and URL-authority characters are refused outright, and every
 * segment is percent-encoded after decoding once more to catch double encoding.
 */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (!raw || raw.length > MAX_PATH_TEXT || UNSAFE_RAW.test(raw) || raw.startsWith("//")) {
    throw new Error("Unsafe path parameter rejected");
  }
  const segments = raw.split("/");
  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index] ?? "";
    if (!segment) {
      if (index === 0) continue;
      throw new Error("Unsafe path parameter rejected");
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      throw new Error("Unsafe path parameter rejected");
    }
    if (UNSAFE_DECODED.test(decoded) || isForbiddenKey(decoded)) {
      throw new Error("Unsafe path parameter rejected");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    if (value === "") {
      throw new Error(`${key} is required`);
    }
    return sanitizePathParam(value);
  });
  return resolved.replace(/\/{2,}/g, "/");
}

function requireValue(name: string, value: unknown): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

/** Only absolute http(s) origins without embedded credentials are accepted. */
function resolveBase(raw: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (!parsed.hostname || parsed.username || parsed.password) {
    throw new Error("Base URL must not contain credentials");
  }
  return parsed;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface SendOptions {
  body?: unknown;
  ifMatch?: "required" | "optional";
}

export class IotDpsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly retries: number;
  private readonly delayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;
  private readonly tokens: TokenSource | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.retries = Math.max(0, Math.min(options.maxRetries ?? 2, 10));
    this.delayMs = Math.max(0, options.baseDelayMs ?? 20);
    this.timeoutMs = Math.max(1, options.timeoutMs ?? 15_000);
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.tokens = options.getToken ? new TokenSource(options.getToken) : undefined;
  }

  private async request<T>(
    method: string,
    template: string,
    input: object,
    options: SendOptions = {}
  ): Promise<T> {
    assertSafeObject(input, "request parameters");
    const params = input as Record<string, unknown>;
    const base = resolveBase(this.baseUrl);
    const path = buildPath(template, params as Record<string, string>);
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin || url.hostname !== base.hostname || url.username || url.password) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, wire] of Object.entries(QUERY)) {
      const value = params[key];
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        const text = String(value);
        if (text !== "") {
          assertSafeQueryValue(wire, text);
          url.searchParams.set(wire, text);
        }
      }
    }
    const extra: Record<string, string> = {};
    if (options.ifMatch === "required") {
      extra["If-Match"] = requireValue("ifMatch", params.ifMatch);
    } else if (options.ifMatch === "optional" && params.ifMatch !== undefined) {
      extra["If-Match"] = requireValue("ifMatch", params.ifMatch);
    }
    if ("body" in options && (options.body === undefined || options.body === null)) {
      throw new Error("body is required");
    }
    if (options.body !== undefined) {
      assertSafeObject(options.body, "request body");
    }
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const target = url.toString();

    for (let attempt = 0; ; attempt++) {
      if (attempt > 0) {
        await delay(this.delayMs * attempt);
      }
      const headers = new Headers();
      const merged: Record<string, string> = { ...this.headers, ...extra };
      if (this.tokens) {
        merged.Authorization = `Bearer ${await this.tokens.get()}`;
      }
      assertSafeHeaders(merged);
      for (const [key, value] of Object.entries(merged)) {
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(target, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(
                `Malformed JSON response (${response.status})`,
                response.status,
                text.slice(0, 2048)
              );
            }
            parsed = text.slice(0, 2048);
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const error = new ApiError(`HTTP ${response.status}`, response.status, parsed);
        if ((response.status === 429 || response.status >= 502) && attempt < this.retries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          if (retryAfter > 0) {
            await delay(Math.min(retryAfter * 1000, 2000));
          }
          continue;
        }
        throw error;
      } catch (error) {
        if (attempt === this.retries || (error instanceof ApiError && error.status < 500 && error.status !== 429)) {
          throw error;
        }
      } finally {
        clearTimeout(timer);
      }
    }
  }

  listOperations(): Promise<OperationListResult | undefined> {
    return this.request("GET", OPERATIONS, {});
  }

  checkNameAvailability(params: Scope & { body: unknown }): Promise<NameAvailabilityInfo | undefined> {
    return this.request("POST", CHECK_NAME, params, { body: params.body });
  }

  listBySubscription(params: Scope): Promise<ProvisioningServiceDescriptionListResult | undefined> {
    return this.request("GET", `${SUB}${SERVICES}`, params);
  }

  listByResourceGroup(params: GroupScope): Promise<ProvisioningServiceDescriptionListResult | undefined> {
    return this.request("GET", `${GROUP}${SERVICES}`, params);
  }

  async deleteProvisioningService(params: ServiceScope): Promise<void> {
    await this.request("DELETE", SERVICE, params);
  }

  getProvisioningService(params: ServiceScope): Promise<ProvisioningServiceDescription | undefined> {
    return this.request("GET", SERVICE, params);
  }

  createOrUpdateProvisioningService(
    params: ServiceScope & { body: unknown }
  ): Promise<ProvisioningServiceDescription | undefined> {
    return this.request("PUT", SERVICE, params, { body: params.body });
  }

  listCertificates(params: ServiceScope): Promise<CertificateListDescription | undefined> {
    return this.request("GET", `${SERVICE}/certificates`, params);
  }

  async deleteCertificate(params: CertificateParams & { ifMatch: string }): Promise<void> {
    await this.request("DELETE", CERTIFICATE, params, { ifMatch: "required" });
  }

  getCertificate(params: CertificateParams & { ifMatch?: string }): Promise<CertificateResponse | undefined> {
    return this.request("GET", CERTIFICATE, params, { ifMatch: "optional" });
  }

  createOrUpdateCertificate(
    params: CertificateParams & { ifMatch?: string; body: unknown }
  ): Promise<CertificateResponse | undefined> {
    return this.request("PUT", CERTIFICATE, params, { body: params.body, ifMatch: "optional" });
  }

  generateVerificationCode(
    params: CertificateParams & { ifMatch: string }
  ): Promise<VerificationCodeResponse | undefined> {
    return this.request("POST", `${CERTIFICATE}/generateVerificationCode`, params, { ifMatch: "required" });
  }

  verifyCertificate(
    params: CertificateParams & { ifMatch: string; body: unknown }
  ): Promise<CertificateResponse | undefined> {
    return this.request("POST", `${CERTIFICATE}/verify`, params, { body: params.body, ifMatch: "required" });
  }

  getKeysForKeyName(
    params: ServiceScope & { keyName: string }
  ): Promise<SharedAccessSignatureAuthorizationRule | undefined> {
    return this.request("POST", `${SERVICE}/keys/{keyName}/listkeys`, params);
  }

  listKeys(params: ServiceScope): Promise<SharedAccessSignatureAuthorizationRuleListResult | undefined> {
    return this.request("POST", `${SERVICE}/listkeys`, params);
  }

  getOperationResult(
    params: ServiceScope & { operationId: string; asyncinfo: string }
  ): Promise<AsyncOperationResult | undefined> {
    return this.request("GET", `${SERVICE}/operationresults/{operationId}`, params);
  }

  listValidSkus(params: ServiceScope): Promise<IotDpsSkuDefinitionListResult | undefined> {
    return this.request("GET", `${SERVICE}/skus`, params);
  }
}

export function createClient(options: ClientOptions = {}): IotDpsClient {
  return new IotDpsClient(options);
}
