/**
 * Zero-dependency TypeScript SDK for the PhantAuth random user generator and
 * OpenID Connect provider.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };
export type QueryValue = string | number | boolean | undefined;
export type ResponseKind = "json" | "text";

export interface Address {
  country?: string;
  formatted?: string;
  locality?: string;
  postal_code?: string;
  region?: string;
  street_address?: string;
}

export interface User {
  "@id"?: string;
  address?: Address;
  birthdate?: string;
  email?: string;
  email_verified?: boolean;
  family_name?: string;
  gender?: string;
  given_name?: string;
  locale?: string;
  me?: string;
  middle_name?: string;
  name?: string;
  nickname?: string;
  password?: string;
  phone_number?: string;
  phone_number_verified?: boolean;
  picture?: string;
  preferred_username?: string;
  profile?: string;
  sub: string;
  uid?: string;
  updated_at?: number;
  webmail?: string;
  website?: string;
  zoneinfo?: string;
}

export interface Client {
  "@id"?: string;
  client_id: string;
  client_name?: string;
  client_secret?: string;
  client_uri?: string;
  contacts?: string[];
  grant_types?: string[];
  jwks?: JsonValue[];
  jwks_uri?: string;
  logo_email?: string;
  logo_uri?: string;
  policy_uri?: string;
  redirect_uris?: string[];
  response_types?: string[];
  scope?: string;
  software_id?: string;
  software_version?: string;
  token_endpoint_auth_method?: string;
  tos_uri?: string;
}

export interface Team {
  "@id"?: string;
  logo?: string;
  logo_email?: string;
  members?: User[];
  name?: string;
  profile?: string;
  sub: string;
}

export interface Fleet {
  "@id"?: string;
  logo?: string;
  logo_email?: string;
  members?: Client[];
  name?: string;
  profile?: string;
  sub: string;
}

export interface Tenant {
  "@id"?: string;
  about?: string;
  attribution?: string;
  depot?: string;
  depots?: string[];
  domain?: boolean;
  factories?: string[];
  factory?: string;
  favicon?: string;
  issuer: string;
  logo?: string;
  name?: string;
  script?: string;
  sheet?: string;
  sub: string;
  subtenant?: boolean;
  summary?: string;
  template?: string;
  theme?: string;
  userinfo?: string;
  website?: string;
}

export interface Domain {
  "@id"?: string;
  logo?: string;
  members?: Tenant[];
  name?: string;
  profile?: string;
  sub?: string;
}

export type UserInput = Partial<User>;
export type ClientInput = Partial<Client> & { client_id: string };

export const CLIENT_TOKEN_KINDS = ["registration", "selfie", "plain"] as const;
export const USER_TOKEN_KINDS = ["access", "refresh", "authorization", "id", "selfie", "plain"] as const;

export type ClientTokenKind = (typeof CLIENT_TOKEN_KINDS)[number];
export type UserTokenKind = (typeof USER_TOKEN_KINDS)[number];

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/client", operationId: "createClientSelfie" },
  { method: "GET", path: "/client/{client_id}", operationId: "getClient" },
  { method: "GET", path: "/client/{client_id}/token/{kind}", operationId: "getClientToken" },
  { method: "GET", path: "/domain/{domainname}", operationId: "getDomain" },
  { method: "GET", path: "/fleet/{fleetname}", operationId: "getFleet" },
  { method: "GET", path: "/team/{teamname}", operationId: "getTeam" },
  { method: "GET", path: "/tenant/{tenantname}", operationId: "getTenant" },
  { method: "POST", path: "/user", operationId: "createUserSelfie" },
  { method: "GET", path: "/user/{username}", operationId: "getUser" },
  { method: "GET", path: "/user/{username}/token/{kind}", operationId: "getUserToken" },
];

const DEFAULT_BASE_URL = "https://phantauth.net";
const DEFAULT_TIMEOUT_MS = 15_000;

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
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

function segment(value: string, name: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`${name} must be a non-empty string`);
  }
  if (trimmed.includes("..") || trimmed.includes("/") || trimmed.includes("\\") || /[\u0000-\u001f]/.test(trimmed)) {
    throw new Error(`${name} contains forbidden path characters`);
  }
  return encodeURIComponent(trimmed);
}

function requireKind<T extends string>(value: string, allowed: readonly T[], name: string): T {
  const found = allowed.find((kind) => kind === value);
  if (found === undefined) {
    throw new Error(`Invalid ${name} "${value}" (allowed: ${allowed.join(", ")})`);
  }
  return found;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseMaybeJson(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export class PhantAuthClient {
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
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
  ): Promise<string> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json, text/plain;q=0.9" });
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) init.body = payload;
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return text;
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
        throw new ApiError(`HTTP ${response.status}`, response.status, parseMaybeJson(text));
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

  private async requestJson<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body?: unknown,
  ): Promise<T> {
    const text = await this.request(method, path, query, body);
    if (text.trim().length === 0) {
      throw new ApiError("Empty response body", 200, text);
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", 200, text);
    }
  }

  private async requestText(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body?: unknown,
  ): Promise<string> {
    return (await this.request(method, path, query, body)).trim();
  }

  /** Create a selfie token from client data (POST /client). */
  async createClientSelfie(client: ClientInput): Promise<string> {
    return this.requestText("POST", "/client", {}, client);
  }

  /** Get a generated client object (GET /client/{client_id}). */
  async getClient(clientId: string): Promise<Client> {
    return this.requestJson<Client>("GET", `/client/${segment(clientId, "clientId")}`, {});
  }

  /** Get an OpenID Connect token for a client (GET /client/{client_id}/token/{kind}). */
  async getClientToken(clientId: string, kind: ClientTokenKind): Promise<string> {
    const id = segment(clientId, "clientId");
    const tokenKind = requireKind(kind, CLIENT_TOKEN_KINDS, "client token kind");
    return this.requestText("GET", `/client/${id}/token/${tokenKind}`, {});
  }

  /** Get the data of a PhantAuth domain (GET /domain/{domainname}). */
  async getDomain(domainName: string): Promise<Domain> {
    return this.requestJson<Domain>("GET", `/domain/${segment(domainName, "domainName")}`, {});
  }

  /** Get a generated fleet of clients (GET /fleet/{fleetname}). */
  async getFleet(fleetName: string): Promise<Fleet> {
    return this.requestJson<Fleet>("GET", `/fleet/${segment(fleetName, "fleetName")}`, {});
  }

  /** Get a generated team of users (GET /team/{teamname}). */
  async getTeam(teamName: string): Promise<Team> {
    return this.requestJson<Team>("GET", `/team/${segment(teamName, "teamName")}`, {});
  }

  /** Get the data of a PhantAuth tenant (GET /tenant/{tenantname}). */
  async getTenant(tenantName: string): Promise<Tenant> {
    return this.requestJson<Tenant>("GET", `/tenant/${segment(tenantName, "tenantName")}`, {});
  }

  /** Create a selfie token from user data (POST /user). */
  async createUserSelfie(user: UserInput): Promise<string> {
    return this.requestText("POST", "/user", {}, user);
  }

  /** Get a generated user object (GET /user/{username}). */
  async getUser(username: string): Promise<User> {
    return this.requestJson<User>("GET", `/user/${segment(username, "username")}`, {});
  }

  /** Get an OpenID Connect token for a user (GET /user/{username}/token/{kind}). */
  async getUserToken(username: string, kind: UserTokenKind, scope?: string): Promise<string> {
    const name = segment(username, "username");
    const tokenKind = requireKind(kind, USER_TOKEN_KINDS, "user token kind");
    return this.requestText("GET", `/user/${name}/token/${tokenKind}`, { scope });
  }
}

export function createClient(options: ClientOptions = {}): PhantAuthClient {
  return new PhantAuthClient(options);
}
