/**
 * Zero-dependency TypeScript SDK for the Ideal Postcodes API
 * (`apisguru-apis-ideal-postcodes.co.uk-3.7.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/addresses", operationId: "Addresses" },
  { method: "GET", path: "/autocomplete/addresses", operationId: "AddressAutocomplete" },
  { method: "GET", path: "/autocomplete/addresses/{address}/gbr", operationId: "Resolve" },
  { method: "GET", path: "/autocomplete/addresses/{address}/usa", operationId: "ResolveUsa" },
  { method: "POST", path: "/cleanse/addresses", operationId: "AddressCleanse" },
  { method: "GET", path: "/emails", operationId: "EmailValidation" },
  { method: "GET", path: "/keys/{key}", operationId: "KeyAvailability" },
  { method: "GET", path: "/keys/{key}/configs", operationId: "ListConfigs" },
  { method: "POST", path: "/keys/{key}/configs", operationId: "CreateConfig" },
  { method: "DELETE", path: "/keys/{key}/configs/{config}", operationId: "DeleteConfig" },
  { method: "GET", path: "/keys/{key}/configs/{config}", operationId: "RetrieveConfig" },
  { method: "POST", path: "/keys/{key}/configs/{config}", operationId: "UpdateConfig" },
  { method: "GET", path: "/keys/{key}/details", operationId: "KeyDetails" },
  { method: "GET", path: "/keys/{key}/licensees", operationId: "ListLicensees" },
  { method: "POST", path: "/keys/{key}/licensees", operationId: "CreateLicensee" },
  { method: "DELETE", path: "/keys/{key}/licensees/{licensee}", operationId: "DeleteLicensee" },
  { method: "GET", path: "/keys/{key}/licensees/{licensee}", operationId: "RetrieveLicensee" },
  { method: "PUT", path: "/keys/{key}/licensees/{licensee}", operationId: "UpdateLicensee" },
  { method: "GET", path: "/keys/{key}/lookups", operationId: "KeyLogs" },
  { method: "GET", path: "/keys/{key}/usage", operationId: "KeyUsage" },
  { method: "GET", path: "/phone_numbers", operationId: "PhoneNumberValidation" },
  { method: "GET", path: "/places", operationId: "FindPlace" },
  { method: "GET", path: "/places/${place}", operationId: "ResolvePlace" },
  { method: "GET", path: "/postcodes/{postcode}", operationId: "Postcodes" },
  { method: "GET", path: "/udprn/{udprn}", operationId: "UDPRN" },
  { method: "GET", path: "/umprn/{umprn}", operationId: "UMPRN" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** An address record as returned by the lookup endpoints. */
export type Address = Record<string, Json>;

/** Standard API envelope: HTTP success with an API level `code`. */
export interface ApiEnvelope<T> {
  code?: number;
  message?: string;
  result?: T;
}

/** Paginated address search payload. */
export interface AddressSearchResult {
  hits: Address[];
  total?: number;
  limit?: number;
  page?: number;
}

/** Public key information returned by `GET /keys/{key}`. */
export interface ApiKeyInfo {
  available: boolean;
  context?: string;
  contexts?: Json[];
}

