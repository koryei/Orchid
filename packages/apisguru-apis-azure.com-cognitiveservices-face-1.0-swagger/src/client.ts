/**
 * Zero-dependency TypeScript SDK for the Azure Cognitive Services Face API (v1.0).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 *
 * Hardened against hostile input: SSRF origin overrides, path traversal,
 * prototype pollution, CRLF header injection, oversized/deeply nested payloads,
 * secret leakage in errors and concurrent OAuth refresh races.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type RecognitionModelName = "recognition_01" | "recognition_02";
export type DetectionModelName = "detection_01" | "detection_02";
export type SnapshotObjectType = "FaceList" | "LargeFaceList" | "LargePersonGroup" | "PersonGroup";

export interface FaceRectangle {
  width: number;
  height: number;
  left: number;
  top: number;
}

export interface Coordinate {
  x: number;
  y: number;
}

export interface FaceLandmarks {
  [landmark: string]: Coordinate;
}

export interface FaceAttributes {
  age?: number;
  gender?: string;
  glasses?: string;
  smile?: number;
  emotion?: Record<string, number>;
  hair?: Record<string, unknown>;
  headPose?: Record<string, number>;
  makeup?: Record<string, boolean>;
  occlusion?: Record<string, boolean>;
  accessories?: ReadonlyArray<Record<string, unknown>>;
  blur?: Record<string, unknown>;
  exposure?: Record<string, unknown>;
  noise?: Record<string, unknown>;
  facialHair?: Record<string, number>;
}

export interface DetectedFace {
  faceId?: string;
  faceRectangle: FaceRectangle;
  faceLandmarks?: FaceLandmarks;
  faceAttributes?: FaceAttributes;
  recognitionModel?: RecognitionModelName;
}

export type DetectedFaces = ReadonlyArray<DetectedFace>;

export interface PersistedFace {
  persistedFaceId: string;
  userData?: string;
}

export type PersistedFaces = ReadonlyArray<PersistedFace>;

export interface TrainingStatus {
  status: string;
  createdDateTime: string;
  lastActionDateTime?: string;
  lastSuccessfulTrainingDateTime?: string;
  message?: string;
}

export interface OperationStatus {
  status: string;
  createdTime: string;
  lastActionTime?: string;
  resourceLocation?: string;
  message?: string;
}

export interface ApiErrorBody {
  error?: { code?: string; message?: string };
}

export interface NameAndUserData {
  name?: string;
  userData?: string;
}

export interface MetaData extends NameAndUserData {
  recognitionModel?: RecognitionModelName;
}

export interface FaceList extends MetaData {
  faceListId: string;
  persistedFaces?: PersistedFaces;
}

export interface LargeFaceList extends MetaData {
  largeFaceListId: string;
}

export interface Person extends NameAndUserData {
  personId: string;
  persistedFaceIds?: ReadonlyArray<string>;
}

export interface PersonGroup extends MetaData {
  personGroupId: string;
}

export interface LargePersonGroup extends MetaData {
  largePersonGroupId: string;
}

export interface Snapshot {
  id: string;
  account: string;
  type: SnapshotObjectType;
  applyScope: ReadonlyArray<string>;
  createdTime: string;
  lastUpdateTime: string;
  userData?: string;
}

export interface SimilarFace {
  confidence: number;
  faceId?: string;
  persistedFaceId?: string;
}

export interface GroupResult {
  groups: ReadonlyArray<ReadonlyArray<string>>;
  messyGroup?: ReadonlyArray<string>;
}

export interface IdentifyCandidate {
  personId: string;
  confidence: number;
}

export interface IdentifyResult {
  faceId: string;
  candidates: ReadonlyArray<IdentifyCandidate>;
}

export interface VerifyResult {
  isIdentical: boolean;
  confidence: number;
}

export interface ImageUrl {
  url: string;
}

export interface UpdateFaceRequest {
  userData?: string;
}

export type QueryValue = string | number | boolean | undefined | ReadonlyArray<string | number>;
export type QueryInit = Record<string, QueryValue>;

export interface RequestInitOptions {
  query?: QueryInit;
  body?: unknown;
  contentType?: string;
  signal?: AbortSignal;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  maxRetryDelayMs?: number;
}

export interface TokenProvider {
  /** Fetches a bearer token. Concurrent callers share one in-flight refresh. */
  getToken(): Promise<string>;
  /** Optional: drops the cached token so the next call refreshes it. */
  invalidate?(): void;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  subscriptionKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  tokenProvider?: TokenProvider;
  maxResponseBytes?: number;
  maxRequestBytes?: number;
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

