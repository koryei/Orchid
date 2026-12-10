/**
 * Zero-dependency TypeScript SDK for the Authentiq API (v6).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export const DEFAULT_BASE_URL = "https://6-dot-authentiqio.appspot.com";

export interface ClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  contentType?: string;
  headers?: Record<string, string>;
}

export interface StatusResponse {
  status?: string;
}

export interface KeyRegisteredResponse {
  status?: string;
  secret?: string;
}

export interface KeyDetailsResponse {
  since?: string;
  status?: string;
  sub?: string;
}

export interface ScopeJobResponse {
  job?: string;
  status?: string;
}

export interface ScopeRetrieveResponse {
  exp?: number;
  field?: string;
  sub?: string;
}

export interface ScopeUpdateResponse {
  jwt?: string;
  status?: string;
}

export interface ErrorBody {
  detail?: string;
  error?: number;
  title?: string;
  type?: string;
}

export interface HeadResult {
  status: number;
  ok: boolean;
}

export interface AuthentiqIdPayload {
  sub: string;
  devtoken?: string;
}

export interface ClaimsPayload {
  sub: string;
  scope: string;
  email?: string;
  phone?: string;
  type?: string;
}

export interface PushTokenPayload {
  sub: string;
  iss: string;
  aud: string;
  exp?: number;
  iat?: number;
  nbf?: number;
}

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = [
  { method: "DELETE", path: "/key", operationId: "key_revoke_nosecret" },
  { method: "POST", path: "/key", operationId: "key_register" },
  { method: "DELETE", path: "/key/{PK}", operationId: "key_revoke" },
  { method: "GET", path: "/key/{PK}", operationId: "key_retrieve" },
  { method: "HEAD", path: "/key/{PK}", operationId: "key_retrieve_head" },
  { method: "POST", path: "/key/{PK}", operationId: "key_update" },
  { method: "PUT", path: "/key/{PK}", operationId: "key_bind" },
  { method: "POST", path: "/login", operationId: "push_login_request" },
  { method: "POST", path: "/scope", operationId: "sign_request" },
  { method: "DELETE", path: "/scope/{job}", operationId: "sign_delete" },
  { method: "GET", path: "/scope/{job}", operationId: "sign_retrieve" },
  { method: "HEAD", path: "/scope/{job}", operationId: "sign_retrieve_head" },
  { method: "POST", path: "/scope/{job}", operationId: "sign_confirm" },
  { method: "PUT", path: "/scope/{job}", operationId: "sign_update" },
] as const;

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

const RETRYABLE = new Set([429, 502, 503, 504]);

function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number>,
  query?: Record<string, string | number | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
  const url = new URL(resolved, base.origin);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

interface RawResponse {
  status: number;
  ok: boolean;
  headers: Headers;
  text: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function send(
  cfg: ClientConfig,
  method: string,
  pathTemplate: string,
  opts: RequestOptions = {}
): Promise<RawResponse> {
  const fetchFn = cfg.fetch ?? globalThis.fetch;
  const url = buildUrl(cfg.baseUrl ?? DEFAULT_BASE_URL, pathTemplate, opts.pathParams, opts.query);
  const maxRetries = cfg.maxRetries ?? 2;
  const baseDelayMs = cfg.baseDelayMs ?? 50;
  const timeoutMs = cfg.timeoutMs ?? 15_000;

  const headers = new Headers();
  for (const [key, value] of Object.entries(cfg.headers ?? {})) {
    headers.set(key, value);
  }
  for (const [key, value] of Object.entries(opts.headers ?? {})) {
    headers.set(key, value);
  }
  let bodyText: string | undefined;
  if (opts.body !== undefined) {
    headers.set("Content-Type", opts.contentType ?? "application/json");
    bodyText = typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body);
  }

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchFn(url, {
        method,
        headers,
        body: bodyText,
        signal: controller.signal,
      });
      const text = method === "HEAD" ? "" : await response.text();
      if (response.ok || !RETRYABLE.has(response.status) || attempt === maxRetries) {
        return { status: response.status, ok: response.ok, headers: response.headers, text };
      }
      const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
      const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
      await sleep(delay);
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries) {
        throw error;
      }
      await sleep(baseDelayMs * (attempt + 1));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Request failed");
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

async function request<T>(cfg: ClientConfig, method: string, path: string, opts: RequestOptions = {}): Promise<T> {
  const raw = await send(cfg, method, path, opts);
  const parsed = parseBody(raw.text, raw.status);
  if (!raw.ok) {
    throw new ApiError(`HTTP ${raw.status}`, raw.status, parsed);
  }
  return parsed as T;
}

async function requestHead(cfg: ClientConfig, path: string, opts: RequestOptions = {}): Promise<HeadResult> {
  const raw = await send(cfg, "HEAD", path, opts);
  if (!raw.ok) {
    throw new ApiError(`HTTP ${raw.status}`, raw.status, undefined);
  }
  return { status: raw.status, ok: raw.ok };
}

const JWT = "application/jwt";

export interface RevokeKeyParams {
  email: string;
  phone: string;
  code?: string;
}

export class AuthentiqClient {
  private readonly config: ClientConfig;

  constructor(config: ClientConfig = {}) {
    this.config = config;
  }

  keyRevokeNoSecret(params: RevokeKeyParams): Promise<StatusResponse> {
    return request<StatusResponse>(this.config, "DELETE", "/key", {
      query: { email: params.email, phone: params.phone, code: params.code },
      headers: { Accept: "application/json" },
    });
  }

  keyRegister(jwt: string): Promise<KeyRegisteredResponse> {
    return request<KeyRegisteredResponse>(this.config, "POST", "/key", {
      body: jwt,
      contentType: JWT,
      headers: { Accept: "application/json" },
    });
  }

  keyRevoke(pk: string, secret: string): Promise<StatusResponse> {
    return request<StatusResponse>(this.config, "DELETE", "/key/{PK}", {
      pathParams: { PK: pk },
      query: { secret },
      headers: { Accept: "application/json" },
    });
  }

  keyRetrieve(pk: string): Promise<KeyDetailsResponse> {
    return request<KeyDetailsResponse>(this.config, "GET", "/key/{PK}", {
      pathParams: { PK: pk },
      headers: { Accept: "application/json" },
    });
  }

  keyRetrieveHead(pk: string): Promise<HeadResult> {
    return requestHead(this.config, "/key/{PK}", { pathParams: { PK: pk } });
  }

  keyUpdate(pk: string, jwt: string): Promise<StatusResponse> {
    return request<StatusResponse>(this.config, "POST", "/key/{PK}", {
      pathParams: { PK: pk },
      body: jwt,
      contentType: JWT,
      headers: { Accept: "application/json" },
    });
  }

  keyBind(pk: string, jwt: string): Promise<StatusResponse> {
    return request<StatusResponse>(this.config, "PUT", "/key/{PK}", {
      pathParams: { PK: pk },
      body: jwt,
      contentType: JWT,
      headers: { Accept: "application/json" },
    });
  }

  pushLoginRequest(callback: string, pushToken: string): Promise<StatusResponse> {
    return request<StatusResponse>(this.config, "POST", "/login", {
      query: { callback },
      body: pushToken,
      contentType: JWT,
      headers: { Accept: "application/json" },
    });
  }

  signRequest(claims: string, test?: number): Promise<ScopeJobResponse> {
    return request<ScopeJobResponse>(this.config, "POST", "/scope", {
      query: { test },
      body: claims,
      contentType: JWT,
      headers: { Accept: "application/json" },
    });
  }

  signDelete(job: string): Promise<StatusResponse> {
    return request<StatusResponse>(this.config, "DELETE", "/scope/{job}", {
      pathParams: { job },
      headers: { Accept: "application/json" },
    });
  }

  signRetrieve(job: string): Promise<ScopeRetrieveResponse> {
    return request<ScopeRetrieveResponse>(this.config, "GET", "/scope/{job}", {
      pathParams: { job },
      headers: { Accept: "application/json" },
    });
  }

  signRetrieveHead(job: string): Promise<HeadResult> {
    return requestHead(this.config, "/scope/{job}", { pathParams: { job } });
  }

  signConfirm(job: string): Promise<StatusResponse> {
    return request<StatusResponse>(this.config, "POST", "/scope/{job}", {
      pathParams: { job },
      headers: { Accept: "application/json" },
    });
  }

  signUpdate(job: string): Promise<ScopeUpdateResponse> {
    return request<ScopeUpdateResponse>(this.config, "PUT", "/scope/{job}", {
      pathParams: { job },
      headers: { Accept: "application/json" },
    });
  }
}

export function createClient(config: ClientConfig = {}): AuthentiqClient {
  return new AuthentiqClient(config);
}
