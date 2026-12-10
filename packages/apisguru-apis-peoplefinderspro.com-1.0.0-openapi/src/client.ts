/**
 * Zero-dependency TypeScript SDK for the PeopleFindersPro Self Service Developer API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Credentials {
  apiName: string;
  apiPassword: string;
}

export interface ClientOptions {
  baseUrl?: string;
  credentials?: Credentials;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface AddressInput {
  addressLine1?: string;
  addressLine2?: string;
}

export interface SearchBody {
  FirstName?: string;
  MiddleName?: string;
  LastName?: string;
  Dob?: string;
  Age?: number;
  Address?: AddressInput;
  PhoneNumber?: string;
  Email?: string;
}

export interface AddressAutocompleteRequest {
  Input?: string;
}

export interface EmailEnrichRequest {
  Email?: string;
}

export interface PhoneEnrichRequest {
  Phone?: string;
}

export interface AddressSuggestion {
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  fullAddress?: string;
  houseNumber?: string;
  id?: string;
  postDirection?: string;
  preDirection?: string;
  state?: string;
  streetName?: string;
  streetType?: string;
}

export interface AddressAutocompleteResponse {
  suggestions?: AddressSuggestion[];
}

export interface PersonName {
  firstName?: string;
  middleName?: string;
  lastName?: string;
}

export interface PersonAddress {
  street?: string;
  unit?: string;
  city?: string;
  state?: string;
  zip?: string;
  firstReportedDate?: string;
  lastReportedDate?: string;
}

export interface PersonPhone {
  number?: string;
  type?: string;
  isConnected?: boolean;
  firstReportedDate?: string;
  lastReportedDate?: string;
}

export interface PersonEmail {
  email?: string;
}

export interface EnrichmentPerson {
  name?: PersonName;
  age?: string;
  addresses?: PersonAddress[];
  address?: PersonAddress;
  phones?: PersonPhone[];
  emails?: PersonEmail[];
  email?: string;
}

export interface EnrichResponse {
  person?: EnrichmentPerson;
}

export interface MatchField {
  matchTypeCode?: string;
  value?: string;
}

export interface DobMatch {
  day?: MatchField;
  month?: MatchField;
  year?: MatchField;
}

export interface VerifiedPerson {
  identityScore?: number;
  firstName?: MatchField;
  middleName?: MatchField;
  lastName?: MatchField;
  age?: MatchField;
  dob?: DobMatch;
  addresses?: MatchField[];
  phones?: MatchField[];
  emails?: MatchField[];
}

export interface IdentityVerifyResponse {
  identityVerified?: boolean;
  verifiedPeople?: VerifiedPerson[];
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
  { method: "POST", path: "/address/autocomplete", operationId: "addressAutocomplete" },
  { method: "POST", path: "/contact/enrich", operationId: "contactEnrich" },
  { method: "POST", path: "/email/enrich", operationId: "emailEnrich" },
  { method: "POST", path: "/identity/verify_id", operationId: "identityVerifyId" },
  { method: "POST", path: "/phone/enrich", operationId: "phoneEnrich" },
];

const DEFAULT_BASE_URL = "https://api.peoplefinderspro.com";

function resolveBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = resolveBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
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

export class PeopleFindersClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly credentials?: Credentials;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.credentials = options.credentials;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async post<T>(path: string, searchType: string, body: unknown): Promise<T> {
    const url = joinUrl(this.baseUrl, path);
    const payload = body === undefined ? "{}" : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/json");
      headers.set("galaxy-search-type", sanitizeHeaderValue(searchType));
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.credentials) {
        headers.set("galaxy-ap-name", sanitizeHeaderValue(this.credentials.apiName));
        headers.set("galaxy-ap-password", sanitizeHeaderValue(this.credentials.apiPassword));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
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

  /** Address autocomplete search (POST /address/autocomplete). */
  async addressAutocomplete(request: AddressAutocompleteRequest = {}): Promise<AddressAutocompleteResponse> {
    return this.post<AddressAutocompleteResponse>("/address/autocomplete", "DevAPIAddressAutoComplete", request);
  }

  /** Contact enrichment search (POST /contact/enrich). */
  async contactEnrich(request: SearchBody = {}): Promise<EnrichResponse> {
    return this.post<EnrichResponse>("/contact/enrich", "DevAPIContactEnrich", request);
  }

  /** Email enrichment search (POST /email/enrich). */
  async emailEnrich(request: EmailEnrichRequest = {}): Promise<EnrichResponse> {
    return this.post<EnrichResponse>("/email/enrich", "DevAPIEmailID", request);
  }

  /** Identity verification search (POST /identity/verify_id). */
  async identityVerifyId(request: SearchBody = {}): Promise<IdentityVerifyResponse> {
    return this.post<IdentityVerifyResponse>("/identity/verify_id", "DevAPIIDVerification", request);
  }

  /** Phone enrichment search (POST /phone/enrich). */
  async phoneEnrich(request: PhoneEnrichRequest = {}): Promise<EnrichResponse> {
    return this.post<EnrichResponse>("/phone/enrich", "DevAPICallerID", request);
  }
}

export function createClient(options: ClientOptions = {}): PeopleFindersClient {
  return new PeopleFindersClient(options);
}