/** Raised when a request exceeds its configured timeout. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number, message?: string) {
    super(message ?? `Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/**
 * Compact route table: `METHOD path operationId` entries joined by `;`.
 * Expanded into SDK_ENDPOINTS at module load.
 */
const ROUTES =
  "POST /detect Face_DetectWithUrl;GET /facelists FaceList_List;DELETE /facelists/{faceListId} FaceList_Delete;" +
  "GET /facelists/{faceListId} FaceList_Get;PATCH /facelists/{faceListId} FaceList_Update;" +
  "PUT /facelists/{faceListId} FaceList_Create;POST /facelists/{faceListId}/persistedfaces FaceList_AddFaceFromUrl;" +
  "DELETE /facelists/{faceListId}/persistedfaces/{persistedFaceId} FaceList_DeleteFace;" +
  "POST /findsimilars Face_FindSimilar;POST /group Face_Group;POST /identify Face_Identify;" +
  "GET /largefacelists LargeFaceList_List;DELETE /largefacelists/{largeFaceListId} LargeFaceList_Delete;" +
  "GET /largefacelists/{largeFaceListId} LargeFaceList_Get;PATCH /largefacelists/{largeFaceListId} LargeFaceList_Update;" +
  "PUT /largefacelists/{largeFaceListId} LargeFaceList_Create;" +
  "GET /largefacelists/{largeFaceListId}/persistedfaces LargeFaceList_ListFaces;" +
  "POST /largefacelists/{largeFaceListId}/persistedfaces LargeFaceList_AddFaceFromUrl;" +
  "DELETE /largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId} LargeFaceList_DeleteFace;" +
  "GET /largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId} LargeFaceList_GetFace;" +
  "PATCH /largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId} LargeFaceList_UpdateFace;" +
  "POST /largefacelists/{largeFaceListId}/train LargeFaceList_Train;" +
  "GET /largefacelists/{largeFaceListId}/training LargeFaceList_GetTrainingStatus;" +
  "GET /largepersongroups LargePersonGroup_List;DELETE /largepersongroups/{largePersonGroupId} LargePersonGroup_Delete;" +
  "GET /largepersongroups/{largePersonGroupId} LargePersonGroup_Get;" +
  "PATCH /largepersongroups/{largePersonGroupId} LargePersonGroup_Update;" +
  "PUT /largepersongroups/{largePersonGroupId} LargePersonGroup_Create;" +
  "GET /largepersongroups/{largePersonGroupId}/persons LargePersonGroupPerson_List;" +
  "POST /largepersongroups/{largePersonGroupId}/persons LargePersonGroupPerson_Create;" +
  "DELETE /largepersongroups/{largePersonGroupId}/persons/{personId} LargePersonGroupPerson_Delete;" +
  "GET /largepersongroups/{largePersonGroupId}/persons/{personId} LargePersonGroupPerson_Get;" +
  "PATCH /largepersongroups/{largePersonGroupId}/persons/{personId} LargePersonGroupPerson_Update;" +
  "POST /largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces LargePersonGroupPerson_AddFaceFromUrl;" +
  "DELETE /largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId} LargePersonGroupPerson_DeleteFace;" +
  "GET /largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId} LargePersonGroupPerson_GetFace;" +
  "PATCH /largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId} LargePersonGroupPerson_UpdateFace;" +
  "POST /largepersongroups/{largePersonGroupId}/train LargePersonGroup_Train;" +
  "GET /largepersongroups/{largePersonGroupId}/training LargePersonGroup_GetTrainingStatus;" +
  "GET /operations/{operationId} Snapshot_GetOperationStatus;GET /persongroups PersonGroup_List;" +
  "DELETE /persongroups/{personGroupId} PersonGroup_Delete;GET /persongroups/{personGroupId} PersonGroup_Get;" +
  "PATCH /persongroups/{personGroupId} PersonGroup_Update;PUT /persongroups/{personGroupId} PersonGroup_Create;" +
  "GET /persongroups/{personGroupId}/persons PersonGroupPerson_List;" +
  "POST /persongroups/{personGroupId}/persons PersonGroupPerson_Create;" +
  "DELETE /persongroups/{personGroupId}/persons/{personId} PersonGroupPerson_Delete;" +
  "GET /persongroups/{personGroupId}/persons/{personId} PersonGroupPerson_Get;" +
  "PATCH /persongroups/{personGroupId}/persons/{personId} PersonGroupPerson_Update;" +
  "POST /persongroups/{personGroupId}/persons/{personId}/persistedfaces PersonGroupPerson_AddFaceFromUrl;" +
  "DELETE /persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId} PersonGroupPerson_DeleteFace;" +
  "GET /persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId} PersonGroupPerson_GetFace;" +
  "PATCH /persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId} PersonGroupPerson_UpdateFace;" +
  "POST /persongroups/{personGroupId}/train PersonGroup_Train;" +
  "GET /persongroups/{personGroupId}/training PersonGroup_GetTrainingStatus;" +
  "GET /snapshots Snapshot_List;POST /snapshots Snapshot_Take;DELETE /snapshots/{snapshotId} Snapshot_Delete;" +
  "GET /snapshots/{snapshotId} Snapshot_Get;PATCH /snapshots/{snapshotId} Snapshot_Update;" +
  "POST /snapshots/{snapshotId}/apply Snapshot_Apply;POST /verify Face_VerifyFaceToFace";