/** Stored configuration object. */
export interface ConfigRecord {
  name: string;
  payload: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Editable fields of a configuration object. */
export interface ConfigNew {
  name: string;
  payload: string;
}

/** Update payload for a configuration object. */
export interface ConfigUpdate {
  payload?: string;
}

/** Licensee resource. */
export interface LicenseeRecord {
  id: string;
  key: string;
  name?: string;
  address?: string;
  postcode?: string;
  whitelist?: string[];
  daily?: { limit?: number | null; count?: number; updatedAt?: string };
  createdAt?: string;
}

/** Editable fields of a licensee resource. */
export interface LicenseeEditable {
  name?: string;
  address?: string;
  postcode?: string;
  whitelist?: string[];
  daily?: { limit?: number | null };
}

/** Daily lookup counters returned by `GET /keys/{key}/usage`. */
export interface KeyUsageSummary {
  start?: string;
  end?: string;
  total?: number;
  dailyCount?: { date: string; count: number }[];
}

/** Common query parameters for the address search endpoints. */
export interface AddressSearchParams {
  apiKey?: string;
  query?: string;
  limit?: number;
  page?: number;
  filter?: string;
  lon?: number;
  lat?: number;
  postcodeOutward?: string;
  postcode?: string;
  postcodeArea?: string;
  postcodeSector?: string;
  postTown?: string;
  uprn?: string | number;
  country?: string;
  postcodeType?: string;
  suOrganisationIndicator?: string;
  box?: string;
  biasPostcodeOutward?: string;
  biasPostcode?: string;
  biasPostcodeArea?: string;
  biasPostcodeSector?: string;
  biasPostTown?: string;
  biasThoroughfare?: string;
  biasCountry?: string;
  biasLonLat?: string;
}

/** Parameters for `GET /autocomplete/addresses`. */
export interface AutocompleteParams extends AddressSearchParams {
  context?: string;
  biasIp?: "true";
}

/** Parameters for `GET /places`. */
export interface PlaceSearchParams {
  apiKey?: string;
  query?: string;
  countryIso?: string;
  biasCountryIso?: string;
  biasLonLat?: string;
  biasIp?: "true";
}

/** Parameters for the key-scoped resources. */
export interface KeyParams {
  key: string;
  userToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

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

const DEFAULT_BASE_URL = "https://api.ideal-postcodes.co.uk/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function compactQuery(entries: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

function fillPath(template: string, values: Record<string, string | number>): string {
  let out = template;
  for (const [name, value] of Object.entries(values)) {
    const encoded = encodeURIComponent(String(value));
    out = out.split("${" + name + "}").join(encoded);
    out = out.split("{" + name + "}").join(encoded);
  }
  if (/[{}]/.test(out)) {
    throw new Error(`Unresolved path parameter in ${template}`);
  }
  return out;
}

function parseBody(text: string, ok: boolean, raw: boolean): unknown {
  if (raw || text.length === 0) {
    return text.length === 0 ? undefined : text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

interface RequestInput {
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
  raw?: boolean;
}

/**
 * Typed client for the Ideal Postcodes API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.POSTCODES_API_KEY });
 * const addresses = await client.postcodes({ postcode: "SW1A2AA" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /addresses` — extract addresses matching a query with optional filters. */
  addressSearch(
    params: AddressSearchParams = {},
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<AddressSearchResult>> {
    return this.request("GET", "/addresses", {
      query: compactQuery({
        api_key: params.apiKey ?? this.apiKey,
        query: params.query,
        limit: params.limit,
        page: params.page,
        filter: params.filter,
        lon: params.lon,
        lat: params.lat,
        postcode_outward: params.postcodeOutward,
        postcode: params.postcode,
        postcode_area: params.postcodeArea,
        postcode_sector: params.postcodeSector,
        post_town: params.postTown,
        uprn: params.uprn,
        country: params.country,
        postcode_type: params.postcodeType,
        su_organisation_indicator: params.suOrganisationIndicator,
        box: params.box,
        bias_postcode_outward: params.biasPostcodeOutward,
        bias_postcode: params.biasPostcode,
        bias_postcode_area: params.biasPostcodeArea,
        bias_postcode_sector: params.biasPostcodeSector,
        bias_post_town: params.biasPostTown,
        bias_thoroughfare: params.biasThoroughfare,
        bias_country: params.biasCountry,
        bias_lonlat: params.biasLonLat,
      }),
      ...options,
    });
  }

  /** `GET /autocomplete/addresses` — address suggestions for search-as-you-type. */
  addressAutocomplete(
    params: AutocompleteParams = {},
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<{ hits: Address[] }>> {
    return this.request("GET", "/autocomplete/addresses", {
      query: compactQuery({
        api_key: params.apiKey ?? this.apiKey,
        query: params.query,
        context: params.context,
        limit: params.limit,
        postcode_outward: params.postcodeOutward,
        postcode: params.postcode,
        postcode_area: params.postcodeArea,
        postcode_sector: params.postcodeSector,
        post_town: params.postTown,
        uprn: params.uprn,
        country: params.country,
        postcode_type: params.postcodeType,
        su_organisation_indicator: params.suOrganisationIndicator,
        box: params.box,
        bias_postcode_outward: params.biasPostcodeOutward,
        bias_postcode: params.biasPostcode,
        bias_postcode_area: params.biasPostcodeArea,
        bias_postcode_sector: params.biasPostcodeSector,
        bias_post_town: params.biasPostTown,
        bias_thoroughfare: params.biasThoroughfare,
        bias_country: params.biasCountry,
        bias_lonlat: params.biasLonLat,
        bias_ip: params.biasIp,
      }),
      ...options,
    });
  }

  /** `GET /autocomplete/addresses/{address}/gbr` — resolve a suggestion into a UK formatted address. */
  resolveAddressGbr(
    params: { address: string; apiKey?: string },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<Address>> {
    return this.request("GET", fillPath("/autocomplete/addresses/{address}/gbr", { address: params.address }), {
      query: compactQuery({ api_key: params.apiKey ?? this.apiKey }),
      ...options,
    });
  }

  /** `GET /autocomplete/addresses/{address}/usa` — resolve a suggestion into a US formatted address. */
  resolveAddressUsa(
    params: { address: string; apiKey?: string },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<Address>> {
    return this.request("GET", fillPath("/autocomplete/addresses/{address}/usa", { address: params.address }), {
      query: compactQuery({ api_key: params.apiKey ?? this.apiKey }),
      ...options,
    });
  }

  /** `POST /cleanse/addresses` — find the closest matching address for free-form input. */
  addressCleanse(
    params: { query: string; apiKey?: string },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<Address>> {
    return this.request("POST", "/cleanse/addresses", {
      query: compactQuery({ api_key: params.apiKey ?? this.apiKey }),
      body: { query: params.query },
      ...options,
    });
  }

  /** `GET /emails` — validate an email address. */
  emailValidation(
    params: { query: string; apiKey?: string },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<Address>> {
    return this.request("GET", "/emails", {
      query: compactQuery({ api_key: params.apiKey ?? this.apiKey, query: params.query }),
      ...options,
    });
  }

  /** `GET /keys/{key}` — whether a key is currently usable. */
  keyAvailability(params: { key: string }, options: RequestOptions = {}): Promise<ApiEnvelope<ApiKeyInfo>> {
    return this.request("GET", fillPath("/keys/{key}", { key: params.key }), { ...options });
  }

  /** `GET /keys/{key}/configs` — list configuration objects attached to a key. */
  listConfigs(params: KeyParams, options: RequestOptions = {}): Promise<ApiEnvelope<{ configs: ConfigRecord[] }>> {
    return this.request("GET", fillPath("/keys/{key}/configs", { key: params.key }), {
      query: compactQuery({ user_token: params.userToken }),
      ...options,
    });
  }

  /** `POST /keys/{key}/configs` — create a configuration object. */
  createConfig(
    params: KeyParams & { body: ConfigNew },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<ConfigRecord>> {
    return this.request("POST", fillPath("/keys/{key}/configs", { key: params.key }), {
      query: compactQuery({ user_token: params.userToken }),
      body: params.body,
      ...options,
    });
  }

  /** `DELETE /keys/{key}/configs/{config}` — permanently delete a configuration object. */
  deleteConfig(
    params: KeyParams & { config: string },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<{ deleted: number }>> {
    return this.request("DELETE", fillPath("/keys/{key}/configs/{config}", { key: params.key, config: params.config }), {
      query: compactQuery({ user_token: params.userToken }),
      ...options,
    });
  }

  /** `GET /keys/{key}/configs/{config}` — retrieve a configuration object by name. */
  retrieveConfig(
    params: { key: string; config: string },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<ConfigRecord>> {
    return this.request("GET", fillPath("/keys/{key}/configs/{config}", { key: params.key, config: params.config }), {
      ...options,
    });
  }

  /** `POST /keys/{key}/configs/{config}` — update a configuration object. */
  updateConfig(
    params: KeyParams & { config: string; body: ConfigUpdate },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<ConfigRecord>> {
    return this.request("POST", fillPath("/keys/{key}/configs/{config}", { key: params.key, config: params.config }), {
      query: compactQuery({ user_token: params.userToken }),
      body: params.body,
      ...options,
    });
  }

  /** `GET /keys/{key}/details` — private key details including remaining lookups. */
  keyDetails(params: KeyParams, options: RequestOptions = {}): Promise<ApiEnvelope<Address>> {
    return this.request("GET", fillPath("/keys/{key}/details", { key: params.key }), {
      query: compactQuery({ user_token: params.userToken }),
      ...options,
    });
  }

  /** `GET /keys/{key}/licensees` — paginated licensee list. */
  listLicensees(
    params: KeyParams & { startingAfter?: number; limit?: number; query?: string },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<{ licensees: LicenseeRecord[]; hasMore?: boolean }>> {
    return this.request("GET", fillPath("/keys/{key}/licensees", { key: params.key }), {
      query: compactQuery({
        starting_after: params.startingAfter,
        user_token: params.userToken,
        limit: params.limit,
        query: params.query,
      }),
      ...options,
    });
  }

  /** `POST /keys/{key}/licensees` — create a licensee for a key. */
  createLicensee(
    params: KeyParams & { body: LicenseeEditable },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<LicenseeRecord>> {
    return this.request("POST", fillPath("/keys/{key}/licensees", { key: params.key }), {
      query: compactQuery({ user_token: params.userToken }),
      body: params.body,
      ...options,
    });
  }

  /** `DELETE /keys/{key}/licensees/{licensee}` — cancel a licensee key. */
  deleteLicensee(
    params: KeyParams & { licensee: string },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<{ deleted: number }>> {
    return this.request(
      "DELETE",
      fillPath("/keys/{key}/licensees/{licensee}", { key: params.key, licensee: params.licensee }),
      { query: compactQuery({ user_token: params.userToken }), ...options }
    );
  }

  /** `GET /keys/{key}/licensees/{licensee}` — licensee information. */
  retrieveLicensee(
    params: KeyParams & { licensee: string },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<LicenseeRecord>> {
    return this.request(
      "GET",
      fillPath("/keys/{key}/licensees/{licensee}", { key: params.key, licensee: params.licensee }),
      { query: compactQuery({ user_token: params.userToken }), ...options }
    );
  }

  /** `PUT /keys/{key}/licensees/{licensee}` — update a licensee. */
  updateLicensee(
    params: KeyParams & { licensee: string; body: LicenseeEditable },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<LicenseeRecord>> {
    return this.request(
      "PUT",
      fillPath("/keys/{key}/licensees/{licensee}", { key: params.key, licensee: params.licensee }),
      { query: compactQuery({ user_token: params.userToken }), body: params.body, ...options }
    );
  }

  /** `GET /keys/{key}/lookups` — CSV export of paid lookups. */
  keyLogs(
    params: KeyParams & { start?: number; end?: number; licensee?: string },
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request("GET", fillPath("/keys/{key}/lookups", { key: params.key }), {
      query: compactQuery({ start: params.start, end: params.end, licensee: params.licensee }),
      raw: true,
      ...options,
    });
  }

  /** `GET /keys/{key}/usage` — daily lookup counts for a key. */
  keyUsage(
    params: KeyParams & { start?: number; end?: number; tags?: string; licensee?: string },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<KeyUsageSummary>> {
    return this.request("GET", fillPath("/keys/{key}/usage", { key: params.key }), {
      query: compactQuery({
        start: params.start,
        end: params.end,
        tags: params.tags,
        licensee: params.licensee,
      }),
      ...options,
    });
  }

  /** `GET /phone_numbers` — validate a phone number. */
  phoneNumberValidation(
    params: { query: string; apiKey?: string },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<Address>> {
    return this.request("GET", "/phone_numbers", {
      query: compactQuery({ api_key: params.apiKey ?? this.apiKey, query: params.query }),
      ...options,
    });
  }

  /** `GET /places` — place suggestions for a query. */
  findPlace(
    params: PlaceSearchParams = {},
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<{ hits: Address[] }>> {
    return this.request("GET", "/places", {
      query: compactQuery({
        api_key: params.apiKey ?? this.apiKey,
        query: params.query,
        country_iso: params.countryIso,
        bias_country_iso: params.biasCountryIso,
        bias_lonlat: params.biasLonLat,
        bias_ip: params.biasIp,
      }),
      ...options,
    });
  }

  /** `GET /places/${place}` — resolve a place suggestion by its ID. */
  resolvePlace(
    params: { place: string; apiKey?: string },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<Address>> {
    return this.request("GET", fillPath("/places/${place}", { place: params.place }), {
      query: compactQuery({ api_key: params.apiKey ?? this.apiKey }),
      ...options,
    });
  }

  /** `GET /postcodes/{postcode}` — every address at a postcode. */
  postcodes(
    params: { postcode: string; apiKey?: string; filter?: string; page?: number },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<Address[]>> {
    return this.request("GET", fillPath("/postcodes/{postcode}", { postcode: params.postcode }), {
      query: compactQuery({ api_key: params.apiKey ?? this.apiKey, filter: params.filter, page: params.page }),
      ...options,
    });
  }

  /** `GET /udprn/{udprn}` — address by Unique Delivery Point Reference Number. */
  udprn(
    params: { udprn: string; apiKey?: string; filter?: string },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<Address>> {
    return this.request("GET", fillPath("/udprn/{udprn}", { udprn: params.udprn }), {
      query: compactQuery({ api_key: params.apiKey ?? this.apiKey, filter: params.filter }),
      ...options,
    });
  }

  /** `GET /umprn/{umprn}` — multiple occupancy address by UMPRN. */
  umprn(
    params: { umprn: string; apiKey?: string; filter?: string },
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<Address>> {
    return this.request("GET", fillPath("/umprn/{umprn}", { umprn: params.umprn }), {
      query: compactQuery({ api_key: params.apiKey ?? this.apiKey, filter: params.filter }),
      ...options,
    });
  }

  private async request<T>(method: string, path: string, init: RequestInput): Promise<T> {
    const url = this.buildUrl(path, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", init.raw ? "text/csv, application/json" : "application/json");
        let payload: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, init.raw === true);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
