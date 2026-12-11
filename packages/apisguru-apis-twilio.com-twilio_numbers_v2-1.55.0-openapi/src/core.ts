/**
 * Transport primitives, the compact route table and the endpoint manifest of
 * the Twilio Numbers API v2 SDK.
 *
 * Everything here is pure Web Standards code: `fetch`, `URL`,
 * `URLSearchParams`, `Headers` and `AbortController`, with no runtime
 * dependency beyond the hostile-input guards in `./security`.
 */
import { assertSafeKey, assertSafePayload, encodePathValue, parseBaseUrl, redactUrl } from "./security";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for the SDK client. */
export interface NumbersClientOptions {
  /** API root, defaults to `https://numbers.twilio.com`. */
  baseUrl?: string;
  /** Twilio account SID used as the basic-auth username. */
  accountSid?: string;
  /** Twilio auth token used as the basic-auth password. */
  authToken?: string;
  /** Pre-computed `Authorization` header value; overrides `accountSid`/`authToken`. */
  authorization?: string;
  /** Async supplier of the `Authorization` header value, invoked per request. */
  getAuthorization?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: object;
  form?: object;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class NumbersApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "NumbersApiError";
    this.status = status;
    this.body = body;
  }
}

/** Status codes that are safe to retry. */
export const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
/** Default API root. */
export const DEFAULT_BASE_URL = "https://numbers.twilio.com";
const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const PARAM = /\{([^}]+)\}/g;

/** Shape of a table-generated client method. */
export type RouteMethod = (...args: unknown[]) => Promise<unknown>;

function entriesOf(value: object): [string, unknown][] {
  return Object.entries(value) as [string, unknown][];
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal) and any query or
 * path value that could pollute an object prototype.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: object
): string {
  const base = parseBaseUrl(baseUrl);
  if (pathParams !== undefined) {
    assertSafePayload(pathParams);
  }
  const resolved = pathTemplate.replace(PARAM, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query !== undefined) {
    assertSafePayload(query);
    for (const [key, value] of entriesOf(query)) {
      if (value === undefined || value === null) continue;
      url.searchParams.set(assertSafeKey(key), typeof value === "object" ? JSON.stringify(value) : String(value));
    }
  }
  return url.toString();
}

/**
 * Serialises a form body the way Twilio expects: repeated keys for arrays,
 * `key=value` pairs joined with `&`, and every component URL-encoded.
 */
export function encodeForm(form: object): string {
  assertSafePayload(form);
  const params = new URLSearchParams();
  for (const [key, value] of entriesOf(form)) {
    if (value === undefined || value === null) continue;
    const safeKey = assertSafeKey(key);
    if (Array.isArray(value)) {
      for (const item of value) {
        params.append(safeKey, String(item));
      }
    } else {
      params.append(safeKey, typeof value === "object" ? JSON.stringify(value) : String(value));
    }
  }
  return params.toString();
}

/** Parses a response body, keeping malformed JSON as raw text. */
export function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Whether a failure is worth another attempt. */
export function isRetryable(err: unknown): boolean {
  if (err instanceof NumbersApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

/** Waits `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Minimal dependency-free base64 encoder over UTF-8 bytes. */
export function base64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += BASE64_ALPHABET[b0 >> 2];
    out += BASE64_ALPHABET[((b0 & 0x03) << 4) | ((b1 ?? 0) >> 4)];
    out += b1 === undefined ? "=" : BASE64_ALPHABET[((b1 & 0x0f) << 2) | ((b2 ?? 0) >> 6)];
    out += b2 === undefined ? "=" : BASE64_ALPHABET[b2 & 0x3f];
  }
  return out;
}

/** Redacts a URL before it can reach an error message. */
export { redactUrl };

/**
 * The complete OpenAPI surface as compact rows of
 * `[method name, HTTP method, path template]`. Path parameter names are read
 * from the template, so a row is the single source of truth for the SDK
 * method, its endpoint manifest entry and its MCP tool.
 */