export const SDK_ENDPOINTS: ReadonlyArray<SdkEndpoint> = ROUTES.split(";").map((entry) => {
  const [method, path, operationId] = entry.split(" ") as [string, string, string];
  return { method, path, operationId };
});

const DEFAULT_BASE_URL = "https://azure.local/face/v1.0";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

/** Deepest JSON container nesting accepted from callers. */
export const MAX_DEPTH = 64;
/** Largest serialized request body accepted, in bytes. */
export const MAX_REQUEST_BYTES = 2 * 1024 * 1024;
/** Largest response body accepted, in bytes. */
export const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SENSITIVE_KEY = /(authorization|api[-_]?key|subscription[-_]?key|token|secret|password|cookie|credential)/i;
const SECRET_PATTERNS: ReadonlyArray<RegExp> = [
  /(authorization\s*[:=]\s*)(?:bearer\s+)?[\w.\-+/=]{4,}/gi,
  /([?&](?:key|token|sig|signature|code|secret|access_token)=)[^&#\s]+/gi,
  /(bearer\s+)[\w.\-+/=]{4,}/gi,
];
const REDACTED = "[REDACTED]";

function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Unsafe object key rejected: ${key}`);
  }
}

function safeAssign(target: Record<string, unknown>, key: string, value: unknown): void {
  assertSafeKey(key);
  Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
}

/**
 * Normalizes arbitrary input into a prototype-free structure, rejecting
 * `__proto__` / `constructor` / `prototype` keys and bounding depth.
 */
export function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error(`Payload exceeds maximum nesting depth of ${MAX_DEPTH}`);
  }
  if (value === null) return null;
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const item of value) out.push(sanitizeValue(item, depth + 1));
    return out;
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      safeAssign(out, key, sanitizeValue(item, depth + 1));
    }
    return out;
  }
  if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") {
    throw new Error(`Unsupported payload value of type ${typeof value}`);
  }
  return value;
}

/** JSON serialization with pollution, depth and size guards. */
export function safeStringify(value: unknown, maxBytes = MAX_REQUEST_BYTES): string {
  const serialized = JSON.stringify(sanitizeValue(value));
  if (serialized === undefined) {
    throw new Error("Payload is not serializable");
  }
  if (new TextEncoder().encode(serialized).length > maxBytes) {
    throw new Error(`Payload exceeds maximum size of ${maxBytes} bytes`);
  }
  return serialized;
}

/** Replaces credential-looking substrings so secrets never reach logs or errors. */
export function redactSecrets(text: string, secrets: ReadonlyArray<string> = []): string {
  let out = text;
  for (const secret of secrets) {
    if (!secret || secret.length < 3) continue;
    out = out.split(secret).join(REDACTED);
  }
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (_match: string, prefix: string) => `${prefix}${REDACTED}`);
  }
  return out;
}

/** Redacts sensitive object fields recursively (used before attaching bodies to errors). */
export function redactObject(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) return REDACTED;
  if (Array.isArray(value)) return value.map((item) => redactObject(item, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      safeAssign(out, key, SENSITIVE_KEY.test(key) ? REDACTED : redactObject(item, depth + 1));
    }
    return out;
  }
  if (typeof value === "string") return redactSecrets(value);
  return value;
}

/**
 * Validates a hostname: blocks IP literals (including decimal/octal/hex IPv4
 * and IPv6 forms), embedded credentials, and traversal/control characters.
 */
export function assertSafeHost(hostname: string): void {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (!host) {
    throw new Error("Host must not be empty");
  }
  if (host.includes("@") || /[\s/\\?#%]/.test(host) || /[\u0000-\u001f\u007f]/.test(host)) {
    throw new Error(`Rejected unsafe host: ${hostname}`);
  }
  if (host.startsWith("[") || host.includes(":")) {
    throw new Error("IP literal hosts are not allowed");
  }
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) || /^\d+$/.test(host) || /^0x[0-9a-f]+$/.test(host)) {
    throw new Error("IP literal hosts are not allowed");
  }
}

function encodeSegment(value: string): string {
  if (typeof value !== "string" || !value.length) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\u0000-\u001f\u007f]/.test(value) || /[\\/]/.test(value)) {
    throw new Error("Path parameter contains a forbidden character");
  }
  const decoded = ((): string => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  })();
  for (const candidate of [value, decoded]) {
    const normalized = candidate.replace(/\\/g, "/").toLowerCase();
    if (
      normalized.includes("..") ||
      normalized.includes("/") ||
      normalized.includes("%2e") ||
      normalized.includes("%2f") ||
      normalized.includes("%5c")
    ) {
      throw new Error("Path traversal attempt rejected");
    }
  }
  return encodeURIComponent(value);
}

function assertQueryValue(key: string, value: string): void {
  assertSafeKey(key);
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  if (value.length > 8192) {
    throw new Error(`Query parameter too long: ${key}`);
  }
}

export function buildUrl(baseUrl: string, path: string, query: QueryInit = {}): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username || base.password) {
    throw new Error("Credentials in base URL are not allowed");
  }
  assertSafeHost(base.hostname);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  if (rel.includes("..") || /%2e|%2f|%5c/i.test(rel) || /[\u0000-\u001f\u007f]/.test(rel)) {
    throw new Error("Path traversal attempt rejected");
  }
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin || url.hostname !== base.hostname) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (!url.pathname.startsWith(`${basePath}/`)) {
    throw new Error("URL path escapes the configured base path (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (!value.length) continue;
      const joined = value.map((item) => String(item)).join(",");
      assertQueryValue(key, joined);
      url.searchParams.set(key, joined);
      continue;
    }
    const text = String(value);
    assertQueryValue(key, text);
    url.searchParams.set(key, text);
  }
  return url.toString();
}

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

export function sanitizeHeaderValue(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parses `Retry-After` as delta-seconds (fractional allowed) or an HTTP-date,
 * clamping the result to `[0, maxMs]`. Returns 0 when absent or unparseable.
 */
export function parseRetryAfter(header: string | null, maxMs: number): number {
  if (!header) return 0;
  const trimmed = header.trim();
  if (!trimmed) return 0;
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return Math.min(Math.max(seconds, 0) * 1000, maxMs);
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return 0;
  return Math.min(Math.max(date - Date.now(), 0), maxMs);
}

export class FaceClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly maxResponseBytes: number;
  private readonly maxRequestBytes: number;
  private readonly secrets: string[] = [];
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = {};
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      safeAssign(this.headers, key, value);
    }
    if (options.subscriptionKey) {
      this.secrets.push(options.subscriptionKey);
      safeAssign(this.headers, "Ocp-Apim-Subscription-Key", options.subscriptionKey);
    }
    this.tokenProvider = options.tokenProvider;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? 2000;
    this.maxResponseBytes = options.maxResponseBytes ?? MAX_RESPONSE_BYTES;
    this.maxRequestBytes = options.maxRequestBytes ?? MAX_REQUEST_BYTES;
  }

  /** Single-flight token acquisition: concurrent callers share one refresh. */
  private async resolveToken(): Promise<string | undefined> {
    const provider = this.tokenProvider;
    if (!provider) return undefined;
    if (!this.refreshInFlight) {
      const pending = provider.getToken().finally(() => {
        if (this.refreshInFlight === pending) this.refreshInFlight = null;
      });
      this.refreshInFlight = pending;
    }
    const token = await this.refreshInFlight;
    if (typeof token !== "string" || /[\r\n\u0000]/.test(token)) {
      throw new Error("Token provider returned an invalid token");
    }
    if (token.length >= 3 && !this.secrets.includes(token)) {
      this.secrets.push(token);
    }
    return token;
  }

  /** Drops the cached token after a 401 so exactly one refresh happens next. */
  private invalidateToken(): void {
    this.tokenProvider?.invalidate?.();
  }

  private wrapError(error: unknown): Error {
    const message = error instanceof Error ? error.message : String(error);
    const safe = redactSecrets(message, this.secrets);
    if (error instanceof ApiError) {
      return new ApiError(safe, error.status, redactObject(error.body));
    }
    if (error instanceof TimeoutError) {
      return new TimeoutError(error.timeoutMs, safe);
    }
    const wrapped = new Error(safe);
    wrapped.name = error instanceof Error ? error.name : "Error";
    return wrapped;
  }

  async request<T>(method: string, path: string, options: RequestInitOptions = {}): Promise<T> {
    try {
      return await this.execute<T>(method, path, options);
    } catch (error) {
      throw this.wrapError(error);
    }
  }

  private async execute<T>(method: string, path: string, options: RequestInitOptions): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query ?? {});
    let lastError: unknown = new Error("Request failed");
    const payload = options.body === undefined ? undefined : safeStringify(options.body, this.maxRequestBytes);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      if (options.signal?.aborted) {
        throw new Error("Request aborted before dispatch");
      }
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(key, value));
      }
      headers.set("Accept", "application/json");
      const token = await this.resolveToken();
      if (token) {
        headers.set("Authorization", sanitizeHeaderValue("Authorization", `Bearer ${token}`));
      }
      if (payload !== undefined) {
        headers.set("Content-Type", options.contentType ?? "application/json");
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const abortRelay = (): void => controller.abort();
      options.signal?.addEventListener("abort", abortRelay, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await this.readBody(response);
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
        if (response.status === 401 && attempt < this.maxRetries) {
          this.invalidateToken();
          await delay(0);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"), this.maxRetryDelayMs);
          const wait = retryAfter > 0 ? retryAfter : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (timedOut) {
          if (attempt < this.maxRetries) {
            await delay(this.baseDelayMs * (attempt + 1));
            continue;
          }
          throw new TimeoutError(this.timeoutMs);
        }
        if (options.signal?.aborted) {
          throw new Error("Request aborted by caller");
        }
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
        options.signal?.removeEventListener("abort", abortRelay);
      }
    }
    throw lastError;
  }

  /** Reads a response body with a hard byte cap so a hostile server cannot exhaust memory. */
  private async readBody(response: Response): Promise<string> {
    const reader = response.body?.getReader();
    if (!reader) {
      const text = await response.text();
      if (new TextEncoder().encode(text).length > this.maxResponseBytes) {
        throw new ApiError("Response body exceeds the maximum allowed size", response.status, undefined);
      }
      return text;
    }
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > this.maxResponseBytes) {
        await reader.cancel();
        throw new ApiError("Response body exceeds the maximum allowed size", response.status, undefined);
      }
      chunks.push(value);
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder().decode(merged);
  }

  detectWithUrl(
    input: {
      body: ImageUrl;
      returnFaceId?: boolean;
      returnFaceLandmarks?: boolean;
      returnFaceAttributes?: ReadonlyArray<string>;
      recognitionModel?: RecognitionModelName;
      returnRecognitionModel?: boolean;
      detectionModel?: DetectionModelName;
    },
    signal?: AbortSignal
  ): Promise<DetectedFaces> {
    const { body, ...query } = input;
    return this.request<DetectedFaces>("POST", "/detect", { query, body, signal });
  }

  listFaceLists(input: { returnRecognitionModel?: boolean } = {}, signal?: AbortSignal): Promise<FaceList[]> {
    return this.request<FaceList[]>("GET", "/facelists", { query: input, signal });
  }

  deleteFaceList(faceListId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("DELETE", `/facelists/${encodeSegment(faceListId)}`, { signal });
  }

  getFaceList(
    faceListId: string,
    input: { returnRecognitionModel?: boolean } = {},
    signal?: AbortSignal
  ): Promise<FaceList> {
    return this.request<FaceList>("GET", `/facelists/${encodeSegment(faceListId)}`, { query: input, signal });
  }

  updateFaceList(faceListId: string, body: NameAndUserData, signal?: AbortSignal): Promise<void> {
    return this.request<void>("PATCH", `/facelists/${encodeSegment(faceListId)}`, { body, signal });
  }

  createFaceList(faceListId: string, body: MetaData, signal?: AbortSignal): Promise<void> {
    return this.request<void>("PUT", `/facelists/${encodeSegment(faceListId)}`, { body, signal });
  }

  addFaceListFaceFromUrl(
    faceListId: string,
    input: {
      body: ImageUrl;
      userData?: string;
      targetFace?: ReadonlyArray<number>;
      detectionModel?: DetectionModelName;
    },
    signal?: AbortSignal
  ): Promise<PersistedFace> {
    const { body, ...query } = input;
    return this.request<PersistedFace>("POST", `/facelists/${encodeSegment(faceListId)}/persistedfaces`, {
      query,
      body,
      signal,
    });
  }

  deleteFaceListFace(faceListId: string, persistedFaceId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/facelists/${encodeSegment(faceListId)}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { signal }
    );
  }

  findSimilar(body: Record<string, unknown>, signal?: AbortSignal): Promise<SimilarFace[]> {
    return this.request<SimilarFace[]>("POST", "/findsimilars", { body, signal });
  }

  group(body: { faceIds: ReadonlyArray<string> }, signal?: AbortSignal): Promise<GroupResult> {
    return this.request<GroupResult>("POST", "/group", { body, signal });
  }

  identify(body: Record<string, unknown>, signal?: AbortSignal): Promise<IdentifyResult[]> {
    return this.request<IdentifyResult[]>("POST", "/identify", { body, signal });
  }

  listLargeFaceLists(input: { returnRecognitionModel?: boolean } = {}, signal?: AbortSignal): Promise<LargeFaceList[]> {
    return this.request<LargeFaceList[]>("GET", "/largefacelists", { query: input, signal });
  }

  deleteLargeFaceList(largeFaceListId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("DELETE", `/largefacelists/${encodeSegment(largeFaceListId)}`, { signal });
  }

  getLargeFaceList(
    largeFaceListId: string,
    input: { returnRecognitionModel?: boolean } = {},
    signal?: AbortSignal
  ): Promise<LargeFaceList> {
    return this.request<LargeFaceList>("GET", `/largefacelists/${encodeSegment(largeFaceListId)}`, {
      query: input,
      signal,
    });
  }

  updateLargeFaceList(largeFaceListId: string, body: NameAndUserData, signal?: AbortSignal): Promise<void> {
    return this.request<void>("PATCH", `/largefacelists/${encodeSegment(largeFaceListId)}`, { body, signal });
  }

  createLargeFaceList(largeFaceListId: string, body: MetaData, signal?: AbortSignal): Promise<void> {
    return this.request<void>("PUT", `/largefacelists/${encodeSegment(largeFaceListId)}`, { body, signal });
  }

  listLargeFaceListFaces(
    largeFaceListId: string,
    input: { start?: string; top?: number } = {},
    signal?: AbortSignal
  ): Promise<PersistedFaces> {
    return this.request<PersistedFaces>(
      "GET",
      `/largefacelists/${encodeSegment(largeFaceListId)}/persistedfaces`,
      { query: input, signal }
    );
  }

  addLargeFaceListFaceFromUrl(
    largeFaceListId: string,
    input: {
      body: ImageUrl;
      userData?: string;
      targetFace?: ReadonlyArray<number>;
      detectionModel?: DetectionModelName;
    },
    signal?: AbortSignal
  ): Promise<PersistedFace> {
    const { body, ...query } = input;
    return this.request<PersistedFace>(
      "POST",
      `/largefacelists/${encodeSegment(largeFaceListId)}/persistedfaces`,
      { query, body, signal }
    );
  }

  deleteLargeFaceListFace(
    largeFaceListId: string,
    persistedFaceId: string,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/largefacelists/${encodeSegment(largeFaceListId)}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { signal }
    );
  }

  getLargeFaceListFace(
    largeFaceListId: string,
    persistedFaceId: string,
    signal?: AbortSignal
  ): Promise<PersistedFace> {
    return this.request<PersistedFace>(
      "GET",
      `/largefacelists/${encodeSegment(largeFaceListId)}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { signal }
    );
  }

  updateLargeFaceListFace(
    largeFaceListId: string,
    persistedFaceId: string,
    body: UpdateFaceRequest,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      `/largefacelists/${encodeSegment(largeFaceListId)}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { body, signal }
    );
  }

  trainLargeFaceList(largeFaceListId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("POST", `/largefacelists/${encodeSegment(largeFaceListId)}/train`, { signal });
  }

  getLargeFaceListTrainingStatus(largeFaceListId: string, signal?: AbortSignal): Promise<TrainingStatus> {
    return this.request<TrainingStatus>(
      "GET",
      `/largefacelists/${encodeSegment(largeFaceListId)}/training`,
      { signal }
    );
  }

  listLargePersonGroups(
    input: { start?: string; top?: number; returnRecognitionModel?: boolean } = {},
    signal?: AbortSignal
  ): Promise<LargePersonGroup[]> {
    return this.request<LargePersonGroup[]>("GET", "/largepersongroups", { query: input, signal });
  }

  deleteLargePersonGroup(largePersonGroupId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("DELETE", `/largepersongroups/${encodeSegment(largePersonGroupId)}`, { signal });
  }

  getLargePersonGroup(
    largePersonGroupId: string,
    input: { returnRecognitionModel?: boolean } = {},
    signal?: AbortSignal
  ): Promise<LargePersonGroup> {
    return this.request<LargePersonGroup>("GET", `/largepersongroups/${encodeSegment(largePersonGroupId)}`, {
      query: input,
      signal,
    });
  }

  updateLargePersonGroup(
    largePersonGroupId: string,
    body: NameAndUserData,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>("PATCH", `/largepersongroups/${encodeSegment(largePersonGroupId)}`, {
      body,
      signal,
    });
  }

  createLargePersonGroup(
    largePersonGroupId: string,
    body: MetaData,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>("PUT", `/largepersongroups/${encodeSegment(largePersonGroupId)}`, {
      body,
      signal,
    });
  }

  listLargePersonGroupPersons(
    largePersonGroupId: string,
    input: { start?: string; top?: number } = {},
    signal?: AbortSignal
  ): Promise<Person[]> {
    return this.request<Person[]>(
      "GET",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons`,
      { query: input, signal }
    );
  }

  createLargePersonGroupPerson(
    largePersonGroupId: string,
    body: NameAndUserData,
    signal?: AbortSignal
  ): Promise<Person> {
    return this.request<Person>(
      "POST",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons`,
      { body, signal }
    );
  }

  deleteLargePersonGroupPerson(
    largePersonGroupId: string,
    personId: string,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(personId)}`,
      { signal }
    );
  }

  getLargePersonGroupPerson(
    largePersonGroupId: string,
    personId: string,
    signal?: AbortSignal
  ): Promise<Person> {
    return this.request<Person>(
      "GET",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(personId)}`,
      { signal }
    );
  }

  updateLargePersonGroupPerson(
    largePersonGroupId: string,
    personId: string,
    body: NameAndUserData,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(personId)}`,
      { body, signal }
    );
  }

  addLargePersonGroupPersonFaceFromUrl(
    largePersonGroupId: string,
    personId: string,
    input: {
      body: ImageUrl;
      userData?: string;
      targetFace?: ReadonlyArray<number>;
      detectionModel?: DetectionModelName;
    },
    signal?: AbortSignal
  ): Promise<PersistedFace> {
    const { body, ...query } = input;
    return this.request<PersistedFace>(
      "POST",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(personId)}/persistedfaces`,
      { query, body, signal }
    );
  }

  deleteLargePersonGroupPersonFace(
    largePersonGroupId: string,
    personId: string,
    persistedFaceId: string,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(
        personId
      )}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { signal }
    );
  }

  getLargePersonGroupPersonFace(
    largePersonGroupId: string,
    personId: string,
    persistedFaceId: string,
    signal?: AbortSignal
  ): Promise<PersistedFace> {
    return this.request<PersistedFace>(
      "GET",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(
        personId
      )}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { signal }
    );
  }

  updateLargePersonGroupPersonFace(
    largePersonGroupId: string,
    personId: string,
    persistedFaceId: string,
    body: UpdateFaceRequest,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(
        personId
      )}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { body, signal }
    );
  }

  trainLargePersonGroup(largePersonGroupId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("POST", `/largepersongroups/${encodeSegment(largePersonGroupId)}/train`, {
      signal,
    });
  }

  getLargePersonGroupTrainingStatus(
    largePersonGroupId: string,
    signal?: AbortSignal
  ): Promise<TrainingStatus> {
    return this.request<TrainingStatus>(
      "GET",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/training`,
      { signal }
    );
  }

  getOperationStatus(operationId: string, signal?: AbortSignal): Promise<OperationStatus> {
    return this.request<OperationStatus>("GET", `/operations/${encodeSegment(operationId)}`, { signal });
  }

  listPersonGroups(
    input: { start?: string; top?: number; returnRecognitionModel?: boolean } = {},
    signal?: AbortSignal
  ): Promise<PersonGroup[]> {
    return this.request<PersonGroup[]>("GET", "/persongroups", { query: input, signal });
  }

  deletePersonGroup(personGroupId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("DELETE", `/persongroups/${encodeSegment(personGroupId)}`, { signal });
  }

  getPersonGroup(
    personGroupId: string,
    input: { returnRecognitionModel?: boolean } = {},
    signal?: AbortSignal
  ): Promise<PersonGroup> {
    return this.request<PersonGroup>("GET", `/persongroups/${encodeSegment(personGroupId)}`, {
      query: input,
      signal,
    });
  }

  updatePersonGroup(personGroupId: string, body: NameAndUserData, signal?: AbortSignal): Promise<void> {
    return this.request<void>("PATCH", `/persongroups/${encodeSegment(personGroupId)}`, { body, signal });
  }

  createPersonGroup(personGroupId: string, body: MetaData, signal?: AbortSignal): Promise<void> {
    return this.request<void>("PUT", `/persongroups/${encodeSegment(personGroupId)}`, { body, signal });
  }

  listPersonGroupPersons(
    personGroupId: string,
    input: { start?: string; top?: number } = {},
    signal?: AbortSignal
  ): Promise<Person[]> {
    return this.request<Person[]>("GET", `/persongroups/${encodeSegment(personGroupId)}/persons`, {
      query: input,
      signal,
    });
  }

  createPersonGroupPerson(
    personGroupId: string,
    body: NameAndUserData,
    signal?: AbortSignal
  ): Promise<Person> {
    return this.request<Person>("POST", `/persongroups/${encodeSegment(personGroupId)}/persons`, {
      body,
      signal,
    });
  }

  deletePersonGroupPerson(personGroupId: string, personId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(personId)}`,
      { signal }
    );
  }

  getPersonGroupPerson(personGroupId: string, personId: string, signal?: AbortSignal): Promise<Person> {
    return this.request<Person>(
      "GET",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(personId)}`,
      { signal }
    );
  }

  updatePersonGroupPerson(
    personGroupId: string,
    personId: string,
    body: NameAndUserData,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(personId)}`,
      { body, signal }
    );
  }

  addPersonGroupPersonFaceFromUrl(
    personGroupId: string,
    personId: string,
    input: {
      body: ImageUrl;
      userData?: string;
      targetFace?: ReadonlyArray<number>;
      detectionModel?: DetectionModelName;
    },
    signal?: AbortSignal
  ): Promise<PersistedFace> {
    const { body, ...query } = input;
    return this.request<PersistedFace>(
      "POST",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(personId)}/persistedfaces`,
      { query, body, signal }
    );
  }

  deletePersonGroupPersonFace(
    personGroupId: string,
    personId: string,
    persistedFaceId: string,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(
        personId
      )}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { signal }
    );
  }

  getPersonGroupPersonFace(
    personGroupId: string,
    personId: string,
    persistedFaceId: string,
    signal?: AbortSignal
  ): Promise<PersistedFace> {
    return this.request<PersistedFace>(
      "GET",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(
        personId
      )}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { signal }
    );
  }

  updatePersonGroupPersonFace(
    personGroupId: string,
    personId: string,
    persistedFaceId: string,
    body: UpdateFaceRequest,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(
        personId
      )}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { body, signal }
    );
  }

  trainPersonGroup(personGroupId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("POST", `/persongroups/${encodeSegment(personGroupId)}/train`, { signal });
  }

  getPersonGroupTrainingStatus(personGroupId: string, signal?: AbortSignal): Promise<TrainingStatus> {
    return this.request<TrainingStatus>("GET", `/persongroups/${encodeSegment(personGroupId)}/training`, {
      signal,
    });
  }

  listSnapshots(
    input: { type?: SnapshotObjectType; applyScope?: ReadonlyArray<string> } = {},
    signal?: AbortSignal
  ): Promise<Snapshot[]> {
    return this.request<Snapshot[]>("GET", "/snapshots", { query: input, signal });
  }

  takeSnapshot(body: Record<string, unknown>, signal?: AbortSignal): Promise<void> {
    return this.request<void>("POST", "/snapshots", { body, signal });
  }

  deleteSnapshot(snapshotId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("DELETE", `/snapshots/${encodeSegment(snapshotId)}`, { signal });
  }

  getSnapshot(snapshotId: string, signal?: AbortSignal): Promise<Snapshot> {
    return this.request<Snapshot>("GET", `/snapshots/${encodeSegment(snapshotId)}`, { signal });
  }

  updateSnapshot(snapshotId: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<void> {
    return this.request<void>("PATCH", `/snapshots/${encodeSegment(snapshotId)}`, { body, signal });
  }

  applySnapshot(snapshotId: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<void> {
    return this.request<void>("POST", `/snapshots/${encodeSegment(snapshotId)}/apply`, { body, signal });
  }

  verifyFaceToFace(
    body: { faceId1: string; faceId2: string },
    signal?: AbortSignal
  ): Promise<VerifyResult> {
    return this.request<VerifyResult>("POST", "/verify", { body, signal });
  }
}

export function createClient(options: ClientOptions = {}): FaceClient {
  return new FaceClient(options);
}