export const ROUTES: readonly (readonly [string, string, string])[] = [
  ["listAuthorizationDocuments", "GET", "/v2/HostedNumber/AuthorizationDocuments"],
  ["createAuthorizationDocument", "POST", "/v2/HostedNumber/AuthorizationDocuments"],
  ["deleteAuthorizationDocument", "DELETE", "/v2/HostedNumber/AuthorizationDocuments/{Sid}"],
  ["fetchAuthorizationDocument", "GET", "/v2/HostedNumber/AuthorizationDocuments/{Sid}"],
  [
    "listDependentHostedNumberOrders",
    "GET",
    "/v2/HostedNumber/AuthorizationDocuments/{SigningDocumentSid}/DependentHostedNumberOrders",
  ],
  ["listHostedNumberOrders", "GET", "/v2/HostedNumber/Orders"],
  ["createHostedNumberOrder", "POST", "/v2/HostedNumber/Orders"],
  ["fetchBulkHostedNumberOrder", "GET", "/v2/HostedNumber/Orders/Bulk/{BulkHostingSid}"],
  ["deleteHostedNumberOrder", "DELETE", "/v2/HostedNumber/Orders/{Sid}"],
  ["fetchHostedNumberOrder", "GET", "/v2/HostedNumber/Orders/{Sid}"],
  ["listBundles", "GET", "/v2/RegulatoryCompliance/Bundles"],
  ["createBundle", "POST", "/v2/RegulatoryCompliance/Bundles"],
  ["listBundleCopies", "GET", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Copies"],
  ["createBundleCopy", "POST", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Copies"],
  ["listEvaluations", "GET", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations"],
  ["createEvaluation", "POST", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations"],
  ["fetchEvaluation", "GET", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations/{Sid}"],
  ["listItemAssignments", "GET", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments"],
  ["createItemAssignment", "POST", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments"],
  ["deleteItemAssignment", "DELETE", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments/{Sid}"],
  ["fetchItemAssignment", "GET", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments/{Sid}"],
  ["createReplaceItems", "POST", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ReplaceItems"],
  ["deleteBundle", "DELETE", "/v2/RegulatoryCompliance/Bundles/{Sid}"],
  ["fetchBundle", "GET", "/v2/RegulatoryCompliance/Bundles/{Sid}"],
  ["updateBundle", "POST", "/v2/RegulatoryCompliance/Bundles/{Sid}"],
  ["listEndUserTypes", "GET", "/v2/RegulatoryCompliance/EndUserTypes"],
  ["fetchEndUserType", "GET", "/v2/RegulatoryCompliance/EndUserTypes/{Sid}"],
  ["listEndUsers", "GET", "/v2/RegulatoryCompliance/EndUsers"],
  ["createEndUser", "POST", "/v2/RegulatoryCompliance/EndUsers"],
  ["deleteEndUser", "DELETE", "/v2/RegulatoryCompliance/EndUsers/{Sid}"],
  ["fetchEndUser", "GET", "/v2/RegulatoryCompliance/EndUsers/{Sid}"],
  ["updateEndUser", "POST", "/v2/RegulatoryCompliance/EndUsers/{Sid}"],
  ["listRegulations", "GET", "/v2/RegulatoryCompliance/Regulations"],
  ["fetchRegulation", "GET", "/v2/RegulatoryCompliance/Regulations/{Sid}"],
  ["listSupportingDocumentTypes", "GET", "/v2/RegulatoryCompliance/SupportingDocumentTypes"],
  ["fetchSupportingDocumentType", "GET", "/v2/RegulatoryCompliance/SupportingDocumentTypes/{Sid}"],
  ["listSupportingDocuments", "GET", "/v2/RegulatoryCompliance/SupportingDocuments"],
  ["createSupportingDocument", "POST", "/v2/RegulatoryCompliance/SupportingDocuments"],
  ["deleteSupportingDocument", "DELETE", "/v2/RegulatoryCompliance/SupportingDocuments/{Sid}"],
  ["fetchSupportingDocument", "GET", "/v2/RegulatoryCompliance/SupportingDocuments/{Sid}"],
  ["updateSupportingDocument", "POST", "/v2/RegulatoryCompliance/SupportingDocuments/{Sid}"],
];

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTES.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

/** Extracts the ordered `{Param}` names of a path template. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(PARAM)].map((match) => match[1] ?? "");
}
